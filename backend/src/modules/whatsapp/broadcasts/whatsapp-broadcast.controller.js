import fs from 'fs';
import path from 'path';
import { env } from '../../../config/env.js';
import { Event } from '../../../models/Event.js';
import { Registration } from '../../../models/Registration.js';
import { resolveModelsForEvent, getOct25Database, LEAD_INQUIRY_ID_REGEX } from '../../../db/megaEventDb.js';
import { WhatsappMessage, WHATSAPP_MESSAGE_STATUSES } from '../../../models/WhatsappMessage.js';
import { WhatsappConversation } from '../../../models/WhatsappConversation.js';
import { sendUtilityTemplate, normalizePhoneNumber, maskPhoneNumber } from '../../../integrations/whatsapp/whatsapp.service.js';
import { TEMPLATE_REGISTRY } from '../../../integrations/whatsapp/templateRegistry.js';
import { formatToDDMMYYYY } from '../../../utils/dateFormat.js';
import { invalidateEventRegsCommCache } from '../lifecycle/communication-dashboard.controller.js';

/**
 * Preview audience counts before launching manual broadcast
 */
export const previewBroadcastAudience = async (req, res) => {
  const { eventId, audience } = req.body;
  if (!eventId) return res.status(400).json({ error: 'eventId is required.' });

  try {
    const isMega = Boolean(
      eventId === 'prog-25oct-mega-seminar-2026' ||
      eventId === 'couple-seminar-25-october-2026' ||
      eventId === '2026-10-25' ||
      eventId === '25-10-2026' ||
      (typeof eventId === 'string' && eventId.includes('25oct'))
    );
    const TargetReg = resolveModelsForEvent(eventId).Registration;

    const match = { isDeleted: false };
    if (!isMega) {
      match.programId = eventId;
    } else {
      match.$or = [
        { programId: { $in: [eventId, 'prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026'] } },
        { programDate: { $in: ['2026-10-25', '25-10-2026'] } }
      ];
    }
    if (audience === 'ALL_CONFIRMED') match.status = 'approved';
    if (audience === 'PAYMENT_PENDING') {
      match.status = { $in: ['pending', 'inquiry'] };
      match.inquiryId = { $not: LEAD_INQUIRY_ID_REGEX }; // Step-1 leads (no category chosen) are never messaged
    }
    if (audience === 'ATTENDED') {
      match.status = 'approved';
      match.$or = [{ attendance: 'PRESENT' }, { attendance: 'present' }, { attendance: true }];
    }

    const totalRegistrations = await TargetReg.countDocuments(match);
    const eligibleCount = await TargetReg.countDocuments({ ...match, whatsappOptIn: true, phoneNumber: { $exists: true, $ne: '' } });
    const optedOutCount = await TargetReg.countDocuments({ ...match, whatsappOptIn: false });
    const missingPhoneCount = await TargetReg.countDocuments({ ...match, $or: [{ phoneNumber: '' }, { phoneNumber: null }] });

    res.json({
      success: true,
      audience: audience || 'ALL_CONFIRMED',
      totalRegistrations,
      eligibleCount,
      optedOutCount,
      missingPhoneCount,
      finalRecipientCount: eligibleCount
    });
  } catch (err) {
    res.status(500).json({ error: 'Error calculating broadcast preview.', details: err.message });
  }
};

/**
 * Queue manual broadcast communication batch
 */
