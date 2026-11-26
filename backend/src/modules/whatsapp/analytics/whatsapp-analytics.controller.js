/**
 * WhatsApp Deep Analytics & WABA Health Telemetry Controller
 */
import { env, getMetaGraphApiUrl } from '../../../config/env.js';
import { WhatsappMessage } from '../../../models/WhatsappMessage.js';
import { WhatsappConversation } from '../../../models/WhatsappConversation.js';
import { Registration } from '../../../models/Registration.js';
import { getOct25Database } from '../../../db/megaEventDb.js';
import { TEMPLATE_REGISTRY } from '../../../integrations/whatsapp/templateRegistry.js';
import { formatMetaErrorMessage } from '../../../integrations/whatsapp/whatsapp.service.js';

let wabaHealthCache = { data: null, expiresAt: 0 };

/**
 * Fetch live Meta WABA Phone Quality Rating, Tier & Webhook Heartbeat
 */
export const getWabaHealth = async (req, res) => {
  try {
    const now = Date.now();
    const force = req.query.force === 'true';

    let phoneTelemetry = null;
    if (!force && wabaHealthCache.data && now < wabaHealthCache.expiresAt) {
      phoneTelemetry = wabaHealthCache.data;
    } else if (env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_MODE !== 'mock') {
      try {
        const fields = 'verified_name,display_phone_number,quality_rating,messaging_limit_tier,status,name_status,platform_type';
        const graphRes = await fetch(getMetaGraphApiUrl(`${env.WHATSAPP_PHONE_NUMBER_ID}?fields=${fields}`), {
          headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
        });
        const data = await graphRes.json();
        if (graphRes.ok && !data.error) {
          phoneTelemetry = {
            verifiedName: data.verified_name || 'Ek Duje Ke Liye',
            displayPhoneNumber: data.display_phone_number || '',
            qualityRating: data.quality_rating || 'UNKNOWN',
            messagingLimitTier: data.messaging_limit_tier || 'UNKNOWN',
            status: data.status || 'CONNECTED',
            nameStatus: data.name_status || 'APPROVED',
            platformType: data.platform_type || 'CLOUD_API',
            source: 'META_GRAPH_API'
          };
          wabaHealthCache = { data: phoneTelemetry, expiresAt: now + 5 * 60 * 1000 };
        }
      } catch (err) {
        console.warn('[WABA Health] Graph API fetch warning:', err.message);
      }
    }

    if (!phoneTelemetry) {
      phoneTelemetry = {
        verifiedName: 'Ek Duje Ke Liye',
        displayPhoneNumber: env.WHATSAPP_MODE === 'mock' ? 'MOCK TEST MODE' : '',
        qualityRating: env.WHATSAPP_MODE === 'mock' ? 'GREEN' : 'UNKNOWN',
        messagingLimitTier: env.WHATSAPP_MODE === 'mock' ? 'TIER_1K' : 'UNKNOWN',
        status: env.WHATSAPP_MODE === 'mock' ? 'MOCK' : 'CONFIGURED',
        nameStatus: 'APPROVED',
        platformType: 'CLOUD_API',
        source: env.WHATSAPP_MODE === 'mock' ? 'MOCK' : 'FALLBACK'
      };
    }

    const [latestInbound, latestStatus] = await Promise.all([
      WhatsappMessage.findOne({ direction: 'INBOUND' }).sort({ createdAt: -1 }).select('receivedAt createdAt').lean(),
      WhatsappMessage.findOne({ direction: 'OUTBOUND', status: { $in: ['DELIVERED', 'READ'] } })
        .sort({ updatedAt: -1 })
        .select('deliveredAt readAt updatedAt')
        .lean()
    ]);

    res.json({
      success: true,
      apiVersion: env.META_GRAPH_API_VERSION,
      mode: env.WHATSAPP_MODE,
      phone: phoneTelemetry,
      webhookHeartbeat: {
        lastInboundAt: latestInbound?.receivedAt || latestInbound?.createdAt || null,
        lastDeliveryStatusAt: latestStatus?.readAt || latestStatus?.deliveredAt || latestStatus?.updatedAt || null
      }
    });
  } catch (err) {
    console.error('[getWabaHealth Error]:', err);
    res.status(500).json({ error: 'Failed to inspect Meta WABA health.' });
  }
};

function getErrorRemediation(code) {
  const c = String(code || '').trim();
  if (c === '131026') return 'Number is inactive/not on WhatsApp; skip future retries or call attendee.';
  if (c === '131047') return '24h customer window closed; use an approved Meta template instead.';
  if (c === '131049') return 'Meta per-user marketing frequency cap reached; wait 24-48h before retrying.';
  if (c === '131048') return 'Meta spam rate throttle hit; pause batch sends and check template quality.';
  if (c === '131050') return 'User blocked or opted out on WhatsApp; honor STOP / opt-out.';
  if (c === '130429') return 'API throughput limit hit; worker will auto-backoff and retry.';
  return 'Inspect provider payload details or test connectivity in Templates Sandbox.';
}

