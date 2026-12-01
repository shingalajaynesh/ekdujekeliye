import { logger } from '../../../utils/logger.js';
import { Registration } from '../../../models/Registration.js';
import { WhatsappMessage } from '../../../models/WhatsappMessage.js';
import { Pass } from '../../../models/Pass.js';
import { Event } from '../../../models/Event.js';
import { getOct25Database, resolveModelsForEvent } from '../../../db/megaEventDb.js';
import { eventService } from '../../events/event.service.js';
import { communicationSchedulerService } from '../../../services/communicationScheduler.service.js';
import { calculateEventMidnightIST } from './communication-admin.controller.js';

// High-speed In-Memory Cache for Event Registrations Communication
const eventRegsCommCache = new Map();
const EVENT_REGS_COMM_TTL_MS = 15 * 1000; // 15s TTL
const commDashboardCache = new Map();

export function invalidateEventRegsCommCache() {
  eventRegsCommCache.clear();
  commDashboardCache.clear();
}

/**
 * Get recent WhatsApp dispatch logs
 */
export const getWhatsappLogs = async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 30, 100);
    const eventId = req.query.eventId ? String(req.query.eventId).trim() : null;
    const includeMock = req.query.includeMock === 'true';

    const filter = {};
    if (eventId && eventId !== 'all') {
      filter.eventId = eventId;
    }
    if (!includeMock) {
      filter.providerMode = { $ne: 'MOCK' };
      filter.executionSource = { $ne: 'AUTOMATED_TEST' };
      filter.providerMessageId = { $not: /^wamid\.MOCK_TEST_/ };
      filter.recipientPhone = { $ne: '919999999999' };
    }

    const logs = await WhatsappMessage.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    res.json({ success: true, logs });
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching WhatsApp logs.' });
  }
};

/**
 * Get complete communication timeline for a specific registration
 */