export const createEventBroadcast = async (req, res) => {
  const { eventId, audience, templateKey, customMessage } = req.body;
  if (!eventId || !templateKey) {
    return res.status(400).json({ error: 'eventId and templateKey are required.' });
  }

  try {
    const isMega = Boolean(
      eventId === 'prog-25oct-mega-seminar-2026' ||
      eventId === 'couple-seminar-25-october-2026' ||
      eventId === '2026-10-25' ||
      eventId === '25-10-2026' ||
      (typeof eventId === 'string' && eventId.includes('25oct'))
    );
    const TargetReg = resolveModelsForEvent(eventId).Registration;

    const match = { isDeleted: false, whatsappOptIn: true, phoneNumber: { $exists: true, $ne: '' } };
    if (!isMega) {
      match.programId = eventId;
    } else {
      match.$or = [
        { programId: { $in: [eventId, 'prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026'] } },
        { programDate: { $in: ['2026-10-25', '25-10-2026'] } }
      ];
    }
    if (audience === 'ALL_CONFIRMED') match.status = 'approved';
    if (audience === 'PAYMENT_PENDING') {
      match.status = { $in: ['pending', 'inquiry'] };
      match.inquiryId = { $not: LEAD_INQUIRY_ID_REGEX }; // Step-1 leads (no category chosen) are never messaged
    }
    if (audience === 'ATTENDED') {
      match.status = 'approved';
      match.$or = [{ attendance: 'PRESENT' }, { attendance: 'present' }, { attendance: true }];
    }

    const recipients = await TargetReg.find(match).lean();
    let event = await Event.findOne({ $or: [{ id: eventId }, { slug: eventId }] }).lean();
    if (!event && isMega) {
      try {
        event = await getOct25Database().Event.findOne({ $or: [{ id: eventId }, { slug: eventId }] }).lean();
      } catch {
        event = null;
      }
    }

    let queuedCount = 0;
    const now = new Date();

    for (const reg of recipients) {
      const customerName = `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim() || 'Respected Couple';
      const cleanPhone = reg.phoneNumber ? reg.phoneNumber.replace(/\D/g, '') : '';
      if (!cleanPhone) continue;

      const idempotencyKey = `BROADCAST:${eventId}:${templateKey}:${reg.inquiryId}:${Date.now()}`;

      await WhatsappMessage.create({
        messageId: `WA-BCAST-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        eventId,
        registrationId: reg._id,
        inquiryId: reg.inquiryId,
        recipientPhone: cleanPhone,
        recipientMasked: cleanPhone.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2'),
        templateName: templateKey,
        templateLanguage: 'en_US',
        templateCategory: 'UTILITY',
        messageType: 'custom',
        trigger: 'manual_broadcast',
        executionSource: 'NORMAL',
        providerMode: 'META',
        idempotencyKey,
        status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
        scheduledFor: now,
        templateParameters: {
          customerName,
          eventName: event?.name || reg.programName || 'Ek Duje Ke Liye Seminar',
          eventDate: formatToDDMMYYYY(event?.date || reg.programDate) || '',
          eventTime: event?.time || reg.programTime || '8:30 PM',
          venue: event?.venue || 'Sardar Smruti Bhavan, Surat',
          feeAmount: `₹${reg.payment?.amount || event?.price || 1500}`,
          registrationId: reg.inquiryId,
          inquiryId: reg.inquiryId,
          customMessage: customMessage || ''
        }
      });

      queuedCount++;
    }

    invalidateEventRegsCommCache();

    res.json({
      success: true,
      message: `Broadcast queued successfully for ${queuedCount} recipients.`,
      queuedCount
    });
  } catch (err) {
    res.status(500).json({ error: 'Error queueing broadcast.', details: err.message });
  }
};

/**
 * Preview Specific-Number Bulk Audience with 24h Meta Customer Service Window Detection
 */
