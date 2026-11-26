import mongoose from 'mongoose';
import sharp from 'sharp';
import { env } from '../../../config/env.js';
import { Registration } from '../../../models/Registration.js';
import { WhatsappMessage } from '../../../models/WhatsappMessage.js';
import { WhatsappConversation } from '../../../models/WhatsappConversation.js';
import { Pass } from '../../../models/Pass.js';
import { Event } from '../../../models/Event.js';
import { getOct25Database } from '../../../db/megaEventDb.js';
import { TEMPLATE_REGISTRY } from '../../../integrations/whatsapp/templateRegistry.js';
import {
  sendUtilityTemplate,
  sendFreeTextMessage,
  sendMediaMessage,
  sendLocationMessage,
  sendReactionMessage,
  fetchWhatsAppMediaStream,
  hashPhoneNumber,
  normalizePhoneNumber,
  maskPhoneNumber
} from '../../../integrations/whatsapp/whatsapp.service.js';
import { ensureFeedbackToken } from '../../feedback/feedback.controller.js';
import {
  invalidateConversationStatsCache,
  getCachedStats,
  setCachedStats,
  getHasRanInitialStatusRepair,
  setHasRanInitialStatusRepair,
  repairConversationStatuses
} from './whatsapp-conversation.service.js';
import { formatToDDMMYYYY } from '../../../utils/dateFormat.js';

export { repairConversationStatuses, invalidateConversationStatsCache };

function buildPhoneVariants(phone) {
  const cleanPhone = phone ? normalizePhoneNumber(phone) : '';
  if (!cleanPhone) return { cleanPhone: '', clean10: '', phoneVariants: [] };
  const clean10 = cleanPhone.replace(/^91/, '');
  return {
    cleanPhone,
    clean10,
    phoneVariants: [cleanPhone, clean10, `91${clean10}`, `+91${clean10}`, `+${cleanPhone}`].filter(Boolean)
  };
}

async function findRegistrationDualDb({ registrationId = null, inquiryId = null, phone = null } = {}) {
  const queryOr = [];
  if (registrationId && mongoose.isValidObjectId(registrationId)) queryOr.push({ _id: registrationId });
  if (inquiryId) {
    if (mongoose.isValidObjectId(inquiryId)) queryOr.push({ _id: inquiryId });
    queryOr.push({ inquiryId: String(inquiryId).trim() });
  }
  const { clean10, phoneVariants } = buildPhoneVariants(phone);
  if (phoneVariants.length > 0) {
    queryOr.push({ phoneNumber: { $in: phoneVariants } });
    if (clean10.length >= 8) {
      queryOr.push({ phoneNumber: { $regex: `${clean10}$` } });
    }
  }
  if (queryOr.length === 0) return null;

  const filter = { $or: queryOr, isDeleted: { $ne: true } };
  let regs = await Registration.find(filter).sort({ createdAt: -1 }).lean();
  if (!regs.length) {
    try {
      regs = await getOct25Database().Registration.find(filter).sort({ createdAt: -1 }).lean();
    } catch (_) {}
  }
  return regs.find((r) => r.status === 'approved' || r.status === 'pending') || regs[0] || null;
}

async function findEventDualDb(eventId) {
  if (!eventId) return null;
  const filter = { $or: [{ id: eventId }, { slug: eventId }] };
  let event = await Event.findOne(filter).lean();
  if (!event) {
    try {
      event = await getOct25Database().Event.findOne(filter).lean();
    } catch (_) {}
  }
  return event;
}

/**
 * List WhatsApp conversations with pagination, search, and smart status filters
 */
