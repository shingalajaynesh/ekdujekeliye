import mongoose from 'mongoose';
import crypto from 'crypto';
import { env } from '../../../config/env.js';
import { Event } from '../../../models/Event.js';
import { Registration } from '../../../models/Registration.js';
import { resolveModelsForEvent, getOct25Database } from '../../../db/megaEventDb.js';
import { WhatsappMessage, WHATSAPP_MESSAGE_STATUSES } from '../../../models/WhatsappMessage.js';
import { communicationSchedulerService } from '../../../services/communicationScheduler.service.js';
import { sendUtilityTemplate, normalizePhoneNumber, maskPhoneNumber } from '../../../integrations/whatsapp/whatsapp.service.js';
import { ensureFeedbackToken } from '../../feedback/feedback.controller.js';
import { formatToDDMMYYYY, parseDateToISO } from '../../../utils/dateFormat.js';
import { runPaymentReminders } from '../../../jobs/paymentReminders.job.js';
import { recordAuditLog } from '../../../services/auditLog.service.js';
import { invalidateEventRegsCommCache } from './communication-dashboard.controller.js';

/**
 * Calculate Local Midnight (00:00 Asia/Kolkata) on the calendar day following the event date
 */
export function calculateEventMidnightIST(eventDateStr) {
  if (!eventDateStr || eventDateStr.toUpperCase() === 'TBD' || eventDateStr.toUpperCase() === 'TBA') return null;
  const isoDate = parseDateToISO(eventDateStr);
  if (!isoDate || isoDate === 'TBD' || isoDate === 'TBA') return null;
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return null;
  const [year, month, day] = parts;
  // Local 00:00:00 IST on (day + 1) in UTC is previous day 18:30:00 UTC
  const midnightUtcMs = Date.UTC(year, month - 1, day + 1, 0, 0, 0) - (5.5 * 60 * 60 * 1000);
  return new Date(midnightUtcMs);
}

/**
 * Trigger gallery ready messages for attended participants
 */
export const triggerGalleryReady = async (req, res) => {
  const { eventId } = req.params;
  const { galleryUrl } = req.body;
  if (!eventId) return res.status(400).json({ error: 'Event ID is required.' });

  try {
    if (galleryUrl && typeof galleryUrl === 'string' && galleryUrl.trim()) {
      await Event.updateOne(
        { $or: [{ id: eventId }, { slug: eventId }] },
        { $set: { photoLink: galleryUrl.trim() } }
      ).catch(() => {});
    }

    const isMega = Boolean(
      eventId === 'prog-25oct-mega-seminar-2026' ||
      eventId === 'couple-seminar-25-october-2026' ||
      eventId === '2026-10-25' ||
      eventId === '25-10-2026' ||
      (typeof eventId === 'string' && eventId.includes('25oct'))
    );
    const TargetReg = resolveModelsForEvent(eventId).Registration;

    const attendees = await TargetReg.find({
      $and: [
        {
          $or: [
            { programId: { $in: [eventId, 'prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026'] } },
            ...(isMega ? [{ programDate: { $in: ['2026-10-25', '25-10-2026'] } }] : [])
          ]
        },
        { status: 'approved' },
        { $or: [{ attendance: 'PRESENT' }, { attendance: 'present' }, { attendance: true }] },
        { whatsappOptIn: true },
        { isDeleted: false }
      ]
    }).lean();

    let queuedCount = 0;
    const now = new Date();

    for (const reg of attendees) {
      const cleanPhone = reg.phoneNumber ? reg.phoneNumber.replace(/\D/g, '') : '';
      if (!cleanPhone) continue;

      const idempotencyKey = `GALLERY:${eventId}:${reg.inquiryId}`;

      await WhatsappMessage.findOneAndUpdate(
        { idempotencyKey },
        {
          $setOnInsert: {
            messageId: `WA-GAL-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            eventId,
            registrationId: reg._id,
            inquiryId: reg.inquiryId,
            recipientPhone: cleanPhone,
            recipientMasked: cleanPhone.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2'),
            templateName: 'edkl_event_update_v1',
            templateLanguage: 'en_US',
            templateCategory: 'UTILITY',
            messageType: 'gallery_ready',
            trigger: 'gallery_ready',
            executionSource: 'NORMAL',
            providerMode: 'META',
            idempotencyKey,
            status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
            scheduledFor: now,
            templateParameters: {
              customerName: `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim(),
              eventName: reg.programName || 'Ek Duje Ke Liye Seminar',
              registrationId: reg.inquiryId,
              inquiryId: reg.inquiryId,
              galleryUrl: galleryUrl || 'https://www.ekdujekeliye.in/gallery'
            }
          }
        },
        { upsert: true }
      );
      queuedCount++;
    }

    res.json({
      success: true,
      message: `Gallery link queued for ${queuedCount} attended participants.`,
      queuedCount
    });
  } catch (err) {
    res.status(500).json({ error: 'Error queueing gallery notifications.', details: err.message });
  }
};