export const previewSpecificBroadcast = async (req, res) => {
  const { eventId, rawNumbers, messageMode = 'TEMPLATE' } = req.body || {};
  if (!eventId || !rawNumbers) {
    return res.status(400).json({ error: 'eventId and rawNumbers are required.' });
  }

  try {
    const rawList = String(rawNumbers)
      .split(/[\n,;\t]+/)
      .map((s) => s.trim().replace(/\D/g, ''))
      .filter((s) => s.length >= 10);

    const uniqueNumbers = [...new Set(rawList.map((num) => normalizePhoneNumber(num)))];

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
    const eventIds = [eventId, event?.id, event?.slug, event?.date].filter(Boolean);
    if (isMega) {
      ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026'].forEach(id => {
        if (!eventIds.includes(id)) eventIds.push(id);
      });
    }

    const TargetReg = resolveModelsForEvent(eventId).Registration;
    const matchedRegistrations = await TargetReg.find({
      $or: [
        { programId: { $in: eventIds } },
        ...(isMega ? [{ programDate: { $in: ['2026-10-25', '25-10-2026'] } }] : (event?.date ? [{ programDate: event.date }] : []))
      ],
      isDeleted: false
    }).lean();

    const phoneToRegMap = new Map();
    for (const reg of matchedRegistrations) {
      if (reg.phoneNumber) {
        const norm = normalizePhoneNumber(reg.phoneNumber);
        phoneToRegMap.set(norm, reg);
      }
    }

    // Check 24-hour service window per recipient
    const now = new Date();
    const recipients = [];
    let windowOpenCount = 0;
    let windowClosedCount = 0;
    let optedOutCount = 0;
    let matchedCount = 0;

    for (const phone of uniqueNumbers) {
      const reg = phoneToRegMap.get(phone);
      if (!reg) continue;
      matchedCount++;

      if (reg.whatsappOptIn === false) {
        optedOutCount++;
        continue;
      }

      // Check conversation window
      const conv = await WhatsappConversation.findOne({ customerPhone: phone }).lean();
      const isWindowOpen = Boolean(
        conv && (conv.isCustomerServiceWindowOpen || (conv.customerServiceWindowExpiresAt && new Date(conv.customerServiceWindowExpiresAt) > now))
      );

      if (isWindowOpen) windowOpenCount++;
      else windowClosedCount++;

      recipients.push({
        phone,
        maskedPhone: maskPhoneNumber(phone),
        inquiryId: reg.inquiryId,
        customerName: `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim(),
        paymentStatus: reg.status === 'approved' || reg.payment?.status === 'captured' ? 'PAID' : 'PENDING',
        isWindowOpen,
        windowExpiresAt: conv?.customerServiceWindowExpiresAt || null
      });
    }

    const eligibleCount = messageMode === 'FREE_TEXT' ? windowOpenCount : recipients.length;

    res.json({
      success: true,
      inputCount: uniqueNumbers.length,
      matchedCount,
      unmatchedCount: uniqueNumbers.length - matchedCount,
      windowOpenCount,
      windowClosedCount,
      optedOutCount,
      eligibleCount,
      messageMode,
      recipients
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to calculate broadcast preview.', details: err.message });
  }
};

/**
 * Dispatch Specific Bulk Messages with Strict 24h Window Protections
 */
export const sendSpecificBroadcast = async (req, res) => {
  const { eventId, rawNumbers, messageMode = 'TEMPLATE', templateKey, customMessage } = req.body || {};
  if (!eventId || !rawNumbers) {
    return res.status(400).json({ error: 'eventId and rawNumbers are required.' });
  }
  if (messageMode === 'TEMPLATE' && !templateKey) {
    return res.status(400).json({ error: 'templateKey is required for TEMPLATE mode.' });
  }
  if (messageMode === 'FREE_TEXT' && !customMessage) {
    return res.status(400).json({ error: 'customMessage is required for FREE_TEXT mode.' });
  }

  try {
    const rawList = String(rawNumbers)
      .split(/[\n,;\t]+/)
      .map((s) => s.trim().replace(/\D/g, ''))
      .filter((s) => s.length >= 10);

    const uniqueNumbers = [...new Set(rawList.map((num) => normalizePhoneNumber(num)))];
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
    const eventIds = [eventId, event?.id, event?.slug, event?.date].filter(Boolean);
    if (isMega) {
      ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026'].forEach(id => {
        if (!eventIds.includes(id)) eventIds.push(id);
      });
    }

    const TargetReg = resolveModelsForEvent(eventId).Registration;
    const matchedRegistrations = await TargetReg.find({
      $or: [
        { programId: { $in: eventIds } },
        ...(isMega ? [{ programDate: { $in: ['2026-10-25', '25-10-2026'] } }] : (event?.date ? [{ programDate: event.date }] : []))
      ],
      isDeleted: false
    }).lean();

    const phoneToRegMap = new Map();
    for (const reg of matchedRegistrations) {
      if (reg.phoneNumber) {
        phoneToRegMap.set(normalizePhoneNumber(reg.phoneNumber), reg);
      }
    }

    const now = new Date();
    let queuedCount = 0;
    let skippedClosedWindowCount = 0;
    let skippedOptOutCount = 0;

    for (const phone of uniqueNumbers) {
      const reg = phoneToRegMap.get(phone);
      if (!reg) continue;

      if (reg.whatsappOptIn === false) {
        skippedOptOutCount++;
        continue;
      }

      const conv = await WhatsappConversation.findOne({ customerPhone: phone }).lean();
      const isWindowOpen = Boolean(
        conv && (conv.isCustomerServiceWindowOpen || (conv.customerServiceWindowExpiresAt && new Date(conv.customerServiceWindowExpiresAt) > now))
      );

      // In FREE_TEXT mode, strictly exclude closed-window recipients
      if (messageMode === 'FREE_TEXT') {
        if (!isWindowOpen) {
          skippedClosedWindowCount++;
          continue;
        }

        const idempotencyKey = `BCAST_FREE:${eventId}:${reg._id}:${Date.now()}`;
        await WhatsappMessage.create({
          messageId: `WA-BCAST-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          eventId: event.id || event.slug,
          registrationId: reg._id,
          inquiryId: reg.inquiryId,
          recipientPhone: phone,
          recipientMasked: maskPhoneNumber(phone),
          templateName: 'free_text',
          templateLanguage: 'en_US',
          templateCategory: 'UTILITY',
          messageType: 'custom',
          trigger: 'manual_broadcast_freetext',
          executionSource: 'NORMAL',
          providerMode: env.WHATSAPP_MODE === 'test' ? 'MOCK' : 'META',
          idempotencyKey,
          content: customMessage,
          status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
          scheduledFor: now
        });
        queuedCount++;
      } else {
        // TEMPLATE mode
        const idempotencyKey = `BCAST_TPL:${eventId}:${templateKey}:${reg._id}:${Date.now()}`;
        const customerName = `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || 'Valued Couple';

        await WhatsappMessage.create({
          messageId: `WA-BCAST-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          eventId: event.id || event.slug,
          registrationId: reg._id,
          inquiryId: reg.inquiryId,
          recipientPhone: phone,
          recipientMasked: maskPhoneNumber(phone),
          templateName: templateKey,
          templateLanguage: 'en_US',
          templateCategory: 'UTILITY',
          messageType: 'custom',
          trigger: 'manual_broadcast_template',
          executionSource: 'NORMAL',
          providerMode: env.WHATSAPP_MODE === 'test' ? 'MOCK' : 'META',
          idempotencyKey,
          status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
          scheduledFor: now,
          templateParameters: {
            customerName,
            eventName: event?.name || 'Ek Duje Ke Liye Seminar',
            eventDate: formatToDDMMYYYY(event?.date) || '',
            eventTime: event?.time || '8:30 PM',
            venue: event?.venue || 'Sardar Smruti Bhavan, Surat',
            registrationId: reg.inquiryId,
            inquiryId: reg.inquiryId,
            galleryToken: reg.inquiryId,
            feedbackToken: reg.customerToken || reg.inquiryId
          }
        });
        queuedCount++;
      }
    }

    res.json({
      success: true,
      message: `Bulk message queued for ${queuedCount} recipients.`,
      queuedCount,
      skippedClosedWindowCount,
      skippedOptOutCount
    });
  } catch (err) {
    res.status(500).json({ error: 'Error sending specific bulk broadcast.', details: err.message });
  }
};