export const getConversations = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(150, Math.max(1, parseInt(req.query.limit) || 30));
    const search = (req.query.search || '').trim();
    const filter = req.query.filter || 'all';
    const eventId = req.query.eventId || '';
    const sortMode = req.query.sort === 'unread_first' ? 'unread_first' : 'recent';

    const conditions = [];

    if (eventId && eventId !== 'all') {
      if (eventId === 'leads' || eventId === 'unassigned') {
        conditions.push({ $or: [{ eventId: null }, { eventId: { $exists: false } }] });
      } else {
        conditions.push({ eventId });
      }
    }

    const now = new Date();

    if (filter === 'unread') {
      conditions.push({ unreadCount: { $gt: 0 } });
    } else if (filter === 'inbound') {
      conditions.push({ lastInboundAt: { $ne: null } });
    } else if (filter === 'open') {
      conditions.push({ status: 'OPEN' });
    } else if (filter === 'closed') {
      conditions.push({ status: 'CLOSED' });
    } else if (filter === 'unassigned') {
      conditions.push({ assignedAdminId: null });
    } else if (filter === 'assigned_to_me') {
      const adminId = req.user?.id || req.user?.username || 'admin';
      conditions.push({ assignedAdminId: adminId });
    } else if (filter === 'window_open') {
      conditions.push({ customerServiceWindowExpiresAt: { $gt: now } });
    } else if (filter === 'window_expired') {
      conditions.push({ customerServiceWindowExpiresAt: { $lte: now } });
    } else if (filter === 'window_expiring_soon') {
      const twoHoursLater = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      conditions.push({ customerServiceWindowExpiresAt: { $gt: now, $lte: twoHoursLater } });
    }

    if (search) {
      conditions.push({
        $or: [
          { customerName: { $regex: search, $options: 'i' } },
          { phone: { $regex: search, $options: 'i' } },
          { inquiryId: { $regex: search, $options: 'i' } }
        ]
      });
    }

    const query = conditions.length > 0 ? { $and: conditions } : {};
    const skip = (page - 1) * limit;
    // Strict WhatsApp chronological recency by default (latest sent or received message first)
    const sortSpec = sortMode === 'unread_first'
      ? { unreadCount: -1, lastMessageAt: -1, _id: -1 }
      : { lastMessageAt: -1, _id: -1 };

    const [conversations, total] = await Promise.all([
      WhatsappConversation.find(query)
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'registrationId',
          select: 'inquiryId husbandName wifeName surname coupleName couplePhoto status payment attendance programId programName programDate isVip'
        })
        .lean(),
      WhatsappConversation.countDocuments(query)
    ]);

    const enriched = conversations.map((c) => {
      const nowMs = Date.now();
      const expiry = c.customerServiceWindowExpiresAt ? new Date(c.customerServiceWindowExpiresAt).getTime() : 0;
      const isWindowOpen = expiry > nowMs;
      const windowRemainingSeconds = isWindowOpen ? Math.floor((expiry - nowMs) / 1000) : 0;

      const reg = c.registrationId;
      const paymentStatus = reg ? (reg.payment?.status === 'captured' || reg.status === 'approved' ? 'PAID' : 'PENDING') : 'UNKNOWN';

      return {
        _id: c._id,
        phone: c.phone,
        phoneMasked: c.phoneMasked || maskPhoneNumber(c.phone),
        customerName: c.customerName,
        inquiryId: c.inquiryId,
        eventId: c.eventId,
        status: c.status,
        unreadCount: c.unreadCount || 0,
        lastMessageAt: c.lastMessageAt,
        lastMessagePreview: c.lastMessagePreview,
        lastMessageDirection: c.lastMessageDirection,
        lastMessageStatus: c.lastMessageStatus,
        lastInboundAt: c.lastInboundAt,
        lastOutboundAt: c.lastOutboundAt,
        customerServiceWindowExpiresAt: c.customerServiceWindowExpiresAt,
        isWindowOpen,
        windowRemainingSeconds,
        assignedAdminId: c.assignedAdminId,
        assignedAdminName: c.assignedAdminName,
        notesCount: c.notes?.length || 0,
        registration: reg ? {
          _id: reg._id,
          inquiryId: reg.inquiryId,
          coupleName: `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || reg.coupleName,
          couplePhoto: reg.couplePhoto || null,
          programId: reg.programId,
          programName: reg.programName,
          programDate: reg.programDate,
          paymentStatus,
          paymentAmount: reg.payment?.amount || 1500,
          attendance: reg.attendance || 'unmarked'
        } : null,
        couplePhoto: reg?.couplePhoto || null
      };
    });

    res.json({
      success: true,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      },
      conversations: enriched
    });
  } catch (err) {
    console.error('[getConversations Error]:', err);
    res.status(500).json({ error: 'Server error fetching conversations.', details: err.message });
  }
};

/**
 * Get aggregated statistics for the WhatsApp Inbox overview
 */
export const getConversationStats = async (req, res) => {
  try {
    const now = Date.now();
    const cachedStats = getCachedStats();
    if (cachedStats.data && now < cachedStats.expiry) {
      res.set('Cache-Control', 'private, max-age=10, stale-while-revalidate=30');
      res.set('ETag', cachedStats.etag);
      if (req.headers['if-none-match'] === cachedStats.etag) {
        return res.status(304).end();
      }
      return res.json(cachedStats.data);
    }

    if (!getHasRanInitialStatusRepair()) {
      setHasRanInitialStatusRepair(true);
      await repairConversationStatuses();
    }

    const nowDate = new Date();
    const twoHoursLater = new Date(nowDate.getTime() + 2 * 60 * 60 * 1000);

    const [facetRes] = await WhatsappConversation.aggregate([
      {
        $facet: {
          total: [{ $count: 'n' }],
          open: [{ $match: { status: 'OPEN' } }, { $count: 'n' }],
          unread: [{ $match: { unreadCount: { $gt: 0 } } }, { $count: 'n' }],
          unassigned: [{ $match: { status: 'OPEN', assignedAdminId: null } }, { $count: 'n' }],
          expiring: [
            { $match: { status: 'OPEN', customerServiceWindowExpiresAt: { $gt: nowDate, $lte: twoHoursLater } } },
            { $count: 'n' }
          ]
        }
      }
    ]);

    const totalConversations = facetRes?.total?.[0]?.n || 0;
    const openCount = facetRes?.open?.[0]?.n || 0;
    const unreadCount = facetRes?.unread?.[0]?.n || 0;
    const unassignedCount = facetRes?.unassigned?.[0]?.n || 0;
    const windowExpiringSoonCount = facetRes?.expiring?.[0]?.n || 0;

    const result = {
      success: true,
      stats: {
        totalConversations,
        openCount,
        unreadCount,
        unassignedCount,
        windowExpiringSoonCount
      }
    };

    const etag = `W/"wstats-${totalConversations}-${openCount}-${unreadCount}-${unassignedCount}-${windowExpiringSoonCount}"`;
    setCachedStats(result, etag, now + 10 * 1000);

    res.set('Cache-Control', 'private, max-age=10, stale-while-revalidate=30');
    res.set('ETag', etag);

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Error fetching conversation statistics.', details: err.message });
  }
};

/**
 * Get detailed conversation thread with unified timeline (inbound + outbound + lifecycle automation + pass + notes)
 */
export const getConversationDetails = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const conversation = await WhatsappConversation.findById(conversationId)
      .populate('registrationId')
      .lean();

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    // If registrationId did not populate from primary DB (e.g. Oct 25 isolated DB), resolve across DBs
    if ((!conversation.registrationId || typeof conversation.registrationId === 'string' || !conversation.registrationId.inquiryId) && (conversation.inquiryId || conversation.registrationId || conversation.phone)) {
      const octReg = await findRegistrationDualDb({
        registrationId: conversation.registrationId,
        inquiryId: conversation.inquiryId,
        phone: conversation.phone
      });
      if (octReg) {
        conversation.registrationId = octReg;
      }
    }

    const { clean10, phoneVariants } = buildPhoneVariants(conversation.phone);
    void clean10;

    const beforeParam = req.query.before ? new Date(String(req.query.before)) : null;
    const sinceParam = req.query.since ? new Date(String(req.query.since)) : null;
    const hasValidBefore = Boolean(beforeParam && !Number.isNaN(beforeParam.getTime()));
    const hasValidSince = Boolean(sinceParam && !Number.isNaN(sinceParam.getTime()) && !hasValidBefore);

    const msgLimit = Math.min(250, Math.max(20, parseInt(req.query.limit, 10) || (hasValidBefore ? 50 : 60)));
    const baseMsgFilter = {
      $or: [
        { conversationId: conversation._id },
        { recipientPhone: { $in: phoneVariants } },
        { senderPhone: { $in: phoneVariants } },
        ...(conversation.registrationId ? [{ registrationId: conversation.registrationId._id || conversation.registrationId }] : []),
        ...(conversation.inquiryId ? [{ inquiryId: conversation.inquiryId }] : [])
      ]
    };

    const MESSAGE_SELECT =
      'messageId conversationId direction status content contentType mediaId mediaUrl mediaMimeType mediaCaption mediaFilename mediaSize locationData contactsData reactions replyToMessageId templateName templateParameters messageType trigger executionSource sentByAdminName isInternalNote providerMessageId providerErrorCode providerErrorMessage lastErrorCode lastErrorMessage receivedAt sentAt deliveredAt readAt failedAt createdAt updatedAt';

    const mapMessageItem = (m) => ({
      _id: m._id,
      messageId: m.messageId,
      direction: m.direction || (m.executionSource === 'INBOUND_WEBHOOK' ? 'INBOUND' : 'OUTBOUND'),
      status: m.status,
      content: m.content || (m.templateName ? `Template: ${m.templateName}` : ''),
      contentType: m.contentType || (m.templateName ? 'template' : 'text'),
      mediaId: m.mediaId,
      mediaUrl: m.mediaUrl || (m.mediaId ? `/api/whatsapp/media/${m.mediaId}` : null),
      mediaMimeType: m.mediaMimeType,
      mediaCaption: m.mediaCaption,
      mediaFilename: m.mediaFilename || null,
      mediaSize: m.mediaSize || null,
      locationData: m.locationData || null,
      contactsData: m.contactsData || null,
      reactions: Array.isArray(m.reactions) ? m.reactions : [],
      replyToMessageId: m.replyToMessageId || null,
      templateName: m.templateName,
      templateParameters: m.templateParameters,
      messageType: m.messageType,
      trigger: m.trigger,
      executionSource: m.executionSource,
      sentByAdminName: m.sentByAdminName,
      isInternalNote: m.isInternalNote || false,
      providerMessageId: m.providerMessageId,
      providerErrorCode: m.providerErrorCode || m.lastErrorCode,
      providerErrorMessage: m.providerErrorMessage || m.lastErrorMessage,
      receivedAt: m.receivedAt || m.createdAt,
      sentAt: m.sentAt,
      deliveredAt: m.deliveredAt,
      readAt: m.readAt,
      failedAt: m.failedAt,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt
    });

    const syncCursor = new Date().toISOString();

    if (hasValidBefore) {
      const olderDesc = await WhatsappMessage.find({
        $and: [baseMsgFilter, { createdAt: { $lt: beforeParam } }]
      })
        .select(MESSAGE_SELECT)
        .sort({ createdAt: -1 })
        .limit(msgLimit + 1)
        .lean();
      const hasMoreMessages = olderDesc.length > msgLimit;
      const olderMessages = (hasMoreMessages ? olderDesc.slice(0, msgLimit) : olderDesc).reverse();
      return res.json({
        success: true,
        delta: false,
        hasMoreMessages,
        messages: olderMessages.map(mapMessageItem)
      });
    }

    if (hasValidSince) {
      const [deltaMsgs, lastTemplateMessage] = await Promise.all([
        WhatsappMessage.find({
          $and: [
            baseMsgFilter,
            {
              $or: [
                { createdAt: { $gt: sinceParam } },
                { updatedAt: { $gt: sinceParam } }
              ]
            }
          ]
        })
          .select(MESSAGE_SELECT)
          .sort({ createdAt: 1 })
          .limit(100)
          .lean(),
        WhatsappMessage.findOne({
          conversationId: conversation._id,
          direction: 'OUTBOUND',
          contentType: 'template'
        })
          .sort({ createdAt: -1 })
          .select('templateName status sentAt deliveredAt readAt failedAt lastErrorMessage createdAt')
          .lean()
      ]);

      const unlinkedDeltaIds = deltaMsgs.filter((m) => !m.conversationId).map((m) => m._id);
      if (unlinkedDeltaIds.length > 0) {
        await WhatsappMessage.updateMany({ _id: { $in: unlinkedDeltaIds } }, { $set: { conversationId: conversation._id } }).catch(() => {});
      }

      if (conversation.unreadCount > 0) {
        await WhatsappConversation.updateOne({ _id: conversation._id }, { $set: { unreadCount: 0 } }).catch(() => {});
        await WhatsappMessage.updateMany(
          {
            $or: [{ conversationId: conversation._id }, { senderPhone: { $in: phoneVariants } }],
            direction: 'INBOUND',
            readByAdminAt: null
          },
          { $set: { readByAdminAt: new Date() } }
        ).catch(() => {});
        conversation.unreadCount = 0;
        invalidateConversationStatsCache();
      }

      const sinceMs = sinceParam.getTime();
      const deltaNotes = (conversation.notes || [])
        .filter((n) => n.createdAt && new Date(n.createdAt).getTime() > sinceMs)
        .map((n) => ({
          _id: `note_${n._id || n.createdAt}`,
          messageId: `NOTE-${n._id || ''}`,
          direction: 'OUTBOUND',
          status: 'NOTE',
          content: n.text,
          contentType: 'note',
          isInternalNote: true,
          sentByAdminId: n.adminId,
          sentByAdminName: n.adminName || 'Admin',
          createdAt: n.createdAt || conversation.updatedAt || conversation.createdAt
        }));

      const nowMs = Date.now();
      const expiry = conversation.customerServiceWindowExpiresAt ? new Date(conversation.customerServiceWindowExpiresAt).getTime() : 0;
      const isWindowOpen = expiry > nowMs;
      const windowRemainingSeconds = isWindowOpen ? Math.floor((expiry - nowMs) / 1000) : 0;

      return res.json({
        success: true,
        delta: true,
        syncCursor,
        conversation: {
          _id: conversation._id,
          status: conversation.status,
          unreadCount: conversation.unreadCount,
          customerServiceWindowExpiresAt: conversation.customerServiceWindowExpiresAt,
          isWindowOpen,
          windowRemainingSeconds,
          lastInboundAt: conversation.lastInboundAt,
          lastOutboundAt: conversation.lastOutboundAt,
          lastTemplateMessage: lastTemplateMessage || null
        },
        messages: [...deltaMsgs.map(mapMessageItem), ...deltaNotes].sort(
          (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
        )
      });
    }

    // Fetch newest msgLimit messages excluding heavy rawProviderResponse blobs, then sort ascending
    const recentDesc = await WhatsappMessage.find(baseMsgFilter)
      .select(MESSAGE_SELECT)
      .sort({ createdAt: -1 })
      .limit(msgLimit + 1)
      .lean();
    const hasMoreMessages = recentDesc.length > msgLimit;
    const messages = (hasMoreMessages ? recentDesc.slice(0, msgLimit) : recentDesc).reverse();

    // Auto-link any unlinked message
    const unlinkedIds = messages.filter((m) => !m.conversationId).map((m) => m._id);
    if (unlinkedIds.length > 0) {
      await WhatsappMessage.updateMany(
        { _id: { $in: unlinkedIds } },
        { $set: { conversationId: conversation._id } }
      ).catch(() => {});
    }

    // Automatically clear unread counter and mark inbound messages as read when viewed by staff
    if (conversation.unreadCount > 0) {
      await WhatsappConversation.updateOne(
        { _id: conversation._id },
        { $set: { unreadCount: 0 } }
      ).catch(() => {});
      await WhatsappMessage.updateMany(
        {
          $or: [
            { conversationId: conversation._id },
            { senderPhone: { $in: phoneVariants } }
          ],
          direction: 'INBOUND',
          readByAdminAt: null
        },
        { $set: { readByAdminAt: new Date() } }
      ).catch(() => {});
      conversation.unreadCount = 0;
      invalidateConversationStatsCache();
    }

    // Look up Digital Pass + most recent template attempt for 24h window diagnostics
    let pass = null;
    if (conversation.inquiryId || conversation.registrationId) {
      const inq = conversation.inquiryId || conversation.registrationId?.inquiryId;
      if (inq || conversation.registrationId) {
        pass = await Pass.findOne({
          $or: [
            ...(inq ? [{ inquiryId: inq }] : []),
            ...(conversation.registrationId ? [{ registrationId: conversation.registrationId?._id || conversation.registrationId }] : [])
          ]
        }).select('passId status version tier gate downloadedAt scannedAt isRevoked').lean();
      }
    }
    const lastTemplateMessage = await WhatsappMessage.findOne({
      conversationId: conversation._id,
      direction: 'OUTBOUND',
      contentType: 'template'
    })
      .sort({ createdAt: -1 })
      .select('templateName status sentAt deliveredAt readAt failedAt lastErrorMessage createdAt')
      .lean();

    const nowMs = Date.now();
    const expiry = conversation.customerServiceWindowExpiresAt ? new Date(conversation.customerServiceWindowExpiresAt).getTime() : 0;
    const isWindowOpen = expiry > nowMs;
    const windowRemainingSeconds = isWindowOpen ? Math.floor((expiry - nowMs) / 1000) : 0;

    const reg = typeof conversation.registrationId === 'object' ? conversation.registrationId : null;
    const paymentStatus = reg ? (reg.payment?.status === 'captured' || reg.status === 'approved' ? 'PAID' : 'PENDING') : 'UNKNOWN';

    const mappedMessages = messages.map(mapMessageItem);

    const mappedNotes = (conversation.notes || []).map((n) => ({
      _id: `note_${n._id || n.createdAt}`,
      messageId: `NOTE-${n._id || ''}`,
      direction: 'OUTBOUND',
      status: 'NOTE',
      content: n.text,
      contentType: 'note',
      isInternalNote: true,
      sentByAdminId: n.adminId,
      sentByAdminName: n.adminName || 'Admin',
      createdAt: n.createdAt || conversation.updatedAt || conversation.createdAt
    }));

    const timeline = [...mappedMessages, ...mappedNotes].sort(
      (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
    );

    res.json({
      success: true,
      delta: false,
      syncCursor,
      conversation: {
        ...conversation,
        isWindowOpen,
        windowRemainingSeconds,
        paymentStatus,
        pass,
        lastTemplateMessage: lastTemplateMessage || null
      },
      messages: timeline,
      notes: conversation.notes || [],
      hasMoreMessages
    });
  } catch (err) {
    console.error('[getConversationDetails Error]:', err);
    res.status(500).json({ error: 'Error fetching conversation details.', details: err.message });
  }
};

/**
 * Send human free-text reply within open 24-hour customer service window
 */
export const replyConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { text, replyToMessageId } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Message text is required.' });
    }

    const conversation = await WhatsappConversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    // Strict 24-Hour Customer Service Window Guard
    const nowMs = Date.now();
    const expiry = conversation.customerServiceWindowExpiresAt ? new Date(conversation.customerServiceWindowExpiresAt).getTime() : 0;
    if (expiry <= nowMs) {
      return res.status(403).json({
        error: 'CUSTOMER_SERVICE_WINDOW_EXPIRED',
        message: 'The 24-hour customer service window has expired. You must use an approved Meta template to contact this customer.'
      });
    }

    const adminId = req.user?.id || req.user?.username || 'admin';
    const adminName = req.user?.name || req.user?.username || 'Admin Support';

    const sendRes = await sendFreeTextMessage({
      recipientPhone: conversation.phone,
      text: text.trim(),
      conversationId: conversation._id,
      registrationId: conversation.registrationId,
      eventId: conversation.eventId,
      inquiryId: conversation.inquiryId,
      adminId,
      adminName,
      replyToMessageId,
      executionSource: 'ADMIN_REPLY'
    });

    invalidateConversationStatsCache();
    res.json({
      success: sendRes.success,
      status: sendRes.status,
      providerMessageId: sendRes.providerMessageId,
      error: sendRes.error,
      code: sendRes.code,
      message: sendRes.messageRecord,
      messageRecord: sendRes.messageRecord
    });
  } catch (err) {
    console.error('[replyConversation Error]:', err);
    res.status(500).json({ error: err.message || 'Error sending reply.' });
  }
};

/**
 * Send media attachment (image, document, audio, video) within 24-hour window
 */
export const replyMediaConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { caption = '', replyToMessageId = null } = req.body || {};

    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'Attachment file is required.' });
    }

    const conversation = await WhatsappConversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const nowMs = Date.now();
    const expiry = conversation.customerServiceWindowExpiresAt ? new Date(conversation.customerServiceWindowExpiresAt).getTime() : 0;
    if (expiry <= nowMs) {
      return res.status(403).json({
        error: 'CUSTOMER_SERVICE_WINDOW_EXPIRED',
        message: 'The 24-hour customer service window has expired. Media replies require an open 24h window.'
      });
    }

    let mime = (req.file.mimetype || 'application/octet-stream').split(';')[0].trim().toLowerCase();
    const lowerName = (req.file.originalname || '').toLowerCase();
    let mediaBuffer = req.file.buffer;
    let finalFilename = req.file.originalname || 'attachment';

    const looksLikeImage =
      mime.startsWith('image/') ||
      /\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i.test(lowerName);

    const looksLikeAudioNote =
      mime.startsWith('audio/') ||
      mime === 'application/ogg' ||
      /\.(ogg|opus|oga|m4a|mp3|aac|amr)$/i.test(lowerName);

    const mediaType = looksLikeImage
      ? 'image'
      : looksLikeAudioNote
      ? 'audio'
      : mime.startsWith('video/')
      ? 'video'
      : 'document';

    // Meta WhatsApp Cloud API strictly requires image/jpeg or image/png <= 5 MB
    if (mediaType === 'image') {
      const needsConversion =
        (mime !== 'image/jpeg' && mime !== 'image/png') ||
        mediaBuffer.length > 2.5 * 1024 * 1024;
      if (needsConversion) {
        try {
          mediaBuffer = await sharp(mediaBuffer)
            .rotate()
            .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 84, mozjpeg: true })
            .toBuffer();
          mime = 'image/jpeg';
          finalFilename = finalFilename.replace(/\.[^.]+$/, '') + '.jpg';
        } catch (sharpErr) {
          if (mime !== 'image/jpeg' && mime !== 'image/png') {
            return res.status(400).json({
              error: `Unsupported image format (${mime}). Please send a JPEG or PNG photo.`
            });
          }
        }
      }
      if (mediaBuffer.length > 5 * 1024 * 1024) {
        return res.status(400).json({
          error: 'Compressed image still exceeds Meta 5 MB photo limit.'
        });
      }
    } else if (mediaType === 'audio') {
      if (mime === 'audio/x-m4a' || mime === 'audio/m4a') mime = 'audio/mp4';
      if (mime === 'audio/mp3') mime = 'audio/mpeg';
      if (mime === 'audio/opus' || mime === 'application/ogg' || (mime === 'video/ogg' && /\.(ogg|opus|oga)$/i.test(lowerName))) {
        mime = 'audio/ogg';
      }
      if (mime === 'audio/webm' || mime === 'video/webm') {
        return res.status(400).json({
          error: 'WebM audio must be packaged as OGG/Opus before Meta upload. Please update or retry recording.'
        });
      }
      const supportedAudio = ['audio/aac', 'audio/mp4', 'audio/mpeg', 'audio/amr', 'audio/ogg'];
      if (!supportedAudio.includes(mime)) {
        return res.status(400).json({
          error: `Unsupported audio format (${mime}) for Meta WhatsApp. Use MP3, AAC, M4A, or OGG.`
        });
      }
      if (mediaBuffer.length > 16 * 1024 * 1024) {
        return res.status(400).json({ error: 'Audio file exceeds Meta 16 MB limit.' });
      }
    } else if (mediaType === 'video') {
      if (mime === 'video/quicktime' || mime === 'video/x-m4v') mime = 'video/mp4';
      const supportedVideo = ['video/mp4', 'video/3gpp'];
      if (!supportedVideo.includes(mime)) {
        return res.status(400).json({
          error: `Unsupported video format (${mime}) for Meta WhatsApp. Use MP4.`
        });
      }
      if (mediaBuffer.length > 16 * 1024 * 1024) {
        return res.status(400).json({ error: 'Video exceeds Meta 16 MB limit.' });
      }
    } else if (mediaBuffer.length > 25 * 1024 * 1024) {
      return res.status(400).json({ error: 'Document exceeds 25 MB upload limit.' });
    }

    const adminId = req.user?.id || req.user?.username || 'admin';
    const adminName = req.user?.name || req.user?.username || 'Admin Support';

    const sendRes = await sendMediaMessage({
      recipientPhone: conversation.phone,
      mediaType,
      buffer: mediaBuffer,
      mimeType: mime,
      filename: finalFilename,
      caption,
      conversationId: conversation._id,
      registrationId: conversation.registrationId,
      eventId: conversation.eventId,
      inquiryId: conversation.inquiryId,
      adminId,
      adminName,
      replyToMessageId,
      executionSource: 'ADMIN_REPLY'
    });

    invalidateConversationStatsCache();
    res.json({
      success: sendRes.success,
      status: sendRes.status,
      providerMessageId: sendRes.providerMessageId,
      error: sendRes.error,
      code: sendRes.code,
      message: sendRes.messageRecord,
      messageRecord: sendRes.messageRecord
    });
  } catch (err) {
    console.error('[replyMediaConversation Error]:', err);
    res.status(500).json({ error: err.message || 'Error sending media attachment.' });
  }
};

/**
 * Retry a failed manual outbound chat reply
 */
export const retryConversationMessage = async (req, res) => {
  try {
    const { conversationId, messageId } = req.params;
    const conversation = await WhatsappConversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const failedMsg = await WhatsappMessage.findOne({
      _id: messageId,
      conversationId: conversation._id,
      direction: 'OUTBOUND'
    });
    if (!failedMsg) {
      return res.status(404).json({ error: 'Message not found in this conversation.' });
    }

    const adminId = req.user?.id || req.user?.username || 'admin';
    const adminName = req.user?.name || req.user?.username || 'Admin Support';

    if (failedMsg.templateName) {
      req.body = { templateKey: failedMsg.templateName, variables: failedMsg.templateParameters || {} };
      return templateReplyConversation(req, res);
    }

    const nowMs = Date.now();
    const expiry = conversation.customerServiceWindowExpiresAt ? new Date(conversation.customerServiceWindowExpiresAt).getTime() : 0;
    if (expiry <= nowMs) {
      return res.status(403).json({
        error: 'CUSTOMER_SERVICE_WINDOW_EXPIRED',
        message: 'The 24-hour customer service window has expired. Send an approved template instead.'
      });
    }

    const sendRes = await sendFreeTextMessage({
      recipientPhone: conversation.phone,
      text: failedMsg.content || '',
      conversationId: conversation._id,
      registrationId: conversation.registrationId,
      eventId: conversation.eventId,
      inquiryId: conversation.inquiryId,
      adminId,
      adminName,
      replyToMessageId: failedMsg.replyToMessageId || null,
      executionSource: 'ADMIN_REPLY'
    });

    invalidateConversationStatsCache();
    res.json({
      success: sendRes.success,
      status: sendRes.status,
      providerMessageId: sendRes.providerMessageId,
      error: sendRes.error,
      code: sendRes.code,
      message: sendRes.messageRecord,
      messageRecord: sendRes.messageRecord
    });
  } catch (err) {
    console.error('[retryConversationMessage Error]:', err);
    res.status(500).json({ error: err.message || 'Error retrying message.' });
  }
};

/**
 * Proxy inbound/outbound WhatsApp Cloud API media securely for Support Inbox UI
 */
export const proxyWhatsappMedia = async (req, res) => {
  try {
    const { mediaId } = req.params;
    const result = await fetchWhatsAppMediaStream(mediaId);
    if (!result.success) {
      return res.status(result.status || 404).json({ error: result.error || 'Unable to load WhatsApp media.' });
    }

    const buf = result.buffer;
    const totalLength = buf.length;
    const contentType = result.mimeType || 'application/octet-stream';

    res.set('Content-Type', contentType);
    res.set('Accept-Ranges', 'bytes');
    res.set('Cache-Control', 'private, max-age=86400');

    const rangeHeader = req.headers.range;
    if (rangeHeader && typeof rangeHeader === 'string' && rangeHeader.startsWith('bytes=')) {
      const [startStr, endStr] = rangeHeader.replace(/^bytes=/, '').split('-');
      const start = startStr ? Math.max(0, parseInt(startStr, 10)) : 0;
      const end = endStr ? Math.min(totalLength - 1, parseInt(endStr, 10)) : totalLength - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalLength) {
        res.set('Content-Range', `bytes */${totalLength}`);
        return res.status(416).end();
      }
      const chunk = buf.subarray(start, end + 1);
      res.status(206);
      res.set('Content-Range', `bytes ${start}-${end}/${totalLength}`);
      res.set('Content-Length', String(chunk.length));
      return res.send(chunk);
    }

    res.set('Content-Length', String(totalLength));
    return res.send(buf);
  } catch (err) {
    console.error('[proxyWhatsappMedia Error]:', err);
    res.status(500).json({ error: 'Error streaming WhatsApp media.' });
  }
};

/**
 * Bulk clear unread counters / optionally close stale historical conversations
 */
export const markAllConversationsRead = async (req, res) => {
  try {
    const { olderThanHours = 0, eventId = '', closeOld = false } = req.body || {};
    const convFilter = { unreadCount: { $gt: 0 } };
    if (eventId && eventId !== 'all') {
      convFilter.eventId = eventId;
    }
    const hours = Number(olderThanHours) || 0;
    if (hours > 0) {
      convFilter.lastMessageAt = { $lte: new Date(Date.now() - hours * 60 * 60 * 1000) };
    }

    const matchingConvs = await WhatsappConversation.find(convFilter).select('_id').lean();
    const convIds = matchingConvs.map((c) => c._id);

    const updatePayload = { $set: { unreadCount: 0 } };
    if (closeOld) {
      updatePayload.$set.status = 'CLOSED';
    }

    const convRes = await WhatsappConversation.updateMany(convFilter, updatePayload);
    if (convIds.length > 0) {
      await WhatsappMessage.updateMany(
        { conversationId: { $in: convIds }, direction: 'INBOUND', readByAdminAt: null },
        { $set: { readByAdminAt: new Date() } }
      );
    } else if (hours <= 0 && !eventId) {
      // Fallback: clear any orphaned inbound unread timestamps when marking all read globally
      await WhatsappMessage.updateMany(
        { direction: 'INBOUND', readByAdminAt: null },
        { $set: { readByAdminAt: new Date() } }
      );
    }

    invalidateConversationStatsCache();
    res.json({
      success: true,
      modifiedCount: convRes.modifiedCount || 0
    });
  } catch (err) {
    console.error('[markAllConversationsRead Error]:', err);
    res.status(500).json({ error: 'Error marking conversations read.', details: err.message });
  }
};

/**
 * Send approved Meta template when 24h window is expired or for formal business updates
 */
export const templateReplyConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { templateKey, variables = {} } = req.body;

    if (!templateKey) {
      return res.status(400).json({ error: 'Template key is required.' });
    }

    const conversation = await WhatsappConversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const reg = await findRegistrationDualDb({
      registrationId: conversation.registrationId,
      inquiryId: conversation.inquiryId,
      phone: conversation.phone
    });
    const resolvedEventId = reg?.programId || conversation.eventId;
    const event = await findEventDualDb(resolvedEventId);
    const inqId = reg?.inquiryId || conversation.inquiryId || '';
    const pass = inqId
      ? await Pass.findOne({ inquiryId: inqId }).select('passId gate').lean()
      : null;

    if (reg?.programId && String(conversation.eventId || '') !== String(reg.programId)) {
      WhatsappConversation.updateOne(
        { _id: conversation._id },
        {
          $set: {
            eventId: reg.programId,
            ...(inqId ? { inquiryId: inqId } : {}),
            ...(reg._id ? { registrationId: reg._id } : {})
          }
        }
      ).catch(() => {});
    }

    const customerName = reg
      ? `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || reg.coupleName
      : conversation.customerName || 'Respected Couple';

    const feeNumeric = reg?.payment?.amount || reg?.amount || event?.price || 1500;
    const statusText = reg
      ? (reg.payment?.status === 'captured' || reg.status === 'approved' ? 'Confirmed' : 'Pending Payment')
      : 'Active Inquiry';
    const tokenVal = reg?.customerToken || inqId || '';
    const galleryToken = inqId || tokenVal;
    const fb = inqId
      ? await ensureFeedbackToken(inqId, event?.id || event?.slug || resolvedEventId, customerName).catch(() => null)
      : null;
    const feedbackToken = fb?.token || reg?.customerToken || inqId || '';
    const formattedDate = formatToDDMMYYYY(event?.date || reg?.programDate) || '';
    const venueStr = event?.venue || reg?.programVenue || 'Event Venue';
    const timeStr = event?.time || reg?.programTime || '8:30 PM';

    const mergedVars = {
      customerName,
      eventName: event?.name || reg?.programName || 'Ek Duje Ke Liye Seminar',
      eventDate: formattedDate,
      eventTime: timeStr,
      venue: venueStr,
      registrationId: inqId,
      inquiryId: inqId,
      feeAmount: `₹${feeNumeric}`,
      gateNo: pass?.gate || reg?.gateNo || 'Main Gate',
      statusText,
      galleryToken,
      feedbackToken,
      updatedDate: formattedDate,
      updatedTime: timeStr,
      updatedVenue: venueStr,
      ...variables
    };

    const tplDef = TEMPLATE_REGISTRY[templateKey];
    const resolvedLanguage = req.body.languageCode || tplDef?.language || 'en_US';
    const idempotencyKey = `TEMPLATE_REPLY:${conversation._id}:${templateKey}:${Date.now()}`;
    const adminName = req.user?.name || req.user?.username || 'Admin Support';

    const sendRes = await sendUtilityTemplate({
      recipientPhone: conversation.phone,
      templateKey,
      languageCode: resolvedLanguage,
      variables: mergedVars,
      idempotencyKey,
      registrationId: conversation.registrationId || reg?._id || null,
      eventId: resolvedEventId || conversation.eventId || reg?.programId || null,
      inquiryId: inqId || null,
      trigger: 'admin_template_reply',
      executionSource: 'MANUAL_ADMIN'
    });

    if (sendRes.messageRecord?._id) {
      await WhatsappMessage.updateOne(
        { _id: sendRes.messageRecord._id },
        { $set: { conversationId: conversation._id, sentByAdminName: adminName } }
      );
      await WhatsappConversation.updateOne(
        { _id: conversation._id },
        {
          $set: {
            lastOutboundAt: new Date(),
            lastMessageAt: new Date(),
            lastMessagePreview: sendRes.messageRecord.content || `[Template: ${templateKey}]`,
            lastMessageDirection: 'OUTBOUND',
            lastMessageStatus: sendRes.status || (sendRes.success ? 'SENT' : 'FAILED')
          }
        }
      );
    }

    invalidateConversationStatsCache();
    res.json({
      success: sendRes.success,
      status: sendRes.status,
      providerMessageId: sendRes.providerMessageId,
      error: sendRes.error,
      code: sendRes.code,
      message: sendRes.success ? 'Template sent successfully.' : (sendRes.error || 'Failed to dispatch template.'),
      messageRecord: sendRes.messageRecord
    });
  } catch (err) {
    console.error('[templateReplyConversation Error]:', err);
    res.status(500).json({ error: err.message || 'Error sending template.' });
  }
};

/**
 * Add internal operator note to conversation (never sent to customer WhatsApp)
 */
export const addConversationNote = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Note text is required.' });
    }

    const adminId = req.user?.id || req.user?.username || 'admin';
    const adminName = req.user?.name || req.user?.username || 'Admin';

    const conversation = await WhatsappConversation.findByIdAndUpdate(
      conversationId,
      {
        $push: {
          notes: {
            text: text.trim(),
            adminId,
            adminName,
            createdAt: new Date()
          }
        }
      },
      { new: true }
    );

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    invalidateConversationStatsCache();
    res.json({ success: true, notes: conversation.notes });
  } catch (err) {
    res.status(500).json({ error: 'Error adding internal note.', details: err.message });
  }
};

