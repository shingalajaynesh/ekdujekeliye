/**
 * Registration funnel — the single source of the Registration Desk numbers.
 *
 * Every registration falls in exactly one status bucket and exactly one source bucket, so the
 * buckets always add up to the total shown on every screen (Overview, Registrations).
 *
 * Status:  inquiry → reserved (checkout open, seat held) → unpaid (checkout abandoned)
 *          → paid / freeSeat / vip / complimentary  (all approved)  · rejected
 * Source:  admin desk → free-seat link → VIP → TEAM 100 → tracking link → promo code → public form
 *          (first match wins, so a couple is never counted twice)
 * Tier:    seats used (approved) against the capacity configured on the event.
 */
import { IN_FLIGHT_RESERVATION_TTL_MS } from '../../policies/capacity.policy.js';
import { seatCodeForZone } from './seatNumber.service.js';

export const FUNNEL_STATUSES = ['inquiry', 'reserved', 'unpaid', 'paid', 'freeSeat', 'vip', 'complimentary', 'rejected'];
const APPROVED_STATUSES = ['paid', 'freeSeat', 'vip', 'complimentary'];

export const FUNNEL_SOURCES = [
  { key: 'public', label: 'Public form' },
  { key: 'promo', label: 'Promo code' },
  { key: 'tracking', label: 'Tracking link' },
  { key: 'team100', label: 'TEAM 100' },
  { key: 'vip', label: 'VIP' },
  { key: 'freeSeat', label: 'Free-seat link' },
  { key: 'admin', label: 'Admin desk' }
];

const hasValue = (path) => ({ $gt: [{ $strLenCP: { $ifNull: [{ $toString: path }, ''] } }, 0] });

function statusExpression(now) {
  const reservedSince = new Date(now - IN_FLIGHT_RESERVATION_TTL_MS);
  return {
    $switch: {
      branches: [
        { case: { $eq: ['$status', 'rejected'] }, then: 'rejected' },
        { case: { $eq: ['$status', 'inquiry'] }, then: 'inquiry' },
        {
          case: { $eq: ['$status', 'pending'] },
          then: {
            $cond: [
              {
                $and: [
                  { $or: [hasValue('$payment.razorpayOrderId'), hasValue('$payment.orderId')] },
                  { $gte: [{ $ifNull: ['$updatedAt', '$createdAt'] }, reservedSince] }
                ]
              },
              'reserved',
              'unpaid'
            ]
          }
        },
        { case: { $and: [{ $eq: ['$status', 'approved'] }, hasValue('$freeSeatLinkId')] }, then: 'freeSeat' },
        { case: { $and: [{ $eq: ['$status', 'approved'] }, { $eq: ['$isVip', true] }] }, then: 'vip' },
        {
          case: {
            $and: [
              { $eq: ['$status', 'approved'] },
              {
                $or: [
                  { $lte: [{ $ifNull: ['$payment.amount', 0] }, 0] },
                  { $in: ['$payment.provider', ['free', 'free_complimentary', 'manual_invite']] }
                ]
              }
            ]
          },
          then: 'complimentary'
        },
        { case: { $eq: ['$status', 'approved'] }, then: 'paid' }
      ],
      default: 'unpaid'
    }
  };
}

const sourceExpression = {
  $switch: {
    branches: [
      {
        case: {
          $or: [
            { $eq: ['$whatsappConsentSource', 'admin_direct'] },
            { $regexMatch: { input: { $ifNull: ['$whatsappConsentSource', ''] }, regex: '_import$' } }
          ]
        },
        then: 'admin'
      },
      { case: hasValue('$freeSeatLinkId'), then: 'freeSeat' },
      { case: { $or: [{ $eq: ['$isVip', true] }, hasValue('$vipLinkCode')] }, then: 'vip' },
      { case: { $or: [hasValue('$team100MemberId'), hasValue('$team100ReferralCode')] }, then: 'team100' },
      { case: hasValue('$trackingLinkCode'), then: 'tracking' },
      { case: hasValue('$promoCode.code'), then: 'promo' }
    ],
    default: 'public'
  }
};

/** Aggregation returning one row per (status, source, tier) with its count, gate present, and approved missing-photo count. */
const isMissingPhotoExpr = {
  $or: [
    { $eq: ['$couplePhoto', null] },
    { $eq: ['$couplePhoto', ''] },
    { $eq: ['$couplePhoto', '/sample_couple.png'] },
    { $regexMatch: { input: { $ifNull: ['$couplePhoto', ''] }, regex: 'sample_couple', options: 'i' } }
  ]
};