/**
 * Get high-level WhatsApp broadcast campaign metrics & recent campaigns
 */
export const getBroadcastOverview = async (req, res) => {
  try {
    const broadcastFilter = {
      $or: [
        { trigger: { $in: ['marketing_broadcast', 'bhavnagar_marketing_broadcast', 'surat_25oct_marketing_broadcast', 'surat_25oct_pro_broadcast', 'jamnagar_hall_pass_broadcast', 'jamnagar_hall_pass_broadcast_retry', 'broadcast_13sep_advisory', 'vadodara_gallery_broadcast'] } },
        { templateCategory: 'MARKETING' },
        { templateName: { $in: ['edkl_jamnagar_hall_pass_v1', 'edkl_13sep_special_evening_v1', 'edkl_13sep_special_evening_mkt_v1', 'edkl_vadodara_photos_utility_v1', 'edkl_bhavnagar_19sep_invite_v1', 'edkl_surat_25oct_couple_exp_v1', 'edkl_surat_25oct_pro_video_v1'] } },
        { idempotencyKey: { $regex: '^(MKT_BROADCAST|JAMNAGAR|BROADCAST_13SEP|VADODARA_GALLERY|BHAVNAGAR|SURAT|broadcast-surat)' } }
      ]
    };

    const [totalMessages, statusAgg, recentMessages] = await Promise.all([
      WhatsappMessage.countDocuments(broadcastFilter),
      WhatsappMessage.aggregate([
        { $match: broadcastFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]),
      WhatsappMessage.find(broadcastFilter)
        .sort({ createdAt: -1 })
        .limit(10)
        .lean()
    ]);

    const statusCounts = {
      SENT: 0,
      DELIVERED: 0,
      READ: 0,
      FAILED: 0,
      SENDING: 0
    };

    statusAgg.forEach((item) => {
      if (statusCounts[item._id] !== undefined) {
        statusCounts[item._id] = item.count;
      }
    });

    const effectiveDelivered = statusCounts.DELIVERED + statusCounts.READ;
    const deliveredRate = totalMessages > 0
      ? Math.min(100, Math.round(((effectiveDelivered + statusCounts.SENT) / totalMessages) * 100))
      : 0;
    const readRate = totalMessages > 0
      ? Math.round((statusCounts.READ / totalMessages) * 100)
      : 0;

    const campaignsAgg = await WhatsappMessage.aggregate([
      { $match: broadcastFilter },
      {
        $group: {
          _id: '$templateName',
          totalRecipients: { $sum: 1 },
          sentCount: {
            $sum: { $cond: [{ $in: ['$status', ['SENT', 'DELIVERED', 'READ']] }, 1, 0] }
          },
          deliveredCount: {
            $sum: { $cond: [{ $in: ['$status', ['SENT', 'DELIVERED', 'READ']] }, 1, 0] }
          },
          readCount: {
            $sum: { $cond: [{ $eq: ['$status', 'READ'] }, 1, 0] }
          },
          failedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] }
          },
          sendingCount: {
            $sum: { $cond: [{ $eq: ['$status', 'SENDING'] }, 1, 0] }
          },
          firstSentAt: { $min: { $ifNull: ['$sentAt', '$createdAt'] } },
          lastSentAt: { $max: { $ifNull: ['$sentAt', '$createdAt'] } }
        }
      },
      { $sort: { lastSentAt: -1 } }
    ]);

    const campaigns = campaignsAgg.map((c) => {
      const templateDef = TEMPLATE_REGISTRY[c._id];
      const isLiveNow = c.sendingCount > 0;
      let audience = 'Past Event Attendees (Paid Registrations)';
      if (c._id === 'edkl_september_special_invite_v1') {
        audience = 'Rich & Royal Salon (Clean Contacts)';
      } else if (c._id === 'edkl_jamnagar_hall_pass_v1') {
        audience = 'Jamnagar Registrations (CSV 10-9-2026)';
      } else if (c._id === 'edkl_13sep_special_evening_v1' || c._id === 'edkl_13sep_special_evening_mkt_v1') {
        audience = '13 September Attendees (CSV 13-9-2026)';
      } else if (c._id === 'edkl_vadodara_photos_utility_v1') {
        audience = 'Vadodara Photo Gallery (CSV 13-9-2026)';
      } else if (c._id === 'edkl_bhavnagar_19sep_invite_v1') {
        audience = 'Past Event Attendees (Paid Registrations)';
      } else if (c._id === 'edkl_surat_25oct_couple_exp_v1') {
        audience = 'Surat 25-Oct Couples (EKDK_ALL_NUMBER.pdf)';
      } else if (c._id === 'edkl_surat_25oct_pro_video_v1') {
        audience = 'Surat All Past Events Approved Couples (3,839)';
      }
      return {
        id: `camp_${c._id || 'general'}`,
        templateName: c._id || 'edkl_all_couples_invite_v1',
        title: templateDef?.purpose || 'General Couple Seminar Invitation & Gift Broadcast',
        category: templateDef?.category || 'MARKETING',
        audience,
        totalRecipients: c.totalRecipients,
        sentCount: c.sentCount,
        deliveredCount: c.deliveredCount,
        readCount: c.readCount,
        failedCount: c.failedCount,
        sendingCount: c.sendingCount,
        status: isLiveNow ? 'SENDING' : 'COMPLETED',
        startedAt: c.firstSentAt,
        lastSentAt: c.lastSentAt
      };
    });

    res.json({
      summary: {
        totalCampaigns: campaigns.length,
        totalBroadcastMessages: totalMessages,
        sent: statusCounts.SENT + statusCounts.DELIVERED + statusCounts.READ,
        delivered: statusCounts.DELIVERED + statusCounts.READ + statusCounts.SENT,
        read: statusCounts.READ,
        failed: statusCounts.FAILED,
        sending: statusCounts.SENDING,
        deliveredRate,
        readRate
      },
      campaigns,
      recentActivity: recentMessages.map((m) => ({
        id: m._id,
        recipientPhone: m.recipientPhone,
        recipientMasked: m.recipientMasked,
        customerName: m.templateParameters?.customerName || 'Respected Couple',
        status: m.status,
        providerMessageId: m.providerMessageId,
        sentAt: m.sentAt || m.createdAt
      }))
    });
  } catch (err) {
    console.error('Error fetching broadcast overview:', err);
    res.status(500).json({ error: 'Failed to fetch broadcast overview metrics.' });
  }
};