export const getRegistrationTimeline = async (req, res) => {
  const { inquiryId } = req.params;
  if (!inquiryId) return res.status(400).json({ error: 'Inquiry ID is required.' });

  try {
    let reg = await Registration.findOne({ inquiryId: { $regex: new RegExp(`^${inquiryId.trim()}$`, 'i') } }).lean();
    if (!reg) {
      try {
        reg = await getOct25Database().Registration.findOne({ inquiryId: { $regex: new RegExp(`^${inquiryId.trim()}$`, 'i') } }).lean();
      } catch {
        reg = null;
      }
    }
    if (!reg) return res.status(404).json({ error: 'Registration not found.' });

    const pass = await Pass.findOne({
      $or: [
        { registrationId: reg._id },
        { inquiryId: reg.inquiryId }
      ]
    }).lean();

    const messages = await WhatsappMessage.find({
      $or: [
        { inquiryId: reg.inquiryId },
        { registrationId: reg._id }
      ]
    }).sort({ createdAt: 1 }).lean();

    const totals = {
      attempted: 0,
      sent: 0,
      delivered: 0,
      read: 0,
      failed: 0,
      pending: 0,
      paymentReminders: 0,
      manualBroadcasts: 0
    };

    const timeline = messages.map((m) => {
      const status = m.status || 'QUEUED';
      if (status === 'SENT' || status === 'DELIVERED' || status === 'READ') totals.sent++;
      if (status === 'DELIVERED' || status === 'READ') totals.delivered++;
      if (status === 'READ') totals.read++;
      if (status === 'FAILED') totals.failed++;
      if (status === 'QUEUED' || status === 'SENDING') totals.pending++;
      if (m.messageType === 'payment_pending') totals.paymentReminders++;
      if (m.trigger === 'manual_broadcast' || m.trigger === 'manual_admin_resend') totals.manualBroadcasts++;
      totals.attempted++;

      return {
        id: m._id,
        messageId: m.messageId,
        templateName: m.templateName,
        messageType: m.messageType,
        templateLanguage: m.templateLanguage || 'en_US',
        templateCategory: m.templateCategory || 'UTILITY',
        trigger: m.trigger,
        status: m.status,
        attemptCount: m.attemptCount || 0,
        maxAttempts: m.maxAttempts || 3,
        scheduledFor: m.scheduledFor,
        sentAt: m.sentAt,
        deliveredAt: m.deliveredAt,
        readAt: m.readAt,
        failedAt: m.failedAt,
        providerErrorCode: m.providerErrorCode,
        providerErrorMessage: m.providerErrorMessage,
        lastErrorCode: m.lastErrorCode,
        lastErrorMessage: m.lastErrorMessage || (m.providerErrorCode === '131026' ? 'Phone number not reachable on WhatsApp (not registered or offline)' : (m.providerErrorMessage || null)),
        providerMessageId: m.providerMessageId,
        executionSource: m.executionSource,
        providerMode: m.providerMode,
        createdAt: m.createdAt
      };
    });

    const isPaid = reg.payment?.status === 'captured' || reg.status === 'approved';
    const isPresent = reg.attendance === 'PRESENT' || reg.attendance === 'present' || reg.attendance === true;

    res.json({
      success: true,
      inquiryId: reg.inquiryId,
      customerName: `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim(),
      phoneNumberMasked: reg.phoneNumber ? reg.phoneNumber.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2') : '',
      paymentStatus: isPaid ? 'PAID' : (reg.payment?.status === 'failed' ? 'FAILED' : 'PENDING'),
      passStatus: pass?.status || 'NONE',
      passId: pass?.passId || null,
      whatsappOptIn: reg.whatsappOptIn !== false,
      attendance: isPresent ? 'PRESENT' : 'ABSENT',
      invitationVersion: reg.invitationVersion || 1,
      totals,
      timeline
    });
  } catch (err) {
    res.status(500).json({ error: 'Error fetching communication timeline.', details: err.message });
  }
};

/**
 * Get Event Communication Dashboard Overview & Aggregate Metrics (Zero N+1, < 50ms)
 */
export const getEventCommunicationDashboard = async (req, res) => {
  const { eventId } = req.params;
  if (!eventId) return res.status(400).json({ error: 'Event ID is required.' });

  try {
    const now = Date.now();
    const userRole = req.user?.role || 'ANON';
    const cacheKey = `${userRole}_${String(eventId || 'all')}`;
    const cached = commDashboardCache.get(cacheKey);
    if (cached && now < cached.expiry) {
      return res.json(cached.data);
    }

    let staffEvents = null;
    if (userRole === 'STAFF') {
      const [primStaffEvents, octStaffEvents] = await Promise.all([
        Event.find({ visibleToStaff: true }).select('id slug date').lean(),
        getOct25Database().Event.find({ visibleToStaff: true }).select('id slug date').lean().catch(() => [])
      ]);
      const merged = [...primStaffEvents, ...octStaffEvents];
      const seen = new Set();
      staffEvents = merged.filter(e => {
        const id = e.id || e.slug;
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
      if (!staffEvents || staffEvents.length === 0) {
        return res.json({
          success: true,
          eventId: 'none',
          eventName: 'No Assigned Events',
          eventDate: '',
          eventTime: '',
          venue: '',
          summary: {
            totalRegistrations: 0,
            confirmedRegistrations: 0,
            paymentPendingRegistrations: 0,
            whatsappOptIn: 0,
            whatsappOptOut: 0,
            attendedRegistrations: 0,
            totalMessagesAttempted: 0,
            totalMessagesSent: 0,
            totalMessagesDelivered: 0,
            totalMessagesRead: 0,
            totalMessagesFailed: 0,
            totalMessagesScheduled: 0,
            actionNeededCount: 0,
            deliveryRate: 0,
            readRate: 0,
            failureRate: 0
          },
          messageTypeStats: {},
          eventSettings: {}
        });
      }

      if (eventId && eventId !== 'all') {
        const isAllowed = staffEvents.some(e => e.id === eventId || e.slug === eventId || e.date === eventId);
        if (!isAllowed) {
          return res.json({
            success: true,
            eventId,
            eventName: 'Not Assigned',
            eventDate: '',
            eventTime: '',
            venue: '',
            summary: {
              totalRegistrations: 0,
              confirmedRegistrations: 0,
              paymentPendingRegistrations: 0,
              whatsappOptIn: 0,
              whatsappOptOut: 0,
              attendedRegistrations: 0,
              totalMessagesAttempted: 0,
              totalMessagesSent: 0,
              totalMessagesDelivered: 0,
              totalMessagesRead: 0,
              totalMessagesFailed: 0,
              totalMessagesScheduled: 0,
              actionNeededCount: 0,
              deliveryRate: 0,
              readRate: 0,
              failureRate: 0
            },
            messageTypeStats: {},
            eventSettings: {}
          });
        }
      }
    }

    let eventRegMatch = {};
    let eventMsgMatch = {};
    let event = null;

    const isMega = Boolean(
      eventId === 'prog-25oct-mega-seminar-2026' ||
      eventId === 'couple-seminar-25-october-2026' ||
      eventId === '2026-10-25' ||
      eventId === '25-10-2026' ||
      (typeof eventId === 'string' && eventId.includes('25oct'))
    );

    if (eventId && eventId !== 'all') {
      event = await eventService.getEventBySlug(eventId) || await Event.findOne(
        { $or: [{ id: eventId }, { slug: eventId }, { date: eventId }] },
        'id name slug date time venue city capacity status price isPaymentEnabled earlyRegistrationMode targetDatabase isMegaEvent'
      ).lean();

      if (!event && isMega) {
        try {
          event = await getOct25Database().Event.findOne(
            { $or: [{ id: eventId }, { slug: eventId }, { date: eventId }] },
            'id name slug date time venue city capacity status price isPaymentEnabled earlyRegistrationMode targetDatabase isMegaEvent'
          ).lean();
        } catch {
          event = null;
        }
      }

      const matchedIds = [eventId];
      if (event) {
        if (event.id && !matchedIds.includes(event.id)) matchedIds.push(event.id);
        if (event.slug && !matchedIds.includes(event.slug)) matchedIds.push(event.slug);
      }
      if (isMega) {
        ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026'].forEach(id => {
          if (!matchedIds.includes(id)) matchedIds.push(id);
        });
      }

      const dateMatches = [];
      if (event?.date) dateMatches.push({ programDate: event.date });
      if (isMega) {
        dateMatches.push({ programDate: '2026-10-25' });
        dateMatches.push({ programDate: '25-10-2026' });
      }

      eventRegMatch = {
        $or: [
          { programId: { $in: matchedIds } },
          ...dateMatches
        ],
        isDeleted: { $ne: true }
      };

      const msgDateMatches = [];
      if (event?.date) msgDateMatches.push({ eventDate: event.date });
      if (isMega) {
        msgDateMatches.push({ eventDate: '2026-10-25' });
        msgDateMatches.push({ eventDate: '25-10-2026' });
      }

      eventMsgMatch = {
        $or: [
          { eventId: { $in: matchedIds } },
          ...msgDateMatches
        ]
      };

      // Non-blocking self-healing reconciliation to guarantee queues and approved registrations never drift (skip synthetic test events)
      if (!eventId.startsWith('prog-test-') && !eventId.includes('test')) {
        communicationSchedulerService.reconcileEventLifecycleQueues(eventId).catch(() => {});
      }
    } else {
      if (userRole === 'STAFF' && staffEvents) {
        const allowedIds = staffEvents.flatMap(e => [e.id, e.slug, e.date].filter(Boolean));
        eventRegMatch = {
          $or: [
            { programId: { $in: allowedIds } },
            { programDate: { $in: staffEvents.map(e => e.date).filter(Boolean) } }
          ],
          isDeleted: { $ne: true }
        };
        eventMsgMatch = {
          $or: [
            { eventId: { $in: allowedIds } },
            { eventDate: { $in: staffEvents.map(e => e.date).filter(Boolean) } }
          ]
        };
      } else {
        // Global Overview: All events across the platform
        eventRegMatch = { isDeleted: { $ne: true } };
        eventMsgMatch = {};
      }
    }

    const isMegaEvent = isMega || Boolean(
      event && (
        event.isMegaEvent ||
        event.id === 'prog-25oct-mega-seminar-2026' ||
        event.slug === 'couple-seminar-25-october-2026' ||
        event.date === '2026-10-25' ||
        event.date === '25-10-2026' ||
        (event.targetDatabase && event.targetDatabase !== 'primary' && event.targetDatabase !== 'default')
      )
    );

    const aggPipeline = [
      { $match: eventRegMatch },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          confirmed: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
          pending: { $sum: { $cond: [{ $in: ['$status', ['pending', 'inquiry']] }, 1, 0] } },
          optIn: { $sum: { $cond: [{ $eq: ['$whatsappOptIn', true] }, 1, 0] } },
          optOut: { $sum: { $cond: [{ $eq: ['$whatsappOptIn', false] }, 1, 0] } },
          attended: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$status', 'approved'] },
                    { $in: ['$attendance', ['PRESENT', 'present', true]] }
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      }
    ];

    const fetchActionNeededForModel = async (RegModel) => {
      try {
        const regs = await RegModel.find(eventRegMatch)
          .select('inquiryId status payment whatsappOptOutAt')
          .lean();
        if (!regs || regs.length === 0) return [];
        const regIds = regs.map((r) => r.inquiryId);
        const failedInquiries = await WhatsappMessage.distinct('inquiryId', {
          inquiryId: { $in: regIds },
          status: 'FAILED'
        });
        const paymentFailedInquiries = regs
          .filter((r) => r.status !== 'approved' && r.payment?.status === 'failed')
          .map((r) => r.inquiryId);
        const optOutInquiries = regs.filter((r) => r.whatsappOptOutAt).map((r) => r.inquiryId);
        return Array.from(new Set([...failedInquiries, ...paymentFailedInquiries, ...optOutInquiries]));
      } catch {
        return [];
      }
    };

    let regAgg = {
      total: 0,
      confirmed: 0,
      pending: 0,
      optIn: 0,
      optOut: 0,
      attended: 0
    };
    let breakdown = [];
    let actionNeededIds = [];

    if (isMegaEvent) {
      const TargetReg = resolveModelsForEvent(event || eventId).Registration;
      const [regAggList, msgBreakdown, actIds] = await Promise.all([
        TargetReg.aggregate(aggPipeline),
        WhatsappMessage.aggregate([
          { $match: eventMsgMatch },
          {
            $group: {
              _id: { messageType: '$messageType', templateName: '$templateName', status: '$status' },
              count: { $sum: 1 }
            }
          }
        ]),
        fetchActionNeededForModel(TargetReg)
      ]);
      regAgg = regAggList[0] || regAgg;
      breakdown = msgBreakdown;
      actionNeededIds = actIds;
    } else if (eventId && eventId !== 'all') {
      const [regAggList, msgBreakdown, actIds] = await Promise.all([
        Registration.aggregate(aggPipeline),
        WhatsappMessage.aggregate([
          { $match: eventMsgMatch },
          {
            $group: {
              _id: { messageType: '$messageType', templateName: '$templateName', status: '$status' },
              count: { $sum: 1 }
            }
          }
        ]),
        fetchActionNeededForModel(Registration)
      ]);
      regAgg = regAggList[0] || regAgg;
      breakdown = msgBreakdown;
      actionNeededIds = actIds;
    } else {
      // Global Overview ('all')
      const shouldQueryOct25 = userRole !== 'STAFF' || (staffEvents && staffEvents.some(e => e.isMegaEvent || e.id === 'prog-25oct-mega-seminar-2026' || e.slug === 'couple-seminar-25-october-2026' || e.date === '2026-10-25'));
      const shouldQueryPrimary = userRole !== 'STAFF' || (staffEvents && staffEvents.some(e => !e.isMegaEvent && e.id !== 'prog-25oct-mega-seminar-2026' && e.slug !== 'couple-seminar-25-october-2026'));

      const oct25Reg = shouldQueryOct25 ? getOct25Database().Registration : null;

      const [primAggList, octAggList, msgBreakdown, primActIds, octActIds] = await Promise.all([
        shouldQueryPrimary ? Registration.aggregate(aggPipeline) : [],
        oct25Reg ? oct25Reg.aggregate(aggPipeline).catch(() => []) : [],
        WhatsappMessage.aggregate([
          { $match: eventMsgMatch },
          {
            $group: {
              _id: { messageType: '$messageType', templateName: '$templateName', status: '$status' },
              count: { $sum: 1 }
            }
          }
        ]),
        shouldQueryPrimary ? fetchActionNeededForModel(Registration) : [],
        oct25Reg ? fetchActionNeededForModel(oct25Reg) : []
      ]);

      const primAgg = primAggList[0] || { total: 0, confirmed: 0, pending: 0, optIn: 0, optOut: 0, attended: 0 };
      const octAgg = octAggList[0] || { total: 0, confirmed: 0, pending: 0, optIn: 0, optOut: 0, attended: 0 };

      regAgg = {
        total: primAgg.total + octAgg.total,
        confirmed: primAgg.confirmed + octAgg.confirmed,
        pending: primAgg.pending + octAgg.pending,
        optIn: primAgg.optIn + octAgg.optIn,
        optOut: primAgg.optOut + octAgg.optOut,
        attended: primAgg.attended + octAgg.attended
      };
      breakdown = msgBreakdown;
      actionNeededIds = Array.from(new Set([...primActIds, ...octActIds]));
    }

    const totalRegistrations = regAgg.total;
    const confirmedRegistrations = regAgg.confirmed;
    const paymentPendingRegistrations = regAgg.pending;
    const whatsappOptIn = regAgg.optIn;
    const whatsappOptOut = regAgg.optOut;
    const attendedRegistrations = regAgg.attended;

    // Top aggregate counters
    let totalMessagesAttempted = 0;
    let totalMessagesSent = 0;
    let totalMessagesDelivered = 0;
    let totalMessagesRead = 0;
    let totalMessagesFailed = 0;
    let totalMessagesScheduled = 0;

    const messageTypeStats = {
      registration_received: { eligible: totalRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      payment_pending: { eligible: paymentPendingRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      payment_confirmation: { eligible: confirmedRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      pass_delivery: { eligible: confirmedRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      invitation: { eligible: confirmedRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      reminder: { eligible: confirmedRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      feedback_request: { eligible: attendedRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      gallery_ready: { eligible: attendedRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      post_event: { eligible: attendedRegistrations > 0 ? attendedRegistrations : confirmedRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      event_update: { eligible: confirmedRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      event_cancelled: { eligible: totalRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      pass_reissued: { eligible: 0, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 },
      custom: { eligible: totalRegistrations, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 }
    };

    breakdown.forEach((item) => {
      let type = item._id?.messageType;
      const tpl = item._id?.templateName;
      const status = item._id?.status;
      const count = item.count || 0;

      totalMessagesAttempted += count;

      if (status === 'SENT' || status === 'DELIVERED' || status === 'READ') {
        totalMessagesSent += count;
      }
      if (status === 'DELIVERED' || status === 'READ') {
        totalMessagesDelivered += count;
      }
      if (status === 'READ') {
        totalMessagesRead += count;
      }
      if (status === 'FAILED') {
        totalMessagesFailed += count;
      }
      if (status === 'QUEUED' || status === 'SENDING') {
        totalMessagesScheduled += count;
      }

      // Canonicalize type based on templateName and messageType
      if (
        tpl === 'edkl_post_event_memories_feedback_v1' ||
        type === 'post_event' ||
        type === 'feedback_request' ||
        type === 'gallery_ready'
      ) {
        type = 'post_event';
      } else if (tpl === 'edkl_event_pass_reminder_24h_v1' || tpl === 'edkl_event_pass_reminder_v2' || type === 'reminder') {
        type = 'reminder';
      } else if (tpl === 'edkl_personal_invitation_24h_v2' || type === 'invitation') {
        type = 'invitation';
      } else if (tpl === 'edkl_payment_confirmed_pass_v1' || type === 'payment_confirmation' || type === 'pass_delivery') {
        type = 'payment_confirmation';
      } else if (
        tpl === 'edkl_payment_pending_v1' ||
        tpl === 'edkl_polite_payment_pending_v1' ||
        type === 'payment_pending'
      ) {
        type = 'payment_pending';
      }

      if (messageTypeStats[type]) {
        if (status === 'QUEUED' || status === 'SENDING') messageTypeStats[type].queued += count;
        if (status === 'SENT' || status === 'DELIVERED' || status === 'READ') messageTypeStats[type].sent += count;
        if (status === 'DELIVERED' || status === 'READ') messageTypeStats[type].delivered += count;
        if (status === 'READ') messageTypeStats[type].read += count;
        if (status === 'FAILED') messageTypeStats[type].failed += count;
      }
    });

    // Mirror post_event stats to feedback_request and gallery_ready for backward compatibility
    messageTypeStats.feedback_request = { ...messageTypeStats.post_event, eligible: attendedRegistrations };
    messageTypeStats.gallery_ready = { ...messageTypeStats.post_event, eligible: attendedRegistrations };

    // Calculate rates
    Object.keys(messageTypeStats).forEach((type) => {
      const s = messageTypeStats[type];
      s.deliveryRate = s.sent > 0 ? Math.round((s.delivered / s.sent) * 100) : 0;
      s.readRate = s.delivered > 0 ? Math.round((s.read / s.delivered) * 100) : 0;
      s.failureRate = (s.sent + s.failed) > 0 ? Math.round((s.failed / (s.sent + s.failed)) * 100) : 0;
    });

    const deliveryRate = totalMessagesSent > 0 ? Math.round((totalMessagesDelivered / totalMessagesSent) * 100) : 0;
    const readRate = totalMessagesDelivered > 0 ? Math.round((totalMessagesRead / totalMessagesDelivered) * 100) : 0;
    const failureRate = totalMessagesAttempted > 0 ? Math.round((totalMessagesFailed / totalMessagesAttempted) * 100) : 0;
    const actionNeededCount = (actionNeededIds || []).filter(Boolean).length;

    const result = {
      success: true,
      eventId: event?.id || (isMegaEvent ? 'prog-25oct-mega-seminar-2026' : eventId),
      eventName: event?.name || (isMegaEvent ? 'Ek Duje Ke Liye - World Record Couple Seminar' : (eventId === 'all' ? 'All Seminar Slots' : 'Seminar Slot')),
      eventDate: event?.date || (isMegaEvent ? '2026-10-25' : ''),
      eventTime: event?.time || (isMegaEvent ? '8:30 PM' : ''),
      venue: event?.venue || (isMegaEvent ? 'Sardar Smruti Bhavan, Surat' : ''),
      city: event?.city || (isMegaEvent ? 'Surat' : ''),
      capacity: event?.capacity || 0,
      price: event?.price || 1500,
      summary: {
        totalRegistrations,
        confirmedRegistrations,
        paymentPendingRegistrations,
        whatsappOptIn,
        whatsappOptOut,
        attendedRegistrations,
        totalMessagesAttempted,
        totalMessagesSent,
        totalMessagesDelivered,
        totalMessagesRead,
        totalMessagesFailed,
        totalMessagesScheduled,
        actionNeededCount,
        deliveryRate,
        readRate,
        failureRate
      },
      messageTypeStats,
      eventSettings: {
        isPaymentEnabled: event?.isPaymentEnabled !== false,
        earlyRegistrationMode: event?.earlyRegistrationMode === true
      }
    };

    commDashboardCache.set(cacheKey, { data: result, expiry: now + 5000 });
    res.json(result);
  } catch (err) {
    logger.error('Error generating event communication dashboard:', err);
    res.status(500).json({ error: 'Error generating communication dashboard.', details: err.message });
  }
};

/**
 * Get Per-Person Registration Communication Table (Server-side Pagination, Filters, Zero N+1, < 100ms)
 */
export const getEventRegistrationsCommunication = async (req, res) => {
  const { eventId } = req.params;
  if (!eventId) return res.status(400).json({ error: 'Event ID is required.' });

  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 25, 1), 100);
    const search = req.query.search ? String(req.query.search).trim() : '';
    const paymentFilter = req.query.paymentStatus ? String(req.query.paymentStatus).toUpperCase() : 'ALL';
    const attendanceFilter = req.query.attendance ? String(req.query.attendance).toUpperCase() : 'ALL';
    const messageStatusFilter = req.query.messageStatus ? String(req.query.messageStatus).toUpperCase() : 'ALL';
    const messageTypeFilter = req.query.messageType ? String(req.query.messageType).toLowerCase() : 'ALL';
    const healthFilter = req.query.health ? String(req.query.health).toUpperCase() : 'ALL';
    const userRole = req.user?.role || 'ANON';

    const now = Date.now();
    const cacheKey = JSON.stringify({ userRole, eventId, page, limit, search, paymentFilter, attendanceFilter, messageStatusFilter, messageTypeFilter, healthFilter });
    const cached = eventRegsCommCache.get(cacheKey);
    if (cached && now < cached.expiry) {
      res.set('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
      res.set('ETag', cached.etag);
      if (req.headers['if-none-match'] === cached.etag) {
        return res.status(304).end();
      }
      return res.json(cached.data);
    }

    let staffEvents = null;
    if (userRole === 'STAFF') {
      const [primStaffEvents, octStaffEvents] = await Promise.all([
        Event.find({ visibleToStaff: true }).select('id slug date').lean(),
        getOct25Database().Event.find({ visibleToStaff: true }).select('id slug date').lean().catch(() => [])
      ]);
      const merged = [...primStaffEvents, ...octStaffEvents];
      const seen = new Set();
      staffEvents = merged.filter(e => {
        const id = e.id || e.slug;
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
      if (!staffEvents || staffEvents.length === 0) {
        return res.json({
          success: true,
          eventId: eventId || 'all',
          pagination: { total: 0, page: 1, limit, totalPages: 1 },
          rows: []
        });
      }

      if (eventId && eventId !== 'all') {
        const isAllowed = staffEvents.some(e => e.id === eventId || e.slug === eventId || e.date === eventId);
        if (!isAllowed) {
          return res.json({
            success: true,
            eventId,
            pagination: { total: 0, page: 1, limit, totalPages: 1 },
            rows: []
          });
        }
      }
    }

    let eventMatchOr = [];
    let event = null;

    const isMega = Boolean(
      eventId === 'prog-25oct-mega-seminar-2026' ||
      eventId === 'couple-seminar-25-october-2026' ||
      eventId === '2026-10-25' ||
      eventId === '25-10-2026' ||
      (typeof eventId === 'string' && eventId.includes('25oct'))
    );

    if (eventId && eventId !== 'all') {
      event = await eventService.getEventBySlug(eventId) || await Event.findOne(
        { $or: [{ id: eventId }, { slug: eventId }, { date: eventId }] },
        'id name slug date time venue city capacity status price isPaymentEnabled earlyRegistrationMode targetDatabase isMegaEvent'
      ).lean();

      if (!event && isMega) {
        try {
          event = await getOct25Database().Event.findOne(
            { $or: [{ id: eventId }, { slug: eventId }, { date: eventId }] },
            'id name slug date time venue city capacity status price isPaymentEnabled earlyRegistrationMode targetDatabase isMegaEvent'
          ).lean();
        } catch {
          event = null;
        }
      }

      const matchedIds = [eventId];
      if (event) {
        if (event.id && !matchedIds.includes(event.id)) matchedIds.push(event.id);
        if (event.slug && !matchedIds.includes(event.slug)) matchedIds.push(event.slug);
      }
      if (isMega) {
        ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026'].forEach(id => {
          if (!matchedIds.includes(id)) matchedIds.push(id);
        });
      }

      const dateMatches = [];
      if (event?.date) dateMatches.push({ programDate: event.date });
      if (isMega) {
        dateMatches.push({ programDate: '2026-10-25' });
        dateMatches.push({ programDate: '25-10-2026' });
      }

      eventMatchOr = [
        { programId: { $in: matchedIds } },
        ...dateMatches
      ];
    } else {
      if (userRole === 'STAFF' && staffEvents) {
        const allowedIds = staffEvents.flatMap(e => [e.id, e.slug, e.date].filter(Boolean));
        eventMatchOr = [
          { programId: { $in: allowedIds } },
          { programDate: { $in: staffEvents.map(e => e.date).filter(Boolean) } }
        ];
      } else {
        // Global Overview: Show all non-deleted registrations across all events
        eventMatchOr = [];
      }
    }

    const andConditions = [
      ...(eventMatchOr.length > 0 ? [{ $or: eventMatchOr }] : []),
      { isDeleted: { $ne: true } }
    ];

    if (search) {
      const cleanSearch = search.replace(/[-[\]{}()*+?.,\\^$|#]/g, '\\$&');
      const phoneDigits = search.replace(/\D/g, '');
      const searchTerms = search.split(/\s*&\s*|\s+/).filter(Boolean);

      const searchOr = [
        { husbandName: { $regex: cleanSearch, $options: 'i' } },
        { wifeName: { $regex: cleanSearch, $options: 'i' } },
        { surname: { $regex: cleanSearch, $options: 'i' } },
        { inquiryId: { $regex: cleanSearch, $options: 'i' } },
        { phoneNumber: { $regex: cleanSearch, $options: 'i' } }
      ];

      if (phoneDigits.length >= 4) {
        searchOr.push({ phoneNumber: { $regex: phoneDigits, $options: 'i' } });
      }

      // If user typed multi-word names like "Ravi & Krupa" or "Ravi Devani"
      if (searchTerms.length >= 2) {
        searchOr.push({
          $and: searchTerms.map((term) => ({
            $or: [
              { husbandName: { $regex: term.replace(/[-[\]{}()*+?.,\\^$|#]/g, '\\$&'), $options: 'i' } },
              { wifeName: { $regex: term.replace(/[-[\]{}()*+?.,\\^$|#]/g, '\\$&'), $options: 'i' } },
              { surname: { $regex: term.replace(/[-[\]{}()*+?.,\\^$|#]/g, '\\$&'), $options: 'i' } },
              { inquiryId: { $regex: term.replace(/[-[\]{}()*+?.,\\^$|#]/g, '\\$&'), $options: 'i' } }
            ]
          }))
        });
      }

      andConditions.push({ $or: searchOr });
    }

    if (paymentFilter === 'PAID') {
      andConditions.push({ status: 'approved' });
    } else if (paymentFilter === 'PENDING') {
      andConditions.push({ status: { $in: ['pending', 'inquiry'] } });
    } else if (paymentFilter === 'FAILED') {
      andConditions.push({ 'payment.status': 'failed' });
    }

    if (attendanceFilter === 'PRESENT') {
      andConditions.push({
        $or: [{ attendance: 'PRESENT' }, { attendance: 'present' }, { attendance: true }]
      });
    } else if (attendanceFilter === 'ABSENT') {
      andConditions.push({
        $or: [{ attendance: 'ABSENT' }, { attendance: 'absent' }, { attendance: false }, { attendance: 'unmarked' }]
      });
    }

    const matchQuery = { $and: andConditions };

    const hasPostFilters = healthFilter !== 'ALL' || messageStatusFilter !== 'ALL';
    const isMegaEvent = isMega || Boolean(
      event && (
        event.isMegaEvent ||
        event.id === 'prog-25oct-mega-seminar-2026' ||
        event.slug === 'couple-seminar-25-october-2026' ||
        event.date === '2026-10-25' ||
        event.date === '25-10-2026' ||
        (event.targetDatabase && event.targetDatabase !== 'primary' && event.targetDatabase !== 'default')
      )
    );

    let totalRegistrations = 0;
    let registrations = [];
    const selectFields = 'inquiryId customerToken husbandName wifeName surname phoneNumber programId programName programDate isVip whatsappOptIn whatsappMarketingOptIn whatsappOptOutAt status payment attendance isDeleted createdAt updatedAt paymentReminder';
    const postFilterFetchLimit = 2000;
    const querySkip = hasPostFilters ? 0 : (page - 1) * limit;
    const queryLimit = hasPostFilters ? postFilterFetchLimit : limit;

    if (isMegaEvent) {
      const TargetReg = resolveModelsForEvent(event || eventId).Registration;
      [totalRegistrations, registrations] = await Promise.all([
        TargetReg.countDocuments(matchQuery),
        TargetReg.find(matchQuery)
          .sort({ createdAt: -1 })
          .skip(querySkip)
          .limit(queryLimit)
          .select(selectFields)
          .lean()
      ]);
    } else if (eventId && eventId !== 'all') {
      [totalRegistrations, registrations] = await Promise.all([
        Registration.countDocuments(matchQuery),
        Registration.find(matchQuery)
          .sort({ createdAt: -1 })
          .skip(querySkip)
          .limit(queryLimit)
          .select(selectFields)
          .lean()
      ]);
    } else {
      // Global Overview ('all')
      const shouldQueryOct25 = userRole !== 'STAFF' || (staffEvents && staffEvents.some(e => e.isMegaEvent || e.id === 'prog-25oct-mega-seminar-2026' || e.slug === 'couple-seminar-25-october-2026' || e.date === '2026-10-25'));
      const shouldQueryPrimary = userRole !== 'STAFF' || (staffEvents && staffEvents.some(e => !e.isMegaEvent && e.id !== 'prog-25oct-mega-seminar-2026' && e.slug !== 'couple-seminar-25-october-2026'));

      const oct25Reg = shouldQueryOct25 ? getOct25Database().Registration : null;
      const [primaryCount, oct25Count] = await Promise.all([
        shouldQueryPrimary ? Registration.countDocuments(matchQuery) : 0,
        oct25Reg ? oct25Reg.countDocuments(matchQuery).catch(() => 0) : 0
      ]);
      totalRegistrations = primaryCount + oct25Count;

      if (oct25Count === 0 && shouldQueryPrimary) {
        registrations = await Registration.find(matchQuery)
          .sort({ createdAt: -1 })
          .skip(querySkip)
          .limit(queryLimit)
          .select(selectFields)
          .lean();
      } else if (!shouldQueryPrimary && oct25Reg) {
        registrations = await oct25Reg.find(matchQuery)
          .sort({ createdAt: -1 })
          .skip(querySkip)
          .limit(queryLimit)
          .select(selectFields)
          .lean();
      } else if (oct25Count > 0 && shouldQueryPrimary) {
        const fetchLimit = Math.min(querySkip + queryLimit, postFilterFetchLimit);
        const [primDocs, octDocs] = await Promise.all([
          Registration.find(matchQuery)
            .sort({ createdAt: -1 })
            .limit(fetchLimit)
            .select(selectFields)
            .lean(),
          oct25Reg.find(matchQuery)
            .sort({ createdAt: -1 })
            .limit(fetchLimit)
            .select(selectFields)
            .lean()
        ]);
        const merged = [...primDocs, ...octDocs].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        registrations = merged.slice(querySkip, querySkip + queryLimit);
      }
    }

    const totalPages = Math.ceil(totalRegistrations / limit) || 1;
    const regIds = registrations.map((r) => r._id);
    const inquiryIds = registrations.map((r) => r.inquiryId);

    // Fetch passes and messages in parallel batch (< 40ms)
    const [passes, messages] = await Promise.all([
      Pass.find({
        $or: [
          { registrationId: { $in: regIds } },
          { inquiryId: { $in: inquiryIds } }
        ]
      })
        .select('passId status version qrVersion registrationId inquiryId')
        .lean(),
      WhatsappMessage.find({
        $or: [
          { registrationId: { $in: regIds } },
          { inquiryId: { $in: inquiryIds } }
        ]
      })
        .select('messageId registrationId inquiryId messageType status trigger templateName sentAt deliveredAt readAt failedAt lastErrorMessage lastErrorCode providerErrorMessage providerErrorCode scheduledFor createdAt')
        .sort({ createdAt: 1 })
        .lean()
    ]);

    const passMap = new Map();
    passes.forEach((p) => {
      if (p.registrationId) passMap.set(String(p.registrationId), p);
      if (p.inquiryId) passMap.set(String(p.inquiryId), p);
    });

    const msgMap = new Map();
    messages.forEach((m) => {
      if (m.registrationId) {
        const key = String(m.registrationId);
        if (!msgMap.has(key)) msgMap.set(key, []);
        msgMap.get(key).push(m);
      }
      if (m.inquiryId) {
        const key = String(m.inquiryId);
        if (!msgMap.has(key)) msgMap.set(key, []);
        msgMap.get(key).push(m);
      }
    });

    const rows = registrations.map((reg) => {
      const regIdStr = String(reg._id);
      const pass = passMap.get(regIdStr) || passMap.get(reg.inquiryId);

      const regMsgsByRegId = msgMap.get(regIdStr) || [];
      const regMsgsByInquiry = msgMap.get(reg.inquiryId) || [];
      const seenMsgIds = new Set();
      const regMsgs = [];
      for (const m of [...regMsgsByRegId, ...regMsgsByInquiry]) {
        const mKey = String(m.messageId || m._id);
        if (!seenMsgIds.has(mKey)) {
          seenMsgIds.add(mKey);
          regMsgs.push(m);
        }
      }

      const isPaid = reg.payment?.status === 'captured' || reg.status === 'approved';
      const isPresent = reg.attendance === 'PRESENT' || reg.attendance === 'present' || reg.attendance === true;
      const optIn = reg.whatsappOptIn !== false;

      // Extract specific lifecycle messages with robust matching across templateName, trigger, and messageType
      const mReg = regMsgs.find((m) =>
        m.messageType === 'registration_received' ||
        m.templateName?.includes('registration_received') ||
        m.trigger === 'registration_received'
      );
      const mPayReminders = regMsgs.filter((m) =>
        m.messageType === 'payment_pending' ||
        m.templateName?.includes('payment_pending') ||
        m.templateName?.includes('polite_payment') ||
        m.trigger === 'payment_reminder_10m' ||
        m.trigger === 'payment_reminder_24h' ||
        m.trigger === 'payment_pending' ||
        m.trigger === 'registration_created'
      );
      const remindersSentCount = mPayReminders.filter((m) => ['SENT', 'DELIVERED', 'READ'].includes(m.status)).length;
      const remindersFailedCount = mPayReminders.filter((m) => m.status === 'FAILED').length;
      const mPayConf = regMsgs.find((m) =>
        (m.messageType === 'payment_confirmation' ||
         m.templateName?.includes('payment_confirmed') ||
         m.trigger === 'payment_verified' ||
         m.trigger === 'manual_approval') &&
        !(m.templateName && (m.templateName.includes('payment_pending') || m.templateName.includes('polite_payment')))
      );
      const mInv = regMsgs.find((m) =>
        m.messageType === 'invitation' ||
        m.templateName?.includes('invitation') ||
        m.trigger === 'scheduled_48h_invitation' ||
        m.trigger === 'invitation_48h_catchup' ||
        m.trigger === 'invitation_48h' ||
        m.trigger === 'scheduled_24h_invitation'
      );
      const mRem = regMsgs.find((m) =>
        m.messageType === 'reminder' ||
        m.templateName?.includes('pass_reminder') ||
        m.trigger === 'scheduled_24h_pass_reminder' ||
        m.trigger === 'scheduled_48h_pass_reminder' ||
        m.trigger === 'reminder_24h'
      );

      // Totals
      const totals = {
        attempted: regMsgs.length,
        sent: regMsgs.filter((m) => ['SENT', 'DELIVERED', 'READ'].includes(m.status)).length,
        delivered: regMsgs.filter((m) => ['DELIVERED', 'READ'].includes(m.status)).length,
        read: regMsgs.filter((m) => m.status === 'READ').length,
        failed: regMsgs.filter((m) => m.status === 'FAILED').length,
        pending: regMsgs.filter((m) => ['QUEUED', 'SENDING'].includes(m.status)).length,
        paymentReminders: mPayReminders.length,
        manualBroadcasts: regMsgs.filter((m) => m.trigger === 'manual_broadcast').length
      };

      // Last communication
      const lastMsg = regMsgs.length > 0 ? regMsgs[regMsgs.length - 1] : null;
      const lastCommunication = lastMsg ? {
        messageType: lastMsg.messageType,
        status: lastMsg.status,
        at: lastMsg.readAt || lastMsg.deliveredAt || lastMsg.sentAt || lastMsg.createdAt,
        templateName: lastMsg.templateName
      } : null;

      // Next communication
      const nextPending = regMsgs.find((m) => ['QUEUED', 'SENDING'].includes(m.status) && m.scheduledFor);
      const nextCommunication = nextPending ? {
        messageType: nextPending.messageType,
        scheduledFor: nextPending.scheduledFor,
        templateName: nextPending.templateName
      } : null;

      // Deterministic Health Status: HEALTHY, WAITING, ACTION_NEEDED
      let health = 'HEALTHY';
      let healthReason = '';
      if (totals.failed > 0) {
        health = 'ACTION_NEEDED';
        const failedMsg = regMsgs.find((m) => m.status === 'FAILED');
        const errDesc = failedMsg?.lastErrorMessage || failedMsg?.providerErrorMessage;
        const errCode = failedMsg?.providerErrorCode || failedMsg?.lastErrorCode;
        if (errCode === '131026' || (errDesc && errDesc.toLowerCase().includes('undeliverable'))) {
          healthReason = 'Phone number not reachable on WhatsApp (not registered or offline)';
        } else if (errDesc) {
          healthReason = errDesc;
        } else {
          healthReason = 'WhatsApp message dispatch failed';
        }
      } else if (!isPaid && reg.payment?.status === 'failed') {
        health = 'ACTION_NEEDED';
        healthReason = 'Payment transaction failed at gateway';
      } else if (reg.whatsappOptOutAt) {
        health = 'ACTION_NEEDED';
        healthReason = 'Recipient opted out of WhatsApp messages';
      } else if (totals.pending > 0 || (!isPaid && reg.status === 'pending')) {
        health = 'WAITING';
        healthReason = isPaid ? 'Scheduled messages queued in worker' : 'Awaiting payment from couple';
      } else {
        health = 'HEALTHY';
        healthReason = isPaid ? 'All lifecycle messages delivered' : 'Registration active';
      }

      // Reason if missing helper with standard lifecycle why-not-sent enums
      const eventStartAt = communicationSchedulerService.parseEventDateTime(event?.date, event?.time || '8:30 PM');
      const nowTime = new Date();
      const remainingMinutes = eventStartAt ? (eventStartAt.getTime() - nowTime.getTime()) / (60 * 1000) : 999999;

      const getReason = (type) => {
        if (!optIn) return 'WHATSAPP_OPT_OUT';
        if (!reg.phoneNumber) return 'PHONE_MISSING';
        if (event?.status === 'cancelled') return 'EVENT_CANCELLED';
        if (eventStartAt && nowTime >= eventStartAt) {
          if (type === 'pass_reminder_48h' || type === 'invitation_24h' || type === 'payment_reminder') {
            return 'EVENT_STARTED';
          }
        }
        if (type === 'payment_reminder') {
          if (isPaid) return 'NOT_REQUIRED';
          if (event?.isPaymentEnabled === false || event?.earlyRegistrationMode === true) return 'PAYMENT_NOT_OPEN';
          return 'PAYMENT_PENDING';
        }
        if (type === 'payment_confirmed') {
          if (reg.isVip || reg.payment?.provider === 'manual_invite' || reg.payment?.amount === 0) return 'NOT_REQUIRED';
          if (!isPaid) return 'PAYMENT_NOT_COMPLETE';
          if (!pass || pass.status !== 'ACTIVE') return 'PASS_NOT_ACTIVE';
        }
        if (type === 'pass_reminder_24h' || type === 'pass_reminder_48h') {
          if (!isPaid) return 'PAYMENT_NOT_COMPLETE';
          if (remainingMinutes <= 24 * 60) return '24H_WINDOW_EXPIRED';
        }
        if (type === 'invitation_48h' || type === 'invitation_24h') {
          if (!isPaid) return 'PAYMENT_NOT_COMPLETE';
          if (event?.personalizedInvitationEnabled === false) return 'DISABLED_FOR_EVENT';
          if (remainingMinutes < 120) return 'TOO_CLOSE_TO_EVENT';
          if (remainingMinutes < 48 * 60) return 'LATE_INVITATION_SCHEDULED';
        }
        if (type === 'post_event') {
          if (!isPaid) return 'PAYMENT_NOT_COMPLETE';
          const midnight = calculateEventMidnightIST(event?.date);
          if (midnight && nowTime < midnight) return 'EVENT_UPCOMING';
          if (!isPresent) return 'NO_ATTENDANCE';
          return 'NOT_YET_DUE';
        }
        return 'NOT_YET_DUE';
      };

      const isPaymentNotOpen = Boolean(!isPaid && (event?.isPaymentEnabled === false || event?.earlyRegistrationMode === true));

      const mPostCombined = regMsgs.find((m) =>
        m.messageType === 'post_event' ||
        m.templateName === 'edkl_post_event_memories_feedback_v1' ||
        m.trigger === 'post_event_memories_feedback' ||
        m.messageType === 'gallery_ready' ||
        m.messageType === 'feedback_request'
      );

      const m10m = mPayReminders.find((m) => m.trigger === 'payment_reminder_10m' || m.trigger === 'registration_created' || m.trigger === 'payment_activation_open');
      const m24h = mPayReminders.find((m) => m.trigger === 'payment_reminder_24h');

      const regAgeMs = Date.now() - new Date(reg.createdAt || 0).getTime();
      const isUnder10mCooldown = regAgeMs < 10 * 60 * 1000;
      const has24hQueued = Boolean(m24h && ['QUEUED', 'SENDING'].includes(m24h.status));
      const has10mQueued = Boolean(m10m && ['QUEUED', 'SENDING'].includes(m10m.status));

      let reminderStatus = 'SCHEDULED';
      if (isPaid) {
        reminderStatus = 'NOT_REQUIRED';
      } else if (remindersSentCount > 0) {
        const deliveredOrRead = mPayReminders.filter((m) => ['SENT', 'DELIVERED', 'READ'].includes(m.status));
        if (deliveredOrRead.some((m) => m.status === 'READ')) {
          reminderStatus = 'READ';
        } else if (deliveredOrRead.some((m) => m.status === 'DELIVERED')) {
          reminderStatus = 'DELIVERED';
        } else {
          reminderStatus = 'SENT';
        }
      } else if (remindersFailedCount > 0) {
        reminderStatus = 'FAILED';
      } else if (reg.status === 'rejected' || reg.status === 'cancelled') {
        reminderStatus = 'NOT_REQUIRED';
      } else if (isPaymentNotOpen) {
        reminderStatus = 'NOT_OPEN_YET';
      } else if (has10mQueued) {
        reminderStatus = 'QUEUED_10M';
      } else if (has24hQueued) {
        reminderStatus = 'QUEUED_24H';
      } else if (isUnder10mCooldown) {
        reminderStatus = 'COOLDOWN_10M';
      } else {
        reminderStatus = 'WAITING_10M';
      }

      const cooldownRemainingMinutes = isUnder10mCooldown
        ? Math.max(1, Math.ceil((10 * 60 * 1000 - regAgeMs) / 60000))
        : null;

      const nextQueuedRem = mPayReminders.find((m) => ['QUEUED', 'SENDING'].includes(m.status));
      const nextScheduledAt = nextQueuedRem?.scheduledFor || m24h?.scheduledFor || reg.paymentReminder?.nextReminderAt || null;

      return {
        inquiryId: reg.inquiryId,
        coupleName: `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim(),
        maskedPhone: reg.phoneNumber ? reg.phoneNumber.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2') : '',
        programId: reg.programId,
        programName: reg.programName || event?.name || (isMegaEvent ? 'Ek Duje Ke Liye - World Record Couple Seminar' : 'Seminar Slot'),
        programDate: reg.programDate || event?.date || (isMegaEvent ? '2026-10-25' : ''),
        paymentStatus: isPaid ? 'PAID' : (isPaymentNotOpen ? 'NOT_OPEN_YET' : (reg.payment?.status === 'failed' ? 'FAILED' : 'PENDING')),
        paymentAmount: reg.payment?.amount || 1500,
        passId: pass?.passId || null,
        passStatus: pass?.status || (isPaid ? 'PENDING' : 'NOT_ISSUED'),
        whatsappOptIn: optIn,
        attendance: isPresent ? 'PRESENT' : 'ABSENT',
        messages: {
          paymentReminder: {
            count: mPayReminders.length,
            sentCount: remindersSentCount,
            failedCount: remindersFailedCount,
            status: reminderStatus,
            lastError: mPayReminders.find((m) => m.status === 'FAILED')?.lastErrorMessage ||
                       (mPayReminders.find((m) => m.status === 'FAILED')?.providerErrorCode === '131026' ? 'Phone number not reachable on WhatsApp' : mPayReminders.find((m) => m.status === 'FAILED')?.providerErrorMessage) || null,
            lastErrorCode: mPayReminders.find((m) => m.status === 'FAILED')?.providerErrorCode || mPayReminders.find((m) => m.status === 'FAILED')?.lastErrorCode || null,
            attempts: mPayReminders.map((m) => ({
              messageId: m.messageId,
              trigger: m.trigger,
              status: m.status,
              sentAt: m.sentAt,
              deliveredAt: m.deliveredAt,
              readAt: m.readAt,
              failedAt: m.failedAt,
              error: m.lastErrorMessage || (m.providerErrorCode === '131026' ? 'Phone number not reachable on WhatsApp' : m.providerErrorMessage) || null,
              errorCode: m.providerErrorCode || m.lastErrorCode || null
            })),
            nextScheduledAt,
            reasonIfMissing: mPayReminders.length === 0 ? getReason('payment_reminder') : null
          },

          paymentConfirmed: mPayConf ? {
            status: mPayConf.status,
            sentAt: mPayConf.sentAt,
            deliveredAt: mPayConf.deliveredAt,
            readAt: mPayConf.readAt,
            failedAt: mPayConf.failedAt,
            reasonIfMissing: null
          } : {
            status: (reg.isVip || reg.payment?.provider === 'manual_invite' || reg.payment?.amount === 0)
              ? 'NOT_REQUIRED'
              : (isPaid ? 'PENDING' : 'NOT_SENT'),
            reasonIfMissing: getReason('payment_confirmed')
          },

          invitation48h: mInv ? {
            status: mInv.status,
            scheduledFor: mInv.scheduledFor,
            sentAt: mInv.sentAt,
            deliveredAt: mInv.deliveredAt,
            readAt: mInv.readAt,
            failedAt: mInv.failedAt,
            reasonIfMissing: null
          } : { status: isPaid && remainingMinutes >= 120 ? 'SCHEDULED' : 'SKIPPED', reasonIfMissing: getReason('invitation_48h') },

          reminder24h: mRem ? {
            status: mRem.status,
            scheduledFor: mRem.scheduledFor,
            sentAt: mRem.sentAt,
            deliveredAt: mRem.deliveredAt,
            readAt: mRem.readAt,
            failedAt: mRem.failedAt,
            reasonIfMissing: null
          } : { status: isPaid && remainingMinutes > 24 * 60 ? 'SCHEDULED' : 'SKIPPED', reasonIfMissing: getReason('pass_reminder_24h') },

          postEvent: mPostCombined ? {
            status: mPostCombined.status,
            scheduledFor: mPostCombined.scheduledFor,
            sentAt: mPostCombined.sentAt,
            deliveredAt: mPostCombined.deliveredAt,
            readAt: mPostCombined.readAt,
            failedAt: mPostCombined.failedAt,
            reasonIfMissing: null
          } : {
            status: isPaid ? (nowTime < calculateEventMidnightIST(event?.date) ? 'SCHEDULED' : (isPresent ? 'WAITING' : 'NOT_ELIGIBLE')) : 'NOT_ELIGIBLE',
            reasonIfMissing: getReason('post_event')
          },

          // Canonical + backwards-compatible keys
          registration: mReg ? { status: mReg.status, sentAt: mReg.sentAt, deliveredAt: mReg.deliveredAt, readAt: mReg.readAt, failedAt: mReg.failedAt, reasonIfMissing: null } : { status: !optIn ? 'SKIPPED' : 'NOT_REQUIRED', reasonIfMissing: !optIn ? 'WHATSAPP_OPT_OUT' : 'NOT_REQUIRED' },
          passReminder24h: mRem ? { status: mRem.status, scheduledFor: mRem.scheduledFor, sentAt: mRem.sentAt, deliveredAt: mRem.deliveredAt, readAt: mRem.readAt, failedAt: mRem.failedAt, reasonIfMissing: null } : { status: isPaid && remainingMinutes > 24 * 60 ? 'SCHEDULED' : 'SKIPPED', reasonIfMissing: getReason('pass_reminder_24h') },
          passReminder48h: mRem ? { status: mRem.status, scheduledFor: mRem.scheduledFor, sentAt: mRem.sentAt, deliveredAt: mRem.deliveredAt, readAt: mRem.readAt, failedAt: mRem.failedAt, reasonIfMissing: null } : { status: isPaid && remainingMinutes > 24 * 60 ? 'SCHEDULED' : 'SKIPPED', reasonIfMissing: getReason('pass_reminder_24h') },
          invitation24h: mInv ? { status: mInv.status, scheduledFor: mInv.scheduledFor, sentAt: mInv.sentAt, deliveredAt: mInv.deliveredAt, readAt: mInv.readAt, failedAt: mInv.failedAt, reasonIfMissing: null } : { status: isPaid && remainingMinutes >= 120 ? 'SCHEDULED' : 'SKIPPED', reasonIfMissing: getReason('invitation_48h') },
          feedback: mPostCombined ? { status: mPostCombined.status } : { status: isPaid ? (nowTime < calculateEventMidnightIST(event?.date) ? 'SCHEDULED' : (isPresent ? 'WAITING' : 'NOT_ELIGIBLE')) : 'NOT_ELIGIBLE', reasonIfMissing: getReason('post_event') },
          gallery: mPostCombined ? { status: mPostCombined.status } : { status: isPaid ? (nowTime < calculateEventMidnightIST(event?.date) ? 'SCHEDULED' : (isPresent ? 'WAITING' : 'NOT_ELIGIBLE')) : 'NOT_ELIGIBLE', reasonIfMissing: getReason('post_event') }
        },
        totals,
        lastCommunication,
        nextCommunication,
        health,
        healthReason
      };
    });

    // Post-filters (applied across full candidate set before pagination so filtered pages are accurate)
    let filteredRows = rows;
    if (healthFilter !== 'ALL') {
      const normalizedHealthFilter = healthFilter === 'IN_PROGRESS' ? 'WAITING' : healthFilter;
      filteredRows = filteredRows.filter(
        (r) => r.health === normalizedHealthFilter || (normalizedHealthFilter === 'HEALTHY' && r.health === 'GOOD')
      );
    }
    if (messageStatusFilter === 'READ') {
      filteredRows = filteredRows.filter((r) => r.totals.read > 0);
    } else if (messageStatusFilter === 'DELIVERED_NOT_READ') {
      filteredRows = filteredRows.filter((r) => r.totals.delivered > r.totals.read);
    } else if (messageStatusFilter === 'SENT_NOT_DELIVERED') {
      filteredRows = filteredRows.filter((r) => r.totals.sent > r.totals.delivered);
    } else if (messageStatusFilter === 'FAILED' || messageStatusFilter === 'NOT_DELIVERED') {
      filteredRows = filteredRows.filter((r) => r.totals.failed > 0);
    }

    const effectiveTotal = hasPostFilters ? filteredRows.length : totalRegistrations;
    const effectiveTotalPages = Math.ceil(effectiveTotal / limit) || 1;
    const paginatedRows = hasPostFilters ? filteredRows.slice((page - 1) * limit, page * limit) : filteredRows;

    const responsePayload = {
      success: true,
      pagination: {
        total: effectiveTotal,
        page,
        limit,
        totalPages: effectiveTotalPages
      },
      rows: paginatedRows
    };

    const firstRegId = paginatedRows[0]?.inquiryId || '';
    const lastRegId = paginatedRows[paginatedRows.length - 1]?.inquiryId || '';
    const etag = `W/"wreg-${effectiveTotal}-${page}-${limit}-${firstRegId}-${lastRegId}"`;

    eventRegsCommCache.set(cacheKey, {
      data: responsePayload,
      etag,
      expiry: now + EVENT_REGS_COMM_TTL_MS
    });

    if (eventRegsCommCache.size > 80) {
      const oldest = eventRegsCommCache.keys().next().value;
      eventRegsCommCache.delete(oldest);
    }

    res.set('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
    res.set('ETag', etag);

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }

    res.json(responsePayload);
  } catch (err) {
    console.error('[Registrations Communication Endpoint Error]:', err);
    res.status(500).json({ error: 'Error fetching registration communication table.', details: err.message });
  }
};