/**
 * Mark conversation as read internally (resets unreadCount and sets readByAdminAt)
 */
export const markConversationAsRead = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const conversation = await WhatsappConversation.findByIdAndUpdate(
      conversationId,
      { $set: { unreadCount: 0 } },
      { new: true }
    );

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    await WhatsappMessage.updateMany(
      { conversationId: conversation._id, direction: 'INBOUND', readByAdminAt: null },
      { $set: { readByAdminAt: new Date() } }
    );

    invalidateConversationStatsCache();
    res.json({ success: true, unreadCount: 0 });
  } catch (err) {
    res.status(500).json({ error: 'Error marking conversation as read.', details: err.message });
  }
};

/**
 * Assign conversation to support agent
 */
export const assignConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { adminId, adminName } = req.body;

    const conversation = await WhatsappConversation.findByIdAndUpdate(
      conversationId,
      {
        $set: {
          assignedAdminId: adminId || null,
          assignedAdminName: adminName || null
        }
      },
      { new: true }
    );

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    invalidateConversationStatsCache();
    res.json({ success: true, conversation });
  } catch (err) {
    res.status(500).json({ error: 'Error assigning conversation.', details: err.message });
  }
};

/**
 * Update conversation status (OPEN / CLOSED)
 */
export const updateConversationStatus = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { status } = req.body;

    if (!['OPEN', 'CLOSED'].includes(status)) {
      return res.status(400).json({ error: 'Status must be OPEN or CLOSED.' });
    }

    const conversation = await WhatsappConversation.findByIdAndUpdate(
      conversationId,
      { $set: { status } },
      { new: true }
    );

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    invalidateConversationStatsCache();
    res.json({ success: true, status: conversation.status });
  } catch (err) {
    res.status(500).json({ error: 'Error updating status.', details: err.message });
  }
};