export function buildFunnelPipeline(matchFilter, now = Date.now()) {
  return [
    { $match: matchFilter },
    {
      $group: {
        _id: {
          status: statusExpression(now),
          source: sourceExpression,
          zone: { $ifNull: ['$zoneId', { $ifNull: ['$zoneName', ''] }] }
        },
        count: { $sum: 1 },
        present: { $sum: { $cond: [{ $eq: ['$attendance', 'present'] }, 1, 0] } },
        missingPhoto: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'approved'] }, isMissingPhotoExpr] },
              1,
              0
            ]
          }
        }
      }
    }
  ];
}

function emptyStatusCounts() {
  return Object.fromEntries(FUNNEL_STATUSES.map((s) => [s, 0]));
}

/**
 * Turns aggregation rows (from one or more databases) into the funnel shown on screen.
 * `event` (optional) supplies tier names and capacities; without it tiers are omitted.
 */
export function shapeFunnel(rows = [], event = null) {
  const status = emptyStatusCounts();
  const sources = new Map(
    FUNNEL_SOURCES.map((s) => [s.key, { ...s, total: 0, present: 0, missingPhoto: 0, ...emptyStatusCounts() }])
  );
  const zones = Array.isArray(event?.zones) ? event.zones : [];
  const tierMap = new Map();
  const tierFor = (zoneKey) => {
    const key = String(zoneKey || '').toLowerCase();
    const zone = zones.find((z) => String(z.id || '').toLowerCase() === key) ||
      zones.find((z) => String(z.name || '').trim().toLowerCase() === key) || null;
    const id = zone?.id || (event?.hasZones ? 'unassigned' : 'general');
    if (!tierMap.has(id)) {
      tierMap.set(id, {
        zoneId: id,
        name: zone?.name || (event?.hasZones ? 'No tier' : 'General'),
        code: zone ? seatCodeForZone(zone) : '',
        price: zone ? Number(zone.price || 0) : Number(event?.price || 0),
        capacity: zone ? Number(zone.capacity || 0) : (event?.hasZones ? 0 : Number(event?.capacity || 0)),
        seatsUsed: 0,
        paid: 0,
        freeSeat: 0,
        vip: 0,
        complimentary: 0,
        reserved: 0,
        unpaid: 0,
        rejected: 0,
        present: 0,
        missingPhoto: 0,
        total: 0
      });
    }
    return tierMap.get(id);
  };
  zones.forEach((z) => tierFor(z.id));

  let total = 0;
  let presentTotal = 0;
  let missingPhotoTotal = 0;
  for (const row of rows) {
    const count = Number(row.count || 0);
    const present = Number(row.present || 0);
    const missingPhoto = Number(row.missingPhoto || 0);
    const st = FUNNEL_STATUSES.includes(row._id?.status) ? row._id.status : 'unpaid';
    const src = sources.has(row._id?.source) ? row._id.source : 'public';
    total += count;
    presentTotal += present;
    missingPhotoTotal += missingPhoto;
    status[st] += count;
    const s = sources.get(src);
    s.total += count;
    s.present += present;
    s.missingPhoto += missingPhoto;
    s[st] += count;
    if (event) {
      const tier = tierFor(row._id?.zone);
      tier.total += count;
      tier.present += present;
      tier.missingPhoto += missingPhoto;
      if (APPROVED_STATUSES.includes(st)) {
        tier.seatsUsed += count;
        tier[st] += count;
      } else if (st === 'reserved') {
        tier.reserved += count;
      } else if (st === 'unpaid') {
        tier.unpaid += count;
      } else if (st === 'rejected') {
        tier.rejected += count;
      }
    }
  }

  const approved = APPROVED_STATUSES.reduce((sum, k) => sum + status[k], 0);
  const waiting = status.inquiry + status.reserved + status.unpaid;
  return {
    total,
    approved,
    waiting,
    present: presentTotal,
    missingPhoto: missingPhotoTotal,
    status,
    sources: Array.from(sources.values())
      .map((s) => ({
        ...s,
        approved: APPROVED_STATUSES.reduce((sum, k) => sum + s[k], 0),
        waiting: s.inquiry + s.reserved + s.unpaid
      }))
      .filter((s) => s.total > 0),
    tiers: event
      ? Array.from(tierMap.values()).filter((t) =>
          t.zoneId === 'unassigned'
            ? (t.seatsUsed + t.reserved + t.unpaid > 0)
            : (t.capacity > 0 || t.seatsUsed + t.reserved + t.unpaid + t.rejected > 0)
        )
      : []
  };
}

/** Runs the funnel on each registration model (primary / dedicated DB) and merges the result. */
export async function getRegistrationFunnel({ models = [], matchFilter, event = null, now = Date.now() }) {
  const pipeline = buildFunnelPipeline(matchFilter, now);
  const results = await Promise.all(models.map((M) => M.aggregate(pipeline).catch(() => [])));
  return shapeFunnel(results.flat(), event);
}