/**
 * Get paginated, searchable logs of broadcast messages
 */
export const getBroadcastLogs = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 25,
      status = 'ALL',
      search = '',
      campaign = ''
    } = req.query;

    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));

    const filter = {
      $or: [
        { trigger: { $in: ['marketing_broadcast', 'bhavnagar_marketing_broadcast', 'surat_25oct_marketing_broadcast', 'surat_25oct_pro_broadcast', 'jamnagar_hall_pass_broadcast', 'jamnagar_hall_pass_broadcast_retry', 'broadcast_13sep_advisory', 'vadodara_gallery_broadcast'] } },
        { templateCategory: 'MARKETING' },
        { templateName: { $in: ['edkl_jamnagar_hall_pass_v1', 'edkl_13sep_special_evening_v1', 'edkl_13sep_special_evening_mkt_v1', 'edkl_vadodara_photos_utility_v1', 'edkl_bhavnagar_19sep_invite_v1', 'edkl_surat_25oct_couple_exp_v1', 'edkl_surat_25oct_pro_video_v1'] } },
        { idempotencyKey: { $regex: '^(MKT_BROADCAST|JAMNAGAR|BROADCAST_13SEP|VADODARA_GALLERY|BHAVNAGAR|SURAT|broadcast-surat)' } }
      ]
    };

    if (status && status !== 'ALL') {
      filter.status = status;
    }

    if (campaign) {
      filter.templateName = campaign;
    }

    if (search && search.trim()) {
      const s = search.trim();
      const cleanPhone = s.replace(/\D/g, '');
      const searchOr = [
        { recipientPhone: { $regex: s, $options: 'i' } },
        { recipientMasked: { $regex: s, $options: 'i' } },
        { 'templateParameters.customerName': { $regex: s, $options: 'i' } },
        { providerMessageId: { $regex: s, $options: 'i' } },
        { inquiryId: { $regex: s, $options: 'i' } }
      ];
      if (cleanPhone) {
        searchOr.push({ recipientPhone: { $regex: cleanPhone } });
      }
      filter.$and = [{ $or: searchOr }];
    }

    const [total, logs] = await Promise.all([
      WhatsappMessage.countDocuments(filter),
      WhatsappMessage.find(filter)
        .sort({ sentAt: -1, createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean()
    ]);

    res.json({
      logs: logs.map((m) => ({
        id: m._id,
        messageId: m.messageId,
        providerMessageId: m.providerMessageId || '-',
        recipientPhone: m.recipientPhone,
        recipientMasked: m.recipientMasked || m.recipientPhone,
        customerName: m.templateParameters?.customerName || 'Respected Couple',
        inquiryId: m.inquiryId || '-',
        templateName: m.templateName || 'edkl_all_couples_invite_v1',
        content: m.content,
        status: m.status,
        sentAt: m.sentAt || m.createdAt,
        updatedAt: m.updatedAt
      })),
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit) || 1
      }
    });
  } catch (err) {
    console.error('Error fetching broadcast logs:', err);
    res.status(500).json({ error: 'Failed to fetch broadcast logs.' });
  }
};

