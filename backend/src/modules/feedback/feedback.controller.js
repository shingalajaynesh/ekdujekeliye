import crypto from 'crypto';
import mongoose from 'mongoose';
import { Feedback } from '../../models/Feedback.js';
import { Registration } from '../../models/Registration.js';
import { Pass } from '../../models/Pass.js';
import { Event } from '../../models/Event.js';
import { WhatsappMessage } from '../../models/WhatsappMessage.js';
import { eventService } from '../events/event.service.js';
import { getOct25Database } from '../../db/megaEventDb.js';
import { recordAuditLog } from '../../services/auditLog.service.js';
import { isEventAllowedForUser } from '../../middleware/auth.js';

/**
 * Event scope for admin feedback reads. An admin limited to some events only ever sees those:
 * a named event outside their access is refused; "all" means all of *their* events.
 * Returns false when the caller may not read the requested event.
 */
function applyFeedbackScope(req, query) {
  const { eventId } = req.query;
  const user = req.user;
  if (eventId && eventId !== 'all') {
    if (user && !isEventAllowedForUser(user, String(eventId))) return false;
    query.eventId = eventId;
    return true;
  }
  // An id no event has is only "allowed" for accounts with access to every event.
  const seesEveryEvent = !user || user.role === 'SUPER_ADMIN' || isEventAllowedForUser(user, '__every_event__');
  if (!seesEveryEvent) {
    query.eventId = { $in: (user.assignedEvents || []).map(String) };
  }
  return true;
}

const FEEDBACK_EVENT_DENIED = { error: 'Access Denied: You are not assigned to this event.', code: 'EVENT_NOT_ASSIGNED' };

/**
 * Cross-database lookup for registration by inquiryId or customerToken
 */
async function findRegistrationByTokenOrInquiry(rawClean) {
  if (!rawClean) return null;
  const upper = rawClean.toUpperCase();
  const query = {
    $or: [
      { inquiryId: upper },
      { customerToken: rawClean }
    ],
    isDeleted: { $ne: true }
  };

  // 1. Try Primary DB Registration model
  try {
    const reg = await Registration.findOne(query);
    if (reg) return reg;
  } catch (_) {}

  // 2. Try Oct25 Dedicated DB Registration model
  try {
    const octReg = await getOct25Database().Registration.findOne(query);
    if (octReg) return octReg;
  } catch (_) {}

  // 3. Try Production Oct25 Dedicated DB if separated
  try {
    const octProdReg = await getOct25Database('ekdujekeliye_oct25').Registration.findOne(query);
    if (octProdReg) return octProdReg;
  } catch (_) {}

  return null;
}

/**
 * Get feedback form details by secure token
 */