/**
 * Get Post-Event Communication Readiness Status and Attendee Counts
 */
export const getPostEventStatus = async (req, res) => {
  const { eventId } = req.params;
  try {
    let event = await Event.findOne({ $or: [{ id: eventId }, { slug: eventId }] }).lean();
    const isMega = Boolean(
      eventId === 'prog-25oct-mega-seminar-2026' ||
      eventId === 'couple-seminar-25-october-2026' ||
      eventId === '2026-10-25' ||
      eventId === '25-10-2026' ||
      (typeof eventId === 'string' && eventId.includes('25oct'))
    );
    if (!event && isMega) {
      try {
        event = await getOct25Database().Event.findOne({ $or: [{ id: eventId }, { slug: eventId }] }).lean();
      } catch {
        event = null;
      }
    }
    if (!event) return res.status(404).json({ error: 'Event not found.' });

    const midnightAt = calculateEventMidnightIST(event.date);
    const now = new Date();
    const isPastMidnight = midnightAt ? now >= midnightAt : false;

    // Count PRESENT attendees
    const TargetReg = resolveModelsForEvent(eventId).Registration;
    const matchEvent = {
      $and: [
        {
          $or: [
            { programId: { $in: [event.id, event.slug, event.date, eventId].filter(Boolean) } },
            ...(isMega ? [{ programDate: { $in: ['2026-10-25', '25-10-2026'] } }] : [])
          ]
        },
        { status: 'approved' },
        { $or: [{ attendance: 'PRESENT' }, { attendance: 'present' }, { attendance: true }] },
        { isDeleted: false }
      ]
    };

    const presentCount = await TargetReg.countDocuments(matchEvent);
    const eligibleWhatsappCount = await TargetReg.countDocuments({
      $and: [
        matchEvent,
        { whatsappOptIn: true }
      ]
    });

    const alreadySentCount = await WhatsappMessage.countDocuments({
      eventId: { $in: [event.id, event.slug] },
      $or: [
        { messageType: 'post_event' },
        { messageType: 'feedback_request' },
        { messageType: 'gallery_ready' },
        { templateName: 'edkl_post_event_memories_feedback_v1' }
      ],
      status: { $in: ['QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ'] }
    });

    const failedCount = await WhatsappMessage.countDocuments({
      eventId: { $in: [event.id, event.slug] },
      $or: [
        { messageType: 'post_event' },
        { messageType: 'feedback_request' },
        { messageType: 'gallery_ready' },
        { templateName: 'edkl_post_event_memories_feedback_v1' }
      ],
      status: 'FAILED'
    });

    let lifecycleStatus = 'NOT_READY';
    if (alreadySentCount > 0 && (alreadySentCount + failedCount >= eligibleWhatsappCount || alreadySentCount >= eligibleWhatsappCount) && eligibleWhatsappCount > 0) {
      lifecycleStatus = 'SENT';
    } else if (alreadySentCount > 0) {
      lifecycleStatus = 'SENT';
    } else if (isPastMidnight) {
      lifecycleStatus = 'READY_TO_SEND';
    }

    res.json({
      success: true,
      eventId: event.id,
      eventName: event.name,
      eventDate: formatToDDMMYYYY(event.date),
      midnightAt,
      isPastMidnight,
      lifecycleStatus,
      presentCount,
      eligibleWhatsappCount,
      alreadySentCount,
      defaultGalleryUrl: event.photoLink || 'https://www.ekdujekeliye.in/gallery',
      feedbackEnabled: event.feedbackEnabled !== false
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch post-event status.', details: err.message });
  }
};

/**
 * Trigger Combined Post-Event Communication (Thank you + Gallery + Feedback) to PRESENT attendees only
 */
export const triggerPostEventSend = async (req, res) => {
  const { eventId } = req.params;
  const { galleryUrl, forceSend } = req.body || {};
  if (!eventId) return res.status(400).json({ error: 'Event ID is required.' });

  try {
    let event = await Event.findOne({ $or: [{ id: eventId }, { slug: eventId }] }).lean();
    const isMega = Boolean(
      eventId === 'prog-25oct-mega-seminar-2026' ||
      eventId === 'couple-seminar-25-october-2026' ||
      eventId === '2026-10-25' ||
      eventId === '25-10-2026' ||
      (typeof eventId === 'string' && eventId.includes('25oct'))
    );
    if (!event && isMega) {
      try {
        event = await getOct25Database().Event.findOne({ $or: [{ id: eventId }, { slug: eventId }] }).lean();
      } catch {
        event = null;
      }
    }
    if (!event) return res.status(404).json({ error: 'Event not found.' });

    // Persist photoLink to event for future reference
    if (galleryUrl && typeof galleryUrl === 'string' && galleryUrl.trim()) {
      await Event.updateOne(
        { $or: [{ id: eventId }, { slug: eventId }] },
        { $set: { photoLink: galleryUrl.trim() } }
      ).catch(() => {});
    }

    const midnightAt = calculateEventMidnightIST(event.date);
    const now = new Date();

    if (midnightAt && now < midnightAt && !forceSend) {
      return res.status(400).json({
        error: 'Post-event communications become ready at midnight following the event date.',
        midnightAt,
        currentTime: now
      });
    }

    // Strictly PRESENT attendees only
    const TargetReg = resolveModelsForEvent(eventId).Registration;
    const attendees = await TargetReg.find({
      $and: [
        {
          $or: [
            { programId: { $in: [event.id, event.slug, event.date, eventId].filter(Boolean) } },
            ...(isMega ? [{ programDate: { $in: ['2026-10-25', '25-10-2026'] } }] : [])
          ]
        },
        { status: 'approved' },
        { $or: [{ attendance: 'PRESENT' }, { attendance: 'present' }, { attendance: true }] },
        { whatsappOptIn: true },
        { isDeleted: false }
      ]
    }).lean();

    let queuedCount = 0;
    let alreadySentCount = 0;

    for (const reg of attendees) {
      const cleanPhone = reg.phoneNumber ? normalizePhoneNumber(reg.phoneNumber) : '';
      if (!cleanPhone) continue;

      const idempotencyKey = `POST_EVENT:${event.id || event.slug}:${reg._id}:v1`;

      const existing = await WhatsappMessage.findOne({
        status: { $in: ['QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ'] },
        $or: [
          { idempotencyKey },
          { inquiryId: reg.inquiryId, templateName: 'edkl_post_event_memories_feedback_v1' },
          { registrationId: reg._id, templateName: 'edkl_post_event_memories_feedback_v1' }
        ]
      }).lean();
      if (existing) {
        alreadySentCount++;
        continue;
      }

      const customerName = `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || 'Valued Couple';
      const fb = await ensureFeedbackToken(reg.inquiryId, event.id || event.slug, customerName);

      // Upsert allows safely re-queueing attendees previously cancelled at midnight before offline gate attendance synced
      await WhatsappMessage.findOneAndUpdate(
        { idempotencyKey },
        {
          $setOnInsert: {
            messageId: `WA-POST-${crypto.randomBytes(8).toString('hex')}`
          },
          $set: {
            eventId: event.id || event.slug,
            registrationId: reg._id,
            inquiryId: reg.inquiryId,
            recipientPhone: cleanPhone,
            recipientMasked: maskPhoneNumber(cleanPhone),
            templateName: 'edkl_post_event_memories_feedback_v1',
            templateLanguage: 'en_US',
            templateCategory: 'UTILITY',
            messageType: 'post_event',
            trigger: 'post_event_memories_feedback',
            executionSource: 'NORMAL',
            providerMode: env.WHATSAPP_MODE === 'test' ? 'MOCK' : 'META',
            status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
            scheduledFor: now,
            lastErrorMessage: null,
            lastErrorCode: null,
            cancelledAt: null,
            cancellationReason: null,
            templateParameters: {
              customerName,
              eventName: event.name || 'Ek Duje Ke Liye Seminar',
              registrationId: reg.inquiryId,
              galleryToken: reg.inquiryId,
              feedbackToken: fb?.token || reg.inquiryId
            }
          }
        },
        { upsert: true }
      );
      queuedCount++;
    }

    res.json({
      success: true,
      message: `Post-event memories & feedback queued for ${queuedCount} attendees. (${alreadySentCount} already sent/idempotent).`,
      queuedCount,
      alreadySentCount,
      totalAttendees: attendees.length
    });
  } catch (err) {
    res.status(500).json({ error: 'Error queueing post-event communications.', details: err.message });
  }
};

/**
 * Trigger scheduler worker execution manually or via simulated clock
 */
export const runSchedulerWorker = async (req, res) => {
  try {
    const { simulatedNow, eventId, forceRun } = req.body || {};
    try {
      await runPaymentReminders();
    } catch (remErr) {
      console.warn('[runSchedulerWorker] Warning running payment reminders:', remErr.message);
    }
    const summary = await communicationSchedulerService.processScheduledJobs({
      simulatedNow,
      eventId,
      batchSize: req.body?.batchSize || 250,
      forceRun: forceRun ?? true
    });
    if (summary?.reason === 'CONCURRENCY_LOCK_ACTIVE') {
      return res.json({
        success: true,
        alreadyRunning: true,
        summary: {
          ...summary,
          totalDue: 0,
          sent: 0,
          processed: 0,
          message: 'Queue worker is already actively processing messages in the background.'
        }
      });
    }
    invalidateEventRegsCommCache();
    res.json({ success: true, summary });
  } catch (err) {
    res.status(500).json({ error: 'Error running scheduler worker.', details: err.message });
  }
};

/**
 * Manual Admin Resend with cooldown and audit logging
 */
export const resendMessage = async (req, res) => {
  const { inquiryId, templateKey } = req.body;
  if (!inquiryId || !templateKey) {
    return res.status(400).json({ error: 'inquiryId and templateKey are required.' });
  }

  try {
    let reg = await Registration.findOne({ inquiryId: { $regex: new RegExp(`^${inquiryId.trim()}$`, 'i') } });
    if (!reg) {
      try {
        reg = await getOct25Database().Registration.findOne({ inquiryId: { $regex: new RegExp(`^${inquiryId.trim()}$`, 'i') } });
      } catch {
        reg = null;
      }
    }
    if (!reg) return res.status(404).json({ error: 'Registration record not found.' });

    // Cooldown check: 2 minutes cooldown between manual resends for same template & inquiry
    const recentSent = await WhatsappMessage.findOne({
      inquiryId: reg.inquiryId,
      templateName: templateKey,
      sentAt: { $gte: new Date(Date.now() - 2 * 60 * 1000) }
    });

    if (recentSent) {
      return res.status(429).json({
        error: 'COOLDOWN_ACTIVE',
        message: 'A message of this type was sent within the last 2 minutes. Please wait before resending.'
      });
    }

    let event = await Event.findOne({ $or: [{ id: reg.programId }, { slug: reg.programId }] });
    if (!event && (reg.programId === 'prog-25oct-mega-seminar-2026' || reg.programId?.includes('25oct') || reg.programDate === '2026-10-25')) {
      try {
        event = await getOct25Database().Event.findOne({ $or: [{ id: reg.programId }, { slug: reg.programId }] });
      } catch {
        event = null;
      }
    }
    const customerName = `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || 'Respected Couple';

    const sendRes = await sendUtilityTemplate({
      recipientPhone: reg.phoneNumber,
      templateKey,
      languageCode: 'en_US',
      variables: {
        customerName,
        eventName: event?.name || reg.programName || 'Ek Duje Ke Liye Seminar',
        eventDate: formatToDDMMYYYY(event?.date || reg.programDate) || '',
        eventTime: event?.time || reg.programTime || '8:30 PM',
        venue: event?.venue || 'Sardar Smruti Bhavan, Surat',
        feeAmount: `₹${reg.payment?.amount || event?.price || 1500}`,
        registrationId: reg.inquiryId,
        inquiryId: reg.inquiryId
      },
      idempotencyKey: `MANUAL_RESEND:${templateKey}:${reg.inquiryId}:${Date.now()}`,
      registrationId: reg._id,
      eventId: reg.programId,
      inquiryId: reg.inquiryId,
      trigger: 'admin_manual_resend',
      executionSource: 'MANUAL_ADMIN'
    });

    void recordAuditLog({
      req,
      res,
      category: templateKey.toLowerCase().includes('pass') || templateKey.toLowerCase().includes('invitation') ? 'PASS' : 'WHATSAPP',
      action: 'WHATSAPP_PASS_RESENT',
      entityType: 'Registration',
      entityId: reg.inquiryId,
      eventId: reg.programId,
      status: sendRes.success ? 'SUCCESS' : 'FAILED',
      summary: `${sendRes.success ? 'Sent' : 'Failed to send'} ${templateKey} via WhatsApp to ${reg.inquiryId} (+91 ${String(reg.phoneNumber || '').slice(-10)})`,
      metadata: {
        inquiryId: reg.inquiryId,
        templateKey,
        recipientPhone: String(reg.phoneNumber || '').slice(-10),
        providerMessageId: sendRes.providerMessageId || null
      }
    });

    res.json({
      success: sendRes.success,
      status: sendRes.status,
      providerMessageId: sendRes.providerMessageId,
      message: sendRes.success ? 'Message successfully resent.' : (sendRes.message || 'Could not resend message.')
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error during message resend.', details: err.message });
  }
};

/**
 * Retry all failed WhatsApp dispatches for an event (or globally)
 */
export const retryEventFailedMessages = async (req, res) => {
  try {
    const eventId = req.params.eventId || req.body.eventId;
    const query = {
      status: { $in: ['FAILED', 'BLOCKED_TEST_MODE'] },
      templateName: { $ne: 'edkl_september_special_invite_v1' },
      trigger: { $ne: 'marketing_broadcast' }
    };
    if (!req.body?.includePermanent) {
      query.providerErrorCode = { $ne: '131026' };
      query.lastErrorCode = { $ne: '131026' };
    }

    if (eventId && eventId !== 'all') {
      let event = await Event.findOne({
        $or: [
          { id: eventId },
          { slug: eventId },
          { date: eventId },
          ...(mongoose.isValidObjectId(eventId) ? [{ _id: eventId }] : [])
        ]
      }).lean();
      const isMega = Boolean(
        eventId === 'prog-25oct-mega-seminar-2026' ||
        eventId === 'couple-seminar-25-october-2026' ||
        eventId === '2026-10-25' ||
        eventId === '25-10-2026' ||
        (typeof eventId === 'string' && eventId.includes('25oct'))
      );
      if (!event && isMega) {
        try {
          event = await getOct25Database().Event.findOne({ $or: [{ id: eventId }, { slug: eventId }] }).lean();
        } catch {
          event = null;
        }
      }
      const eventIds = [eventId, event?.id, event?.slug, event?.date].filter(Boolean);
      if (isMega) {
        ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026'].forEach(id => {
          if (!eventIds.includes(id)) eventIds.push(id);
        });
      }

      const TargetReg = resolveModelsForEvent(eventId).Registration;
      const eventRegs = await TargetReg.find({
        $or: [
          { programId: { $in: eventIds } },
          ...(isMega ? [{ programDate: { $in: ['2026-10-25', '25-10-2026'] } }] : (event?.date ? [{ programDate: event.date }] : []))
        ],
        isDeleted: { $ne: true }
      }).select('_id inquiryId').lean();

      const regIds = eventRegs.map((r) => r.inquiryId).filter(Boolean);
      const regObjectIds = eventRegs.map((r) => r._id).filter(Boolean);

      query.$and = [
        {
          $or: [
            { eventId: { $in: eventIds } },
            ...(event?.date ? [{ eventDate: event.date }] : []),
            ...(regIds.length > 0 ? [{ inquiryId: { $in: regIds } }] : []),
            ...(regObjectIds.length > 0 ? [{ registrationId: { $in: regObjectIds } }] : [])
          ]
        }
      ];
    }

    // Exclude users who explicitly opted out of WhatsApp
    const optedOutPhones = await Registration.distinct('phoneNumber', { whatsappOptOutAt: { $ne: null } });
    if (optedOutPhones.length > 0) {
      query.recipientPhone = { $nin: optedOutPhones };
    }

    const failedMessages = await WhatsappMessage.find(query).limit(250);
    if (failedMessages.length === 0) {
      return res.json({
        success: true,
        message: 'No failed messages found matching the criteria.',
        requeuedCount: 0
      });
    }

    const now = new Date();
    let requeuedCount = 0;

    for (let i = 0; i < failedMessages.length; i++) {
      const msg = failedMessages[i];

      // If a newer message for this inquiry and template has already succeeded, do not send duplicates
      const newerSuccess = await WhatsappMessage.findOne({
        _id: { $ne: msg._id },
        inquiryId: msg.inquiryId,
        templateName: msg.templateName,
        status: { $in: ['SENT', 'DELIVERED', 'READ'] }
      }).lean();
      if (newerSuccess) {
        await WhatsappMessage.updateOne(
          { _id: msg._id },
          {
            $set: {
              status: WHATSAPP_MESSAGE_STATUSES.CANCELLED,
              lastErrorMessage: `Superseded: Successfully dispatched via message ${newerSuccess._id} (${newerSuccess.status}).`
            }
          }
        );
        continue;
      }

      // If this is a pending payment reminder but the attendee has already paid, cancel it to avoid spamming
      if (msg.messageType === 'payment_pending') {
        let reg = await Registration.findOne({
          $or: [
            ...(msg.registrationId ? [{ _id: msg.registrationId }] : []),
            ...(msg.inquiryId ? [{ inquiryId: msg.inquiryId }] : [])
          ]
        }).lean();
        if (!reg) {
          try {
            reg = await getOct25Database().Registration.findOne({
              $or: [
                ...(msg.registrationId ? [{ _id: msg.registrationId }] : []),
                ...(msg.inquiryId ? [{ inquiryId: msg.inquiryId }] : [])
              ]
            }).lean();
          } catch {
            reg = null;
          }
        }
        if (reg && (reg.status === 'approved' || reg.payment?.status === 'captured')) {
          msg.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
          await WhatsappMessage.updateOne(
            { _id: msg._id },
            {
              $set: {
                status: WHATSAPP_MESSAGE_STATUSES.CANCELLED,
                lastErrorMessage: 'Registration already paid. Stale payment reminder cancelled.'
              }
            }
          );
          continue;
        }
      }

      const updatePayload = {
        status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
        scheduledFor: now, // Due immediately so worker processes it right away
        lockedAt: null,
        attemptCount: 0,
        providerErrorCode: null,
        providerErrorMessage: null,
        lastErrorCode: null,
        lastErrorMessage: null,
        idempotencyKey: `RETRY:${msg.templateName || msg.messageType}:${msg.inquiryId || msg.recipientPhone}:${Date.now()}_${requeuedCount}`
      };

      if (msg.templateName === 'edkl_personal_invitation_24h_v2') {
        updatePayload.templateLanguage = 'en_US';
      }

      // Sanitize broken media.ekdujekeliye.in in templateParameters to active Cloudflare R2 URL
      if (msg.templateParameters) {
        const sanitizedParams = { ...msg.templateParameters };
        let modified = false;
        ['headerImageUrl', 'imageUrl', 'invitationImageUrl'].forEach((k) => {
          if (typeof sanitizedParams[k] === 'string' && sanitizedParams[k].includes('media.ekdujekeliye.in')) {
            sanitizedParams[k] = sanitizedParams[k].replace('https://media.ekdujekeliye.in', 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev');
            modified = true;
          }
        });
        if (modified) {
          updatePayload.templateParameters = sanitizedParams;
        }
      }

      await WhatsappMessage.updateOne(
        { _id: msg._id },
        { $set: updatePayload }
      );
      requeuedCount++;
    }

    // Trigger communication worker in background to start immediate staggered dispatch
    communicationSchedulerService.processScheduledJobs({ eventId, batchSize: 100, forceRun: true }).catch((err) => {
      console.warn('[RetryFailedWorker] Background run warning:', err.message);
    });
    invalidateEventRegsCommCache();

    res.json({
      success: true,
      message: `Successfully re-queued ${requeuedCount} failed WhatsApp message(s). Worker has begun dispatch.`,
      requeuedCount
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to retry failed WhatsApp messages.', details: err.message });
  }
};