/**
 * Check or create conversation for any phone number or inquiry ID,
 * backfill and link all past messages, and return the complete conversation thread.
 */
export const checkOrCreateConversationByPhone = async (req, res) => {
  try {
    const { phone, inquiryId, customerName: inputCustomerName } = req.body;
    if (!phone && !inquiryId) {
      return res.status(400).json({ error: 'Phone number or inquiryId is required.' });
    }

    let { cleanPhone, phoneVariants } = buildPhoneVariants(phone);
    let targetReg = null;

    if (inquiryId) {
      targetReg = await findRegistrationDualDb({ inquiryId });
    }

    if (!cleanPhone && targetReg?.phoneNumber) {
      ({ cleanPhone, phoneVariants } = buildPhoneVariants(targetReg.phoneNumber));
    }

    if (!cleanPhone && !targetReg) {
      return res.status(400).json({ error: 'Could not resolve phone number.' });
    }

    if (!targetReg && cleanPhone) {
      targetReg = await findRegistrationDualDb({ phone: cleanPhone });
    }

    const customerName = targetReg
      ? `${targetReg.husbandName || ''} & ${targetReg.wifeName || ''} ${targetReg.surname || ''}`.trim() || targetReg.coupleName || 'Respected Couple'
      : (inputCustomerName || maskPhoneNumber(cleanPhone) || 'WhatsApp Guest');

    // Find existing conversation
    let conversation = await WhatsappConversation.findOne({
      $or: [
        { phone: { $in: phoneVariants } },
        ...(targetReg ? [{ registrationId: targetReg._id }] : []),
        ...(targetReg?.inquiryId ? [{ inquiryId: targetReg.inquiryId }] : [])
      ]
    });

    if (!conversation) {
      conversation = await WhatsappConversation.create({
        phone: cleanPhone,
        phoneMasked: maskPhoneNumber(cleanPhone),
        phoneHash: hashPhoneNumber(cleanPhone),
        registrationId: targetReg?._id || null,
        inquiryId: targetReg?.inquiryId || inquiryId || null,
        eventId: targetReg?.programId || null,
        customerName,
        status: 'OPEN',
        unreadCount: 0,
        lastMessageAt: new Date(),
        lastMessagePreview: 'Conversation opened',
        lastMessageDirection: 'OUTBOUND',
        lastMessageStatus: 'OPEN',
        lastOutboundAt: null
      });
    } else {
      if (targetReg && !conversation.registrationId) {
        conversation.registrationId = targetReg._id;
        conversation.inquiryId = targetReg.inquiryId;
        conversation.eventId = targetReg.programId;
        conversation.customerName = customerName;
        await conversation.save();
      }
    }

    // Link all historical unlinked messages for this phone/registration
    await WhatsappMessage.updateMany(
      {
        $or: [
          { recipientPhone: { $in: phoneVariants } },
          { senderPhone: { $in: phoneVariants } },
          ...(targetReg ? [{ registrationId: targetReg._id }] : []),
          ...(targetReg?.inquiryId ? [{ inquiryId: targetReg.inquiryId }] : [])
        ],
        conversationId: null
      },
      { $set: { conversationId: conversation._id } }
    );

    // Fetch full messages
    const messages = await WhatsappMessage.find({
      $or: [
        { conversationId: conversation._id },
        { recipientPhone: { $in: phoneVariants } },
        { senderPhone: { $in: phoneVariants } }
      ]
    }).sort({ createdAt: 1 }).lean();

    // If there are messages, update lastMessage preview & timestamps
    if (messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      await WhatsappConversation.updateOne(
        { _id: conversation._id },
        {
          $set: {
            lastMessageAt: lastMsg.createdAt,
            lastMessagePreview: lastMsg.content || (lastMsg.templateName ? `Template: ${lastMsg.templateName}` : 'Message'),
            lastMessageDirection: lastMsg.direction || (lastMsg.executionSource === 'INBOUND_WEBHOOK' ? 'INBOUND' : 'OUTBOUND'),
            lastMessageStatus: lastMsg.status || 'SENT'
          }
        }
      );
    }

    invalidateConversationStatsCache();
    res.json({
      success: true,
      conversationId: conversation._id,
      conversation,
      totalMessages: messages.length
    });
  } catch (err) {
    console.error('[checkOrCreateConversationByPhone Error]:', err);
    res.status(500).json({ error: 'Failed to check or create conversation.', details: err.message });
  }
};