export async function getFeedbackForm(req, res) {
  const { token } = req.params;
  if (!token) return res.status(400).json({ error: 'Token is required' });

  try {
    const rawClean = String(token).trim();
    let feedback = await Feedback.findOne({
      $or: [{ token: rawClean }, { inquiryId: rawClean.toUpperCase() }]
    });

    if (!feedback) {
      // Automatic cross-database lookup via Registration inquiryId or customerToken
      const reg = await findRegistrationByTokenOrInquiry(rawClean);

      if (!reg) {
        return res.status(404).json({ error: 'Feedback form not found or link has expired.' });
      }

      const coupleName = reg.husbandName && reg.wifeName
        ? `${reg.husbandName} & ${reg.wifeName} ${reg.surname || ''}`.trim()
        : (reg.husbandName || reg.wifeName || 'Respected Couple');

      feedback = await ensureFeedbackToken(reg.inquiryId, reg.programId, coupleName);
    }

    let event = await eventService.getEventBySlug(feedback.eventId);
    if (!event && feedback.eventId) {
      try {
        event = await getOct25Database().Event.findOne({ $or: [{ id: feedback.eventId }, { slug: feedback.eventId }] }).lean();
      } catch (_) {}
    }

    return res.json({
      token: feedback.token,
      inquiryId: feedback.inquiryId,
      coupleName: feedback.coupleName,
      eventName: event?.name || 'Ek Duje Ke Liye Seminar',
      eventDate: event?.date || '',
      eventTime: event?.time || '8:30 PM',
      eventVenue: event?.venue || '',
      isSubmitted: feedback.isSubmitted,
      overallRating: feedback.overallRating || 5,
      contentRating: feedback.contentRating ?? null,
      speakerRating: feedback.speakerRating ?? null,
      venueRating: feedback.venueRating || 5,
      wouldRecommend: feedback.wouldRecommend !== false,
      feedbackText: feedback.feedbackText || '',
      keyTakeaways: feedback.keyTakeaways || [],
      connectionRating: feedback.connectionRating || 'MUCH_CLOSER',
      isTestimonialAllowed: feedback.isSubmitted ? feedback.isTestimonialAllowed === true : false
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve feedback form.' });
  }
}

/**
 * Submit feedback
 */
export async function submitFeedback(req, res) {
  const { token } = req.params;
  const {
    overallRating,
    contentRating,
    speakerRating,
    venueRating,
    wouldRecommend,
    feedbackText,
    keyTakeaways,
    connectionRating,
    isTestimonialAllowed
  } = req.body;

  try {
    const rawClean = String(token).trim();
    let feedback = await Feedback.findOne({
      $or: [{ token: rawClean }, { inquiryId: rawClean.toUpperCase() }]
    });

    if (!feedback) {
      const reg = await findRegistrationByTokenOrInquiry(rawClean);
      if (reg) {
        const coupleName = `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim();
        feedback = await ensureFeedbackToken(reg.inquiryId, reg.programId, coupleName);
      }
    }

    if (!feedback) {
      return res.status(404).json({ error: 'Feedback form not found.' });
    }

    // Strictly enforce single submission per attendee
    if (feedback.isSubmitted) {
      return res.status(400).json({
        error: 'Feedback has already been submitted for this registration. (આપનો પ્રતિભાવ પહેલેથી જ નોંધાઈ ગયો છે.)',
        alreadySubmitted: true,
        submittedAt: feedback.submittedAt
      });
    }

    // Store only what the couple actually chose: no silent 5-star defaults.
    const toRating = (v) => {
      const n = Number(v);
      return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
    };
    const overall = toRating(overallRating);
    const venue = toRating(venueRating);
    if (!overall || !venue) {
      return res.status(400).json({
        error: 'Please rate the seminar and the venue (1–5 stars). (કૃપા કરીને સેમિનાર અને સ્થળને સ્ટાર આપો.)'
      });
    }

    feedback.overallRating = overall;
    feedback.contentRating = toRating(contentRating);
    feedback.speakerRating = toRating(speakerRating);
    feedback.venueRating = venue;
    feedback.wouldRecommend = wouldRecommend !== false;
    feedback.feedbackText = String(feedbackText || '').trim();

    if (Array.isArray(keyTakeaways)) {
      feedback.keyTakeaways = keyTakeaways.map(t => String(t).trim()).filter(Boolean);
    }
    if (connectionRating) {
      feedback.connectionRating = String(connectionRating).trim();
    }
    // Publishing on the website requires an explicit opt-in tick
    feedback.isTestimonialAllowed = isTestimonialAllowed === true;

    feedback.isSubmitted = true;
    feedback.submittedAt = new Date();

    await feedback.save();

    return res.json({ success: true, message: 'Thank you for your feedback!' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to submit feedback.' });
  }
}

/**
 * Ensure feedback record exists for attendee
 */
export async function ensureFeedbackToken(inquiryId, eventId, coupleName) {
  let record = await Feedback.findOne({ inquiryId, eventId });
  if (!record) {
    const token = crypto.randomBytes(16).toString('hex');
    record = await Feedback.create({
      inquiryId,
      eventId,
      token,
      coupleName
    });
  }
  return record;
}

/**
 * Super Admin: Get aggregated statistics and analytics for feedback
 */
export async function getAdminFeedbackStats(req, res) {
  try {
    const matchFilter = {};
    if (!applyFeedbackScope(req, matchFilter)) return res.status(403).json(FEEDBACK_EVENT_DENIED);

    const totalGenerated = await Feedback.countDocuments(matchFilter);
    const totalSubmitted = await Feedback.countDocuments({ ...matchFilter, isSubmitted: true });
    const totalPending = totalGenerated - totalSubmitted;
    const submissionRate = totalGenerated > 0 ? Math.round((totalSubmitted / totalGenerated) * 100) : 0;

    // Aggregations on submitted reviews
    const submittedMatch = { ...matchFilter, isSubmitted: true };
    const submittedRecords = await Feedback.find(submittedMatch).lean();

    let sumOverall = 0;
    let sumVenue = 0;
    let countWouldRecommend = 0;
    let testimonialCount = 0;
    let withCommentsCount = 0;
    let lowRatingCount = 0;

    const ratingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    const connectionBreakdown = { MUCH_CLOSER: 0, REFRESHED: 0, HELPFUL: 0, GOOD: 0 };
    const takeawaysFrequency = {};

    for (const fb of submittedRecords) {
      const overall = Number(fb.overallRating) || 0;
      const venue = Number(fb.venueRating) || 0;
      sumOverall += overall;
      sumVenue += venue;

      if (ratingDistribution[overall] !== undefined) {
        ratingDistribution[overall]++;
      }
      if (overall <= 3 || venue <= 3) {
        lowRatingCount++;
      }

      if (fb.connectionRating && connectionBreakdown[fb.connectionRating] !== undefined) {
        connectionBreakdown[fb.connectionRating]++;
      }

      if (Array.isArray(fb.keyTakeaways)) {
        for (const t of fb.keyTakeaways) {
          takeawaysFrequency[t] = (takeawaysFrequency[t] || 0) + 1;
        }
      }

      if (fb.wouldRecommend !== false) {
        countWouldRecommend++;
      }

      if (fb.isTestimonialAllowed) {
        testimonialCount++;
      }

      if (fb.feedbackText && fb.feedbackText.trim().length > 0) {
        withCommentsCount++;
      }
    }

    // No submissions = no score yet (null), never an invented 5.0 or 100%.
    const averageOverallRating = totalSubmitted > 0 ? Number((sumOverall / totalSubmitted).toFixed(1)) : null;
    const averageVenueRating = totalSubmitted > 0 ? Number((sumVenue / totalSubmitted).toFixed(1)) : null;
    const recommendationRate = totalSubmitted > 0 ? Math.round((countWouldRecommend / totalSubmitted) * 100) : null;
    const testimonialRate = totalSubmitted > 0 ? Math.round((testimonialCount / totalSubmitted) * 100) : 0;

    // True response rate: submitted forms vs couples whose feedback WhatsApp actually reached them
    // (totalGenerated only counts couples who opened the link).
    const messagesDelivered = await WhatsappMessage.countDocuments({
      ...(matchFilter.eventId ? { eventId: matchFilter.eventId } : {}), // single id or the caller's $in list
      templateName: { $in: ['edkl_post_event_memories_feedback_v1', 'edkl_post_event_video_feedback_v1'] },
      status: { $in: ['SENT', 'DELIVERED', 'READ'] }
    });
    const responseRate = messagesDelivered > 0 ? Math.round((totalSubmitted / messagesDelivered) * 1000) / 10 : 0;

    return res.json({
      success: true,
      stats: {
        totalGenerated,
        totalSubmitted,
        totalPending,
        submissionRate,
        averageOverallRating,
        averageVenueRating,
        recommendationRate,
        testimonialCount,
        testimonialRate,
        withCommentsCount,
        messagesDelivered,
        responseRate,
        lowRatingCount,
        ratingDistribution,
        connectionBreakdown,
        takeawaysFrequency
      }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to compute feedback statistics.' });
  }
}

/**
 * Super Admin: Get paginated list of feedback records with search & filters
 */
export async function getAdminFeedbackList(req, res) {
  try {
    const {
      eventId,
      status = 'all',
      rating = 'all',
      testimonial = 'all',
      search = '',
      page = 1,
      limit = 25
    } = req.query;

    const query = {};
    if (!applyFeedbackScope(req, query)) return res.status(403).json(FEEDBACK_EVENT_DENIED);

    if (status === 'submitted') {
      query.isSubmitted = true;
    } else if (status === 'pending') {
      query.isSubmitted = false;
    }

    if (rating !== 'all') {
      if (rating === 'low') {
        // Needs follow-up: a weak overall OR venue score (matches lowRatingCount in stats)
        query.$and = [{ $or: [{ overallRating: { $lte: 3 } }, { venueRating: { $lte: 3 } }] }];
      } else {
        query.overallRating = Number(rating);
      }
    }

    if (testimonial === 'allowed') {
      query.isTestimonialAllowed = true;
    } else if (testimonial === 'not_allowed') {
      query.isTestimonialAllowed = false;
    }

    if (search && search.trim()) {
      const term = search.trim();
      query.$or = [
        { coupleName: { $regex: term, $options: 'i' } },
        { inquiryId: { $regex: term, $options: 'i' } },
        { feedbackText: { $regex: term, $options: 'i' } }
      ];
    }

    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 25));
    const skip = (pageNum - 1) * limitNum;

    const total = await Feedback.countDocuments(query);
    const feedbacks = await Feedback.find(query)
      .sort({ isSubmitted: -1, submittedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    // Enrich feedbacks with registration phone, couplePhoto, attendance (primary + Mega Event DB)
    const inquiryIds = feedbacks.map(f => f.inquiryId).filter(Boolean);
    const registrations = await Registration.find({
      inquiryId: { $in: inquiryIds },
      isDeleted: { $ne: true }
    }).select('inquiryId phoneNumber couplePhoto attendance programDate programName husbandName wifeName surname').lean();

    const regMap = new Map();
    for (const r of registrations) {
      regMap.set(r.inquiryId, r);
    }

    const missingIds = inquiryIds.filter(id => !regMap.has(id));
    if (missingIds.length > 0) {
      try {
        const octRegs = await getOct25Database().Registration.find({
          inquiryId: { $in: missingIds },
          isDeleted: { $ne: true }
        }).select('inquiryId phoneNumber couplePhoto attendance programDate programName husbandName wifeName surname').lean();
        for (const r of octRegs) {
          regMap.set(r.inquiryId, r);
        }
      } catch (_) {}
    }

    const enriched = feedbacks.map(fb => {
      const reg = regMap.get(fb.inquiryId);
      return {
        ...fb,
        phoneNumber: reg?.phoneNumber || '',
        couplePhoto: reg?.couplePhoto || '',
        attendance: reg?.attendance || 'unmarked',
        programDate: reg?.programDate || '',
        programName: reg?.programName || ''
      };
    });

    return res.json({
      success: true,
      data: enriched,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1
      }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve feedback list.' });
  }
}

/**
 * Super Admin: Toggle website testimonial permission
 */
export async function toggleTestimonialPermission(req, res) {
  try {
    const { id } = req.params;
    let filter;
    if (mongoose.Types.ObjectId.isValid(id)) {
      filter = { $or: [{ _id: id }, { token: id }, { inquiryId: id.toUpperCase() }] };
    } else {
      filter = { $or: [{ token: id }, { inquiryId: id.toUpperCase() }] };
    }

    const feedback = await Feedback.findOne(filter);

    if (!feedback) {
      return res.status(404).json({ error: 'Feedback record not found.' });
    }
    if (req.user && !isEventAllowedForUser(req.user, String(feedback.eventId || ''))) {
      return res.status(403).json(FEEDBACK_EVENT_DENIED);
    }

    feedback.isTestimonialAllowed = !feedback.isTestimonialAllowed;
    await feedback.save();

    return res.json({
      success: true,
      isTestimonialAllowed: feedback.isTestimonialAllowed,
      message: `Testimonial permission set to ${feedback.isTestimonialAllowed ? 'Allowed' : 'Private'}`
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to toggle testimonial permission.' });
  }
}

/**
 * Super Admin: Delete feedback record
 */
export async function deleteFeedbackRecord(req, res) {
  try {
    const { id } = req.params;
    let filter;
    if (mongoose.Types.ObjectId.isValid(id)) {
      filter = { $or: [{ _id: id }, { token: id }, { inquiryId: id.toUpperCase() }] };
    } else {
      filter = { $or: [{ token: id }, { inquiryId: id.toUpperCase() }] };
    }

    const deleted = await Feedback.findOneAndDelete(filter);

    if (!deleted) {
      return res.status(404).json({ error: 'Feedback record not found.' });
    }

    return res.json({ success: true, message: 'Feedback record deleted successfully.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete feedback record.' });
  }
}

/**
 * Admin / Test: Reset feedback submission & optional attendance for testing
 */
export async function resetFeedbackSubmission(req, res) {
  try {
    const { id, token } = req.params;
    const rawId = id || token;
    const { resetAttendance } = req.body || req.query || {};

    let filter;
    if (mongoose.Types.ObjectId.isValid(rawId)) {
      filter = { $or: [{ _id: rawId }, { token: rawId }, { inquiryId: rawId.toUpperCase() }] };
    } else {
      filter = { $or: [{ token: rawId }, { inquiryId: rawId.toUpperCase() }] };
    }

    const feedback = await Feedback.findOne(filter);
    if (!feedback) {
      return res.status(404).json({ error: 'Feedback record not found.' });
    }
    if (req.user && !isEventAllowedForUser(req.user, String(feedback.eventId || ''))) {
      return res.status(403).json(FEEDBACK_EVENT_DENIED);
    }

    feedback.isSubmitted = false;
    feedback.submittedAt = null;
    feedback.feedbackText = '';
    feedback.keyTakeaways = [];
    feedback.overallRating = 5;
    feedback.contentRating = 5;
    feedback.speakerRating = 5;
    feedback.venueRating = 5;
    feedback.wouldRecommend = true;
    feedback.connectionRating = 'MUCH_CLOSER';
    feedback.isTestimonialAllowed = true;
    await feedback.save();

    let attendanceReset = false;
    if (resetAttendance === true || resetAttendance === 'true') {
      const reg = await Registration.findOneAndUpdate(
        { inquiryId: feedback.inquiryId },
        {
          $set: { attendance: 'unmarked' },
          $unset: {
            attendanceAt: '',
            attendanceMethod: '',
            checkedIn: '',
            checkedInAt: '',
            admittedAt: '',
            scannedBy: '',
            gateNumber: ''
          }
        }
      );
      if (reg) {
        attendanceReset = true;
        await Pass.updateMany(
          { inquiryId: feedback.inquiryId },
          {
            $set: { firstScannedAt: null, lastScannedAt: null, scanCount: 0 },
            $unset: { firstScannedBy: '' }
          }
        );
      }
    }

    return res.json({
      success: true,
      message: 'Feedback submission reset successfully. Form is now open for re-submission.',
      feedback,
      attendanceReset
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to reset feedback submission: ' + err.message });
  }
}

/**
 * Super Admin: Export feedback records as CSV or JSON
 */
export async function exportFeedbackData(req, res) {
  try {
    const { eventId, format = 'csv' } = req.query;
    const query = { isSubmitted: true };
    if (!applyFeedbackScope(req, query)) return res.status(403).json(FEEDBACK_EVENT_DENIED);

    const records = await Feedback.find(query).sort({ submittedAt: -1 }).lean();

    void recordAuditLog({
      req,
      res,
      category: 'EXPORT',
      action: 'EXPORT_FEEDBACK_DATA',
      entityType: 'Feedback',
      entityId: `feedbacks-${eventId || 'all'}`,
      eventId: eventId && eventId !== 'all' ? eventId : null,
      summary: `Exported ${records.length} feedback record(s) as ${String(format).toUpperCase()}`,
      metadata: { format: String(format).toUpperCase(), exportedCount: records.length, eventId: eventId || 'all' }
    });

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename=feedbacks-${eventId || 'all'}.json`);
      return res.send(JSON.stringify(records, null, 2));
    }

    // CSV format
    const headers = [
      'Inquiry ID',
      'Couple Name',
      'Event ID',
      'Overall Rating',
      'Venue Rating',
      'Would Recommend',
      'Connection Rating',
      'Key Takeaways',
      'Website Testimonial Allowed',
      'Feedback Comments',
      'Submitted At'
    ];

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = records.map(r => [
      escapeCsv(r.inquiryId),
      escapeCsv(r.coupleName),
      escapeCsv(r.eventId),
      r.overallRating || 5,
      r.venueRating || 5,
      r.wouldRecommend ? 'Yes' : 'No',
      escapeCsv(r.connectionRating || ''),
      escapeCsv((r.keyTakeaways || []).join('; ')),
      r.isTestimonialAllowed ? 'Yes' : 'No',
      escapeCsv(r.feedbackText || ''),
      r.submittedAt ? new Date(r.submittedAt).toISOString() : ''
    ]);

    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=feedbacks-${eventId || 'all'}.csv`);
    return res.send(csvContent);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to export feedback data.' });
  }
}

/**
 * Public: Get approved couple testimonials for website showcase
 */
export async function getPublicTestimonials(req, res) {
  try {
    const { eventId, limit = 12 } = req.query;
    const filter = {
      isSubmitted: true,
      isTestimonialAllowed: true,
      feedbackText: { $exists: true, $ne: '' }
    };
    if (eventId && eventId !== 'all') {
      filter.eventId = eventId;
    }

    const reviews = await Feedback.find(filter)
      .sort({ overallRating: -1, submittedAt: -1 })
      .limit(Math.min(50, parseInt(limit) || 12))
      .select('coupleName eventId overallRating venueRating feedbackText keyTakeaways connectionRating submittedAt')
      .lean();

    return res.json({
      success: true,
      count: reviews.length,
      testimonials: reviews
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch public testimonials.' });
  }
}