/**
 * Launch or test a new marketing broadcast campaign from Super Admin
 */
export const launchBroadcastCampaign = async (req, res) => {
  try {
    const {
      templateKey = 'edkl_all_couples_invite_v1',
      audienceCohort = 'TBD_AND_PAST_PENDING',
      testOnly = false,
      testRecipientPhone = ''
    } = req.body;

    const templateDef = TEMPLATE_REGISTRY[templateKey];
    if (!templateDef) {
      return res.status(400).json({ error: `Template '${templateKey}' is not registered.` });
    }

    // Handle single test dispatch to admin number
    if (testOnly) {
      const targetPhone = testRecipientPhone || '918320594829';
      const cleanPhone = String(targetPhone).replace(/\D/g, '').slice(-10);
      if (!cleanPhone || cleanPhone.length !== 10) {
        return res.status(400).json({ error: 'Please provide a valid 10-digit test phone number.' });
      }

      const testResult = await sendUtilityTemplate({
        recipientPhone: `91${cleanPhone}`,
        templateKey,
        languageCode: templateDef.language || 'en_US',
        variables: {
          customerName: 'Jayneshbhai (Test)',
          eventDate: '7 અને 11 સપ્ટેમ્બર, 2026'
        },
        trigger: 'marketing_test',
        category: templateDef.category || 'UTILITY'
      });

      return res.json({
        success: testResult.success,
        mode: 'TEST_DISPATCH',
        recipientPhone: `91${cleanPhone}`,
        providerMessageId: testResult.providerMessageId,
        message: testResult.success ? 'Test message sent successfully to your WhatsApp!' : testResult.error
      });
    }

    let uniqueRecipients = [];

    if (audienceCohort === 'RICH_ROYAL_SALON') {
      const cleanContactsPath = path.resolve(process.cwd(), 'data/rich_royal_clean_contacts.json');
      if (fs.existsSync(cleanContactsPath)) {
        const raw = JSON.parse(fs.readFileSync(cleanContactsPath, 'utf8'));
        uniqueRecipients = raw.map((c) => ({
          phoneNumber: c.phone,
          husbandName: c.name || 'Friend',
          wifeName: '',
          inquiryId: `RR-${c.phone}`
        }));
      } else {
        return res.status(400).json({ error: 'Rich & Royal clean contacts database not found.' });
      }
    } else if (audienceCohort === 'TBD_AND_PAST_PENDING') {
      // Safety guard: Find target cohort strictly excluding upcoming active events
      const upcomingIds = ['prog-2026-09-07', 'prog-2026-09-11', 'prog-2026-09-19'];
      const upcomingDates = ['2026-09-07', '2026-09-11', '2026-09-19'];

      const targetFilter = {
        programId: { $nin: upcomingIds },
        programDate: { $nin: upcomingDates },
        inquiryId: { $not: /^(EK06|EK07|EK08)/ },
        status: { $in: ['pending', 'inquiry'] },
        $nor: [{ inquiryId: LEAD_INQUIRY_ID_REGEX }], // Step-1 leads (no category chosen) are never messaged
        isDeleted: { $ne: true }
      };

      const targetSubmissions = await Registration.find(targetFilter).lean();

      // Deduplicate by 10-digit phone
      const phoneMap = new Map();
      targetSubmissions.forEach((sub) => {
        const clean = String(sub.phoneNumber || '').replace(/\D/g, '').slice(-10);
        if (clean && clean.length === 10 && !phoneMap.has(clean)) {
          phoneMap.set(clean, sub);
        }
      });

      uniqueRecipients = Array.from(phoneMap.values());
    } else {
      return res.status(400).json({ error: 'Invalid audience cohort specified.' });
    }

    // Trigger async background processing without blocking request
    setImmediate(async () => {
      env.APP_ENV = 'production';
      env.WHATSAPP_MODE = 'production';

      for (let i = 0; i < uniqueRecipients.length; i++) {
        const record = uniqueRecipients[i];
        const cleanPhone = String(record.phoneNumber || '').replace(/\D/g, '').slice(-10);
        const coupleName = `${record.husbandName || ''} & ${record.wifeName || ''}`.trim() || 'Respected Couple';

        try {
          await sendUtilityTemplate({
            recipientPhone: `91${cleanPhone}`,
            templateKey,
            languageCode: templateDef.language || 'en_US',
            variables: {
              customerName: coupleName,
              eventDate: '7 અને 11 સપ્ટેમ્બર, 2026'
            },
            idempotencyKey: `RR_BROADCAST_SEPT2026:${cleanPhone}`,
            trigger: 'marketing_broadcast',
            category: templateDef.category || 'UTILITY'
          });
        } catch (e) {
          console.error(`Broadcast error for ${cleanPhone}:`, e.message);
        }
        await new Promise((r) => setTimeout(r, 100));
      }
    });

    res.json({
      success: true,
      message: `Broadcast campaign started in background for ${uniqueRecipients.length} unique recipients.`,
      recipientCount: uniqueRecipients.length
    });

  } catch (err) {
    console.error('Error launching broadcast campaign:', err);
    res.status(500).json({ error: 'Failed to launch broadcast campaign.' });
  }
};