/**
 * One-click Sync & Repair: Scan all WhatsappMessage records and Registration records,
 * create missing WhatsappConversation entries, link orphaned messages, and update previews.
 */
export const syncHistoricalConversations = async (req, res) => {
  try {
    const allMessages = await WhatsappMessage.find()
      .select('direction executionSource senderPhone recipientPhone content templateName status createdAt conversationId readByAdminAt')
      .sort({ createdAt: 1 })
      .lean();
    const phoneMap = new Map();

    for (const msg of allMessages) {
      const phone = normalizePhoneNumber(msg.direction === 'INBOUND' ? msg.senderPhone : msg.recipientPhone);
      if (!phone || phone.length < 10) continue;
      if (!phoneMap.has(phone)) phoneMap.set(phone, []);
      phoneMap.get(phone).push(msg);
    }

    // Collect registrations across primary + Mega Event DB with tight field projection
    const primaryRegs = await Registration.find({ isDeleted: { $ne: true } })
      .select('_id inquiryId programId phoneNumber husbandName wifeName surname coupleName status')
      .lean();
    let octRegs = [];
    try {
      octRegs = await getOct25Database().Registration.find({ isDeleted: { $ne: true } })
        .select('_id inquiryId programId phoneNumber husbandName wifeName surname coupleName status')
        .lean();
    } catch (_) {}
    const allRegs = [...primaryRegs, ...octRegs];
    for (const reg of allRegs) {
      const phone = normalizePhoneNumber(reg.phoneNumber);
      if (phone && phone.length >= 10 && !phoneMap.has(phone)) {
        phoneMap.set(phone, []);
      }
    }

    let createdCount = 0;
    let updatedCount = 0;
    let linkedMessagesCount = 0;

    for (const [phone, msgs] of phoneMap.entries()) {
      const clean10 = phone.replace(/^91/, '');
      const phoneVariants = [phone, clean10, `91${clean10}`, `+91${clean10}`, `+${phone}`];

      // Find matching registration
      const reg = allRegs.find((r) => phoneVariants.includes(normalizePhoneNumber(r.phoneNumber))) || null;
      const customerName = reg
        ? `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim() || reg.coupleName || 'Respected Couple'
        : maskPhoneNumber(phone) || 'WhatsApp Guest';

      let conversation = await WhatsappConversation.findOne({
        $or: [
          { phone: { $in: phoneVariants } },
          ...(reg ? [{ registrationId: reg._id }] : [])
        ]
      });

      const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
      const unreadCount = msgs.filter((m) => m.direction === 'INBOUND' && !m.readByAdminAt).length;

      // Only create a conversation if customer replied or if registered for an upcoming event
      const hasInbound = msgs.some((m) => m.direction === 'INBOUND');
      const isTargetReg = reg && (reg.status === 'approved' || reg.status === 'pending');
      if (!conversation && !hasInbound && !isTargetReg) {
        continue;
      }

      if (!conversation) {
        conversation = await WhatsappConversation.create({
          phone,
          phoneMasked: maskPhoneNumber(phone),
          phoneHash: hashPhoneNumber(phone),
          registrationId: reg?._id || null,
          inquiryId: reg?.inquiryId || null,
          eventId: reg?.programId || null,
          customerName,
          status: hasInbound || unreadCount > 0 ? 'OPEN' : 'CLOSED',
          unreadCount,
          lastMessageAt: lastMsg ? lastMsg.createdAt : new Date(),
          lastMessagePreview: lastMsg ? (lastMsg.content || (lastMsg.templateName ? `Template: ${lastMsg.templateName}` : 'Synced chat')) : 'Synced Registration',
          lastMessageDirection: lastMsg ? (lastMsg.direction || (lastMsg.executionSource === 'INBOUND_WEBHOOK' ? 'INBOUND' : 'OUTBOUND')) : 'OUTBOUND',
          lastMessageStatus: lastMsg ? lastMsg.status : 'RECEIVED',
          lastInboundAt: msgs.filter((m) => m.direction === 'INBOUND').pop()?.createdAt || null,
          lastOutboundAt: msgs.filter((m) => m.direction === 'OUTBOUND').pop()?.createdAt || null
        });
        createdCount++;
      } else {
        const updateFields = {};
        if (reg && !conversation.registrationId) {
          updateFields.registrationId = reg._id;
          updateFields.inquiryId = reg.inquiryId;
          updateFields.eventId = reg.programId;
          updateFields.customerName = customerName;
        }
        if (lastMsg) {
          updateFields.lastMessageAt = lastMsg.createdAt;
          updateFields.lastMessagePreview = lastMsg.content || (lastMsg.templateName ? `Template: ${lastMsg.templateName}` : 'Synced chat');
          updateFields.lastMessageDirection = lastMsg.direction || (lastMsg.executionSource === 'INBOUND_WEBHOOK' ? 'INBOUND' : 'OUTBOUND');
          updateFields.lastMessageStatus = lastMsg.status;
        }
        updateFields.unreadCount = unreadCount;
        await WhatsappConversation.updateOne({ _id: conversation._id }, { $set: updateFields });
        updatedCount++;
      }

      // Link unlinked messages
      const msgIdsToLink = msgs.filter((m) => !m.conversationId || String(m.conversationId) !== String(conversation._id)).map((m) => m._id);
      if (msgIdsToLink.length > 0) {
        await WhatsappMessage.updateMany(
          { _id: { $in: msgIdsToLink } },
          { $set: { conversationId: conversation._id } }
        );
        linkedMessagesCount += msgIdsToLink.length;
      }
    }

    // Auto-repair legacy pure outbound records & refresh stats cache
    await repairConversationStatuses();
    invalidateConversationStatsCache();

    res.json({
      success: true,
      summary: {
        totalPhones: phoneMap.size,
        createdConversations: createdCount,
        updatedConversations: updatedCount,
        linkedMessages: linkedMessagesCount
      }
    });
  } catch (err) {
    console.error('[syncHistoricalConversations Error]:', err);
    res.status(500).json({ error: 'Failed to sync historical conversations.', details: err.message });
  }
};

/**
 * Inbound Webhook Test Simulator:
 * Simulate receiving an inbound WhatsApp message from any number (e.g. 8320594829)
 * to verify two-way chat, 24-hour service window, and real-time inbox without waiting for Meta.
 */
export const simulateInboundMessage = async (req, res) => {
  try {
    const { phone, text, customerName: inputName } = req.body;
    if (!phone) {
      return res.status(400).json({ error: 'Phone number is required.' });
    }
    const msgText = (text || 'Hello! I have a question about my seminar pass.').trim();
    const { cleanPhone, phoneVariants } = buildPhoneVariants(phone);

    // Find registration across primary & Mega Event DBs
    const reg = await findRegistrationDualDb({ phone: cleanPhone });

    const customerName = reg
      ? `${reg.husbandName || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim() || reg.coupleName || 'Respected Couple'
      : (inputName || maskPhoneNumber(cleanPhone) || 'WhatsApp Guest');

    const now = new Date();
    const windowExpiry = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    let conversation = await WhatsappConversation.findOne({
      $or: [
        { phone: { $in: phoneVariants } },
        ...(reg ? [{ registrationId: reg._id }] : [])
      ]
    });

    if (!conversation) {
      conversation = await WhatsappConversation.create({
        phone: cleanPhone,
        phoneMasked: maskPhoneNumber(cleanPhone),
        phoneHash: hashPhoneNumber(cleanPhone),
        registrationId: reg?._id || null,
        inquiryId: reg?.inquiryId || null,
        eventId: reg?.programId || null,
        customerName,
        status: 'OPEN',
        unreadCount: 1,
        lastMessageAt: now,
        lastMessagePreview: msgText,
        lastMessageDirection: 'INBOUND',
        lastMessageStatus: 'RECEIVED',
        lastInboundAt: now,
        customerServiceWindowExpiresAt: windowExpiry
      });
    } else {
      conversation.status = 'OPEN';
      conversation.unreadCount = (conversation.unreadCount || 0) + 1;
      conversation.lastMessageAt = now;
      conversation.lastMessagePreview = msgText;
      conversation.lastMessageDirection = 'INBOUND';
      conversation.lastMessageStatus = 'RECEIVED';
      conversation.lastInboundAt = now;
      conversation.customerServiceWindowExpiresAt = windowExpiry;
      if (reg && !conversation.registrationId) {
        conversation.registrationId = reg._id;
        conversation.inquiryId = reg.inquiryId;
        conversation.eventId = reg.programId;
        conversation.customerName = customerName;
      }
      await conversation.save();
    }

    const mockWamid = `wamid.SIMULATED_${Date.now()}`;
    const messageRecord = await WhatsappMessage.create({
      messageId: `WA-IN-${mockWamid}`,
      conversationId: conversation._id,
      direction: 'INBOUND',
      eventId: conversation.eventId,
      registrationId: conversation.registrationId,
      inquiryId: conversation.inquiryId,
      recipientPhone: normalizePhoneNumber(env.WHATSAPP_PHONE_NUMBER_ID || '1212458621961809'),
      recipientMasked: maskPhoneNumber(env.WHATSAPP_PHONE_NUMBER_ID || '1212458621961809'),
      recipientHash: hashPhoneNumber(env.WHATSAPP_PHONE_NUMBER_ID || '1212458621961809'),
      senderPhone: cleanPhone,
      senderMasked: maskPhoneNumber(cleanPhone),
      content: msgText,
      contentType: 'text',
      messageType: 'chat_message',
      executionSource: 'INBOUND_WEBHOOK',
      providerMode: 'MOCK',
      idempotencyKey: `SIMULATED:${mockWamid}`,
      status: 'RECEIVED',
      providerMessageId: mockWamid,
      receivedAt: now
    });

    invalidateConversationStatsCache();
    res.json({
      success: true,
      conversationId: conversation._id,
      message: messageRecord,
      windowExpiresAt: windowExpiry
    });
  } catch (err) {
    console.error('[simulateInboundMessage Error]:', err);
    res.status(500).json({ error: 'Failed to simulate inbound message.', details: err.message });
  }
};

/**
 * Send structured GPS Location pin inside an active 24h customer service window
 */
export const replyLocationConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { latitude, longitude, name = '', address = '', replyToMessageId = null } = req.body || {};

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    }

    const conversation = await WhatsappConversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const expiryMs = conversation.customerServiceWindowExpiresAt
      ? new Date(conversation.customerServiceWindowExpiresAt).getTime()
      : 0;
    if (expiryMs <= Date.now()) {
      return res.status(403).json({
        error: 'WHATSAPP_24H_WINDOW_CLOSED',
        message: 'The 24-hour customer service window has expired. Location replies require an open 24h window.'
      });
    }

    const adminId = req.user?.id || req.user?.username || 'admin';
    const adminName = req.user?.name || req.user?.username || 'Admin Support';

    const sendRes = await sendLocationMessage({
      recipientPhone: conversation.phone,
      latitude: lat,
      longitude: lng,
      name,
      address,
      conversationId: conversation._id,
      registrationId: conversation.registrationId,
      eventId: conversation.eventId,
      inquiryId: conversation.inquiryId,
      adminId,
      adminName,
      replyToMessageId,
      executionSource: 'ADMIN_REPLY'
    });

    if (!sendRes.success) {
      return res.status(502).json({
        error: sendRes.error || 'Failed to deliver WhatsApp location pin.',
        code: sendRes.code,
        message: sendRes.messageRecord
      });
    }

    invalidateConversationStatsCache();
    res.json({
      success: true,
      message: sendRes.messageRecord
    });
  } catch (err) {
    console.error('[replyLocationConversation Error]:', err);
    res.status(500).json({ error: 'Failed to send location.', details: err.message });
  }
};