/**
 * Deep WhatsApp Analytics (Support SLA, Template Reply Conversion, IST Peak Hours, Daily Funnel, Failure Pareto)
 */
export const getDeepWhatsappAnalytics = async (req, res) => {
  try {
    const days = Math.min(90, Math.max(1, parseInt(req.query.days, 10) || 30));
    const eventId = (req.query.eventId || 'all').trim();
    const now = new Date();
    const sinceDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const twoHoursLater = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    const msgMatch = { createdAt: { $gte: sinceDate } };
    const convMatch = {};
    if (eventId && eventId !== 'all') {
      msgMatch.eventId = eventId;
      convMatch.eventId = eventId;
    }

    const [
      directionSummaryAgg,
      dailySeriesAgg,
      hourlyIstAgg,
      templateAgg,
      errorParetoAgg,
      mediaBreakdownAgg,
      staffLeaderboardAgg,
      convFacetAgg,
      slaSampleMsgs,
      primaryOptOutCount
    ] = await Promise.all([
      WhatsappMessage.aggregate([
        { $match: msgMatch },
        {
          $group: {
            _id: { direction: '$direction', status: '$status' },
            count: { $sum: 1 }
          }
        }
      ]),
      WhatsappMessage.aggregate([
        { $match: msgMatch },
        {
          $group: {
            _id: {
              day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }
            },
            outbound: { $sum: { $cond: [{ $eq: ['$direction', 'OUTBOUND'] }, 1, 0] } },
            sentOrBetter: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$direction', 'OUTBOUND'] }, { $in: ['$status', ['SENT', 'DELIVERED', 'READ']] }] },
                  1,
                  0
                ]
              }
            },
            delivered: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$direction', 'OUTBOUND'] }, { $in: ['$status', ['DELIVERED', 'READ']] }] },
                  1,
                  0
                ]
              }
            },
            read: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$direction', 'OUTBOUND'] }, { $eq: ['$status', 'READ'] }] }, 1, 0]
              }
            },
            failed: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$direction', 'OUTBOUND'] }, { $eq: ['$status', 'FAILED'] }] }, 1, 0]
              }
            },
            inbound: { $sum: { $cond: [{ $eq: ['$direction', 'INBOUND'] }, 1, 0] } }
          }
        },
        { $sort: { '_id.day': 1 } }
      ]),
      WhatsappMessage.aggregate([
        { $match: msgMatch },
        {
          $group: {
            _id: {
              hour: { $hour: { date: '$createdAt', timezone: 'Asia/Kolkata' } }
            },
            inbound: { $sum: { $cond: [{ $eq: ['$direction', 'INBOUND'] }, 1, 0] } },
            outboundRead: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$direction', 'OUTBOUND'] }, { $eq: ['$status', 'READ'] }] }, 1, 0]
              }
            }
          }
        },
        { $sort: { '_id.hour': 1 } }
      ]),
      WhatsappMessage.aggregate([
        { $match: { ...msgMatch, direction: 'OUTBOUND', templateName: { $ne: null } } },
        {
          $group: {
            _id: '$templateName',
            total: { $sum: 1 },
            sent: { $sum: { $cond: [{ $in: ['$status', ['SENT', 'DELIVERED', 'READ']] }, 1, 0] } },
            delivered: { $sum: { $cond: [{ $in: ['$status', ['DELIVERED', 'READ']] }, 1, 0] } },
            read: { $sum: { $cond: [{ $eq: ['$status', 'READ'] }, 1, 0] } },
            failed: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
            queued: { $sum: { $cond: [{ $in: ['$status', ['QUEUED', 'SENDING']] }, 1, 0] } },
            convIds: { $addToSet: '$conversationId' },
            lastUsedAt: { $max: '$createdAt' }
          }
        },
        { $sort: { total: -1 } }
      ]),
      WhatsappMessage.aggregate([
        { $match: { ...msgMatch, direction: 'OUTBOUND', status: 'FAILED' } },
        {
          $group: {
            _id: { $ifNull: ['$providerErrorCode', { $ifNull: ['$lastErrorCode', 'UNKNOWN'] }] },
            count: { $sum: 1 },
            sampleMessage: { $first: { $ifNull: ['$lastErrorMessage', '$providerErrorMessage'] } },
            latestAt: { $max: '$failedAt' }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 12 }
      ]),
      WhatsappMessage.aggregate([
        { $match: { ...msgMatch, isInternalNote: { $ne: true } } },
        {
          $group: {
            _id: {
              contentType: { $ifNull: ['$contentType', 'template'] },
              direction: '$direction'
            },
            count: { $sum: 1 }
          }
        }
      ]),
      WhatsappMessage.aggregate([
        {
          $match: {
            ...msgMatch,
            direction: 'OUTBOUND',
            executionSource: { $in: ['ADMIN_REPLY', 'MANUAL_ADMIN'] },
            sentByAdminName: { $ne: null }
          }
        },
        {
          $group: {
            _id: '$sentByAdminName',
            repliesSent: { $sum: 1 },
            freeformCount: { $sum: { $cond: [{ $eq: ['$executionSource', 'ADMIN_REPLY'] }, 1, 0] } },
            templateCount: { $sum: { $cond: [{ $eq: ['$executionSource', 'MANUAL_ADMIN'] }, 1, 0] } },
            lastActiveAt: { $max: '$createdAt' }
          }
        },
        { $sort: { repliesSent: -1 } },
        { $limit: 10 }
      ]),
      WhatsappConversation.aggregate([
        { $match: convMatch },
        {
          $facet: {
            total: [{ $count: 'n' }],
            open: [{ $match: { status: 'OPEN' } }, { $count: 'n' }],
            closed: [{ $match: { status: 'CLOSED' } }, { $count: 'n' }],
            unread: [{ $match: { unreadCount: { $gt: 0 } } }, { $count: 'n' }],
            activeWindows: [{ $match: { customerServiceWindowExpiresAt: { $gt: now } } }, { $count: 'n' }],
            expiringSoon: [{ $match: { customerServiceWindowExpiresAt: { $gt: now, $lte: twoHoursLater } } }, { $count: 'n' }],
            repliedInPeriod: [{ $match: { lastInboundAt: { $gte: sinceDate } } }, { $count: 'n' }]
          }
        }
      ]),
      // Bounded sample of recent conversations with inbound/admin replies for SLA median response calc
      WhatsappMessage.find({
        ...msgMatch,
        conversationId: { $ne: null },
        $or: [{ direction: 'INBOUND' }, { executionSource: 'ADMIN_REPLY' }]
      })
        .select('conversationId direction executionSource createdAt')
        .sort({ conversationId: 1, createdAt: 1 })
        .limit(8000)
        .lean(),
      Registration.countDocuments({
        ...(eventId && eventId !== 'all' ? { programId: eventId } : {}),
        whatsappOptOutAt: { $ne: null }
      })
    ]);

    let octOptOutCount = 0;
    try {
      octOptOutCount = await getOct25Database().Registration.countDocuments({
        ...(eventId && eventId !== 'all' ? { programId: eventId } : {}),
        whatsappOptOutAt: { $ne: null }
      });
    } catch (_) {}

    // Totals
    const summary = {
      days,
      outboundTotal: 0,
      sent: 0,
      delivered: 0,
      read: 0,
      failed: 0,
      queued: 0,
      inboundTotal: 0,
      deliveryRate: 0,
      readRate: 0,
      failureRate: 0,
      optOutCount: primaryOptOutCount + octOptOutCount
    };

    for (const row of directionSummaryAgg) {
      const dir = row._id?.direction;
      const st = row._id?.status;
      if (dir === 'INBOUND') {
        summary.inboundTotal += row.count;
      } else {
        summary.outboundTotal += row.count;
        if (['SENT', 'DELIVERED', 'READ'].includes(st)) summary.sent += row.count;
        if (['DELIVERED', 'READ'].includes(st)) summary.delivered += row.count;
        if (st === 'READ') summary.read += row.count;
        if (st === 'FAILED') summary.failed += row.count;
        if (['QUEUED', 'SENDING'].includes(st)) summary.queued += row.count;
      }
    }
    summary.deliveryRate = summary.sent > 0 ? Math.round((summary.delivered / summary.sent) * 100) : 0;
    summary.readRate = summary.delivered > 0 ? Math.round((summary.read / summary.delivered) * 100) : 0;
    const finalizedOut = summary.sent + summary.failed;
    summary.failureRate = finalizedOut > 0 ? Math.round((summary.failed / finalizedOut) * 100) : 0;

    // Median & Average First-Response SLA (in minutes)
    const responseTimesSec = [];
    let activeConvKey = null;
    let pendingInboundAt = null;
    for (const m of slaSampleMsgs) {
      const cid = String(m.conversationId);
      if (cid !== activeConvKey) {
        activeConvKey = cid;
        pendingInboundAt = null;
      }
      if (m.direction === 'INBOUND') {
        if (!pendingInboundAt) pendingInboundAt = new Date(m.createdAt).getTime();
      } else if (m.executionSource === 'ADMIN_REPLY' && pendingInboundAt) {
        const diffSec = Math.max(0, Math.round((new Date(m.createdAt).getTime() - pendingInboundAt) / 1000));
        // Ignore > 48h outliers caused by old historical sync gaps
        if (diffSec <= 48 * 3600) {
          responseTimesSec.push(diffSec);
        }
        pendingInboundAt = null;
      }
    }
    responseTimesSec.sort((a, b) => a - b);
    const medianResponseSeconds = responseTimesSec.length > 0
      ? responseTimesSec[Math.floor(responseTimesSec.length / 2)]
      : null;
    const avgResponseSeconds = responseTimesSec.length > 0
      ? Math.round(responseTimesSec.reduce((a, b) => a + b, 0) / responseTimesSec.length)
      : null;

    // Compute which conversations had inbound activity in period for template reply-conversion estimate
    const convIdsWithInbound = new Set(
      slaSampleMsgs.filter((m) => m.direction === 'INBOUND').map((m) => String(m.conversationId))
    );

    const templatePerformance = templateAgg.map((t) => {
      const validConvIds = (t.convIds || []).filter(Boolean).map(String);
      const repliedCount = validConvIds.filter((cid) => convIdsWithInbound.has(cid)).length;
      const metaDef = TEMPLATE_REGISTRY[t._id];
      return {
        templateName: t._id,
        category: metaDef?.category || 'UTILITY',
        isActiveInRegistry: Boolean(metaDef),
        total: t.total,
        sent: t.sent,
        delivered: t.delivered,
        read: t.read,
        failed: t.failed,
        queued: t.queued,
        deliveryRate: t.sent > 0 ? Math.round((t.delivered / t.sent) * 100) : 0,
        readRate: t.delivered > 0 ? Math.round((t.read / t.delivered) * 100) : 0,
        replyConversionRate: validConvIds.length > 0 ? Math.round((repliedCount / validConvIds.length) * 100) : 0,
        repliedConversations: repliedCount,
        lastUsedAt: t.lastUsedAt
      };
    });

    const convFacet = convFacetAgg[0] || {};
    const inboxSnapshot = {
      totalConversations: convFacet.total?.[0]?.n || 0,
      openTickets: convFacet.open?.[0]?.n || 0,
      resolvedTickets: convFacet.closed?.[0]?.n || 0,
      unreadConversations: convFacet.unread?.[0]?.n || 0,
      active24hWindows: convFacet.activeWindows?.[0]?.n || 0,
      expiringSoonWindows: convFacet.expiringSoon?.[0]?.n || 0,
      activeCustomerRepliesInPeriod: convFacet.repliedInPeriod?.[0]?.n || 0
    };

    const hourlyHeatmap = Array.from({ length: 24 }, (_, hour) => {
      const found = hourlyIstAgg.find((h) => h._id?.hour === hour);
      return {
        hourIst: hour,
        label: `${hour === 0 ? 12 : hour > 12 ? hour - 12 : hour}${hour < 12 ? 'AM' : 'PM'}`,
        inbound: found?.inbound || 0,
        outboundRead: found?.outboundRead || 0
      };
    });

    const mediaMap = new Map();
    for (const row of mediaBreakdownAgg) {
      const type = row._id?.contentType || 'other';
      const entry = mediaMap.get(type) || { contentType: type, inbound: 0, outbound: 0, total: 0 };
      if (row._id?.direction === 'INBOUND') entry.inbound += row.count;
      else entry.outbound += row.count;
      entry.total += row.count;
      mediaMap.set(type, entry);
    }

    res.json({
      success: true,
      filters: { days, eventId },
      summary,
      inboxSnapshot,
      sla: {
        measuredSamples: responseTimesSec.length,
        medianResponseSeconds,
        avgResponseSeconds
      },
      dailySeries: dailySeriesAgg.map((d) => ({
        date: d._id?.day,
        outbound: d.outbound,
        sentOrBetter: d.sentOrBetter,
        delivered: d.delivered,
        read: d.read,
        failed: d.failed,
        inbound: d.inbound
      })),
      hourlyHeatmap,
      templatePerformance,
      failureDiagnostics: errorParetoAgg.map((e) => ({
        code: e._id || 'UNKNOWN',
        count: e.count,
        description: formatMetaErrorMessage(e._id, e.sampleMessage),
        remediation: getErrorRemediation(e._id),
        latestAt: e.latestAt
      })),
      mediaBreakdown: Array.from(mediaMap.values()).sort((a, b) => b.total - a.total),
      staffLeaderboard: staffLeaderboardAgg.map((s) => ({
        adminName: s._id,
        repliesSent: s.repliesSent,
        freeformCount: s.freeformCount,
        templateCount: s.templateCount,
        lastActiveAt: s.lastActiveAt
      }))
    });
  } catch (err) {
    console.error('[getDeepWhatsappAnalytics Error]:', err);
    res.status(500).json({ error: 'Failed to aggregate deep WhatsApp analytics.' });
  }
};