/**
 * Send Emoji Reaction to an existing message inside an active 24h customer service window
 */
export const reactConversationMessage = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { targetMessageId, emoji = '' } = req.body || {};

    if (!targetMessageId) {
      return res.status(400).json({ error: 'targetMessageId is required.' });
    }

    const conversation = await WhatsappConversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const expiryMs = conversation.customerServiceWindowExpiresAt
      ? new Date(conversation.customerServiceWindowExpiresAt).getTime()
      : 0;
    if (expiryMs <= Date.now()) {
      return res.status(403).json({
        error: 'WHATSAPP_24H_WINDOW_CLOSED',
        message: 'The 24-hour customer service window has expired. Reactions require an open 24h window.'
      });
    }

    const msgFilter = mongoose.isValidObjectId(targetMessageId)
      ? { $or: [{ _id: targetMessageId }, { messageId: targetMessageId }, { providerMessageId: targetMessageId }] }
      : { $or: [{ messageId: targetMessageId }, { providerMessageId: targetMessageId }] };

    const targetMsg = await WhatsappMessage.findOne(msgFilter)
      .select('_id providerMessageId conversationId isInternalNote')
      .lean();

    if (!targetMsg || targetMsg.isInternalNote || !targetMsg.providerMessageId) {
      return res.status(400).json({
        error: 'Only synced WhatsApp messages with a Meta message ID can receive reactions.'
      });
    }

    const adminName = req.user?.name || req.user?.username || 'Admin Support';
    const reactRes = await sendReactionMessage({
      recipientPhone: conversation.phone,
      targetMessageId: targetMsg._id,
      targetProviderMessageId: targetMsg.providerMessageId,
      emoji,
      conversationId: conversation._id,
      adminName
    });

    if (!reactRes.success) {
      return res.status(502).json({
        error: reactRes.error || 'Failed to send WhatsApp reaction.',
        code: reactRes.code
      });
    }

    res.json({
      success: true,
      messageId: targetMsg._id,
      reactions: reactRes.reactions
    });
  } catch (err) {
    console.error('[reactConversationMessage Error]:', err);
    res.status(500).json({ error: 'Failed to react to message.', details: err.message });
  }
};
