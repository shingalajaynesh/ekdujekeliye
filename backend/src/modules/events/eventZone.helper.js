/**
 * Shared dynamic Event Zone normalization, matching, and live capacity helpers.
 * Reused across VIP Links, VIP Requests, and Free Seat Links so all modules derive
 * tiers strictly from the configured Event document without hardcoded tier lists.
 */

// Must match UPGRADE_HOLD_GRACE_MINUTES in payment.service.js
const UPGRADE_HOLD_GRACE_MS = 10 * 60 * 1000;

export function cleanZoneDisplayName(name = '') {
  return String(name || '').replace(/\s*\([^)]*\)/g, '').trim() || String(name || '');
}

export function getEventCandidateZones(event) {
  if (!event) return [];
  const rawZones = [
    ...(Array.isArray(event.seatingZones) ? event.seatingZones : []),
    ...(Array.isArray(event.zones) ? event.zones : [])
  ];
  const seen = new Set();
  const result = [];
  for (const z of rawZones) {
    if (!z || !z.id || seen.has(z.id)) continue;
    seen.add(z.id);
    result.push({
      id: z.id,
      name: z.name || z.id,
      price: Number(z.price || 0),
      gate: z.gate ? String(z.gate).trim() : '',
      badge: z.badge ? String(z.badge).trim() : '',
      subtitle: z.subtitle ? String(z.subtitle).trim() : '',
      amenities: Array.isArray(z.amenities) ? z.amenities : [],
      capacity: Number(z.capacity || 0),
      bookedCouples: Number(z.bookedCouples || 0)
    });
  }
  return result;
}

export function findEventZone(event, zoneIdOrName) {
  if (!zoneIdOrName) return null;
  const needle = String(zoneIdOrName).trim().toLowerCase();
  const cleanNeedle = cleanZoneDisplayName(needle).toLowerCase();
  const zones = getEventCandidateZones(event);
  return (
    zones.find((z) => String(z.id).toLowerCase() === needle) ||
    zones.find((z) => String(z.name).trim().toLowerCase() === needle) ||
    zones.find((z) => cleanZoneDisplayName(z.name).toLowerCase() === cleanNeedle) ||
    null
  );
}

export function buildEventMatchIds(event, fallbackProgramId) {
  return [event?.id, event?.slug, event?.date, fallbackProgramId].filter(Boolean);
}

function buildApprovedScopeFilter(event, fallbackProgramId = '', excludeRegistrationId = null) {
  const ids = buildEventMatchIds(event, fallbackProgramId);
  const dated = event?.date && !['TBD', 'TBA'].includes(String(event.date).toUpperCase());
  return {
    status: 'approved',
    isDeleted: { $ne: true },
    ...(excludeRegistrationId ? { _id: { $ne: excludeRegistrationId } } : {}),
    $or: [
      { programId: { $in: ids } },
      ...(dated ? [{ programDate: event.date }] : [])
    ]
  };
}

export async function getEventLiveBookedCount(TargetReg, event, fallbackProgramId = '', excludeRegistrationId = null) {
  if (!TargetReg || !event) return 0;
  return TargetReg.countDocuments(buildApprovedScopeFilter(event, fallbackProgramId, excludeRegistrationId));
}

export async function getZoneLiveBookedCount(TargetReg, event, zone, fallbackProgramId = '', excludeRegistrationId = null) {
  if (!TargetReg || !zone) return 0;
  const cleanName = cleanZoneDisplayName(zone.name).toLowerCase();
  const baseFilter = buildApprovedScopeFilter(event, fallbackProgramId, excludeRegistrationId);
  // Seats held for paid couples finishing an upgrade into this tier (released by the worker if unpaid).
  const heldForUpgrade = await TargetReg.countDocuments({
    status: 'approved',
    isDeleted: { $ne: true },
    zoneId: { $ne: zone.id },
    'upgradeHold.zoneId': zone.id,
    'upgradeHold.expiresAt': { $gt: new Date(Date.now() - UPGRADE_HOLD_GRACE_MS) },
    ...(excludeRegistrationId ? { _id: { $ne: excludeRegistrationId } } : {}),
    $or: baseFilter.$or
  });
  return heldForUpgrade + await TargetReg.countDocuments({
    status: 'approved',
    isDeleted: { $ne: true },
    ...(excludeRegistrationId ? { _id: { $ne: excludeRegistrationId } } : {}),
    $and: [
      { $or: baseFilter.$or },
      {
        $or: [
          { zoneId: zone.id },
          ...(cleanName ? [{ zoneName: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }] : [])
        ]
      }
    ]
  });
}

function capacityError(message, code) {
  const err = new Error(message);
  err.status = 400;
  err.code = code;
  err.housefull = true;
  return err;
}

function resolveTotalCap(event) {
  if (Number(event?.capacity || 0) > 0) return Number(event.capacity);
  if (event?.hasZones && Array.isArray(event.zones)) {
    return event.zones.reduce((s, z) => s + Number(z.capacity || 0), 0);
  }
  return 0;
}

/**
 * Checks live capacity against configured limits and (when `inquiryId` is set & `!dryRun`)
 * atomically claims 1 counter slot via `$lt` so bookings can never exceed event or zone limits.
 */
export async function assertAndClaimEventCapacity({
  TargetEvent,
  TargetReg,
  event,
  zoneId = null,
  zoneName = '',
  inquiryId = '',
  excludeRegistrationId = null,
  dryRun = false
}) {
  if (!event?._id || !TargetEvent) return { ok: true, idempotent: false };

  const fresh = await TargetEvent.findById(event._id).lean();
  if (!fresh) throw capacityError('Event slot not found.', 'EVENT_NOT_FOUND');

  const targetZone = findEventZone(fresh, zoneId || zoneName);
  const rawZone = targetZone ? (fresh.zones || []).find((z) => z.id === targetZone.id) : null;
  if (inquiryId) {
    const alreadyInZone = rawZone && (rawZone.bookedInquiryIds || []).includes(inquiryId);
    const alreadyInEvt = !rawZone && (fresh.bookedInquiryIds || []).includes(inquiryId);
    if (alreadyInZone || alreadyInEvt) return { ok: true, idempotent: true };
  }

  const eventCap = resolveTotalCap(fresh);
  const zoneCap = Number(rawZone?.capacity || 0);
  const liveTotal = TargetReg ? await getEventLiveBookedCount(TargetReg, fresh, '', excludeRegistrationId) : Number(fresh.bookingsCount || 0);
  const effTotal = liveTotal > 0 ? liveTotal : Number(fresh.bookingsCount || 0);
  if (eventCap > 0 && effTotal >= eventCap) {
    throw capacityError(`Housefull: Event capacity (${effTotal}/${eventCap}) reached.`, 'EVENT_HOUSEFULL');
  }

  let liveZone = 0;
  if (rawZone) {
    liveZone = TargetReg ? await getZoneLiveBookedCount(TargetReg, fresh, rawZone, '', excludeRegistrationId) : Number(rawZone.bookedCouples || 0);
    const effZone = liveTotal > 0 ? liveZone : Number(rawZone.bookedCouples || 0);
    if (zoneCap > 0 && effZone >= zoneCap) {
      throw capacityError(`HOUSEFULL: "${rawZone.name}" zone capacity (${effZone}/${zoneCap}) reached.`, 'ZONE_FULL');
    }
  }

  if (dryRun || !inquiryId) return { ok: true, idempotent: false };

  // Heal stale high cached counters before atomic $lt claim when live records exist
  if (liveTotal > 0) {
    const syncSet = {};
    if (Number(fresh.bookingsCount || 0) !== liveTotal) {
      syncSet.bookingsCount = liveTotal;
      syncSet.isHousefull = false;
      if (fresh.status === 'housefull') syncSet.status = (eventCap > 0 && liveTotal / eventCap >= 0.85) ? 'few_seats' : 'upcoming';
    }
    if (rawZone && Number(rawZone.bookedCouples || 0) !== liveZone) {
      syncSet['zones.$.bookedCouples'] = liveZone;
      syncSet['zones.$.isHousefull'] = false;
      syncSet['zones.$.status'] = '';
    }
    if (Object.keys(syncSet).length > 0) {
      await TargetEvent.updateOne(rawZone ? { _id: fresh._id, 'zones.id': rawZone.id } : { _id: fresh._id }, { $set: syncSet }).catch(() => { });
    }
  }

  const useZone = Boolean(rawZone && fresh.hasZones);
  const claimed = await TargetEvent.findOneAndUpdate(
    useZone
      ? {
        _id: fresh._id,
        ...(eventCap > 0 ? { bookingsCount: { $lt: eventCap } } : {}),
        zones: { $elemMatch: { id: rawZone.id, ...(zoneCap > 0 ? { bookedCouples: { $lt: zoneCap } } : {}), bookedInquiryIds: { $ne: inquiryId } } }
      }
      : {
        _id: fresh._id,
        ...(eventCap > 0 ? { bookingsCount: { $lt: eventCap } } : {}),
        bookedInquiryIds: { $ne: inquiryId }
      },
    useZone
      ? { $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 }, $addToSet: { 'zones.$.bookedInquiryIds': inquiryId } }
      : { $inc: { bookingsCount: 1 }, $addToSet: { bookedInquiryIds: inquiryId } },
    { returnDocument: 'after' }
  ).lean();

  if (!claimed) {
    const recheck = await TargetEvent.findById(fresh._id).lean();
    const rz = rawZone && recheck ? (recheck.zones || []).find((z) => z.id === rawZone.id) : null;
    if ((rz && (rz.bookedInquiryIds || []).includes(inquiryId)) || (!rz && recheck && (recheck.bookedInquiryIds || []).includes(inquiryId))) {
      return { ok: true, idempotent: true };
    }
    if (rawZone && zoneCap > 0 && Number(rz?.bookedCouples || 0) >= zoneCap) {
      throw capacityError(`HOUSEFULL: "${rawZone.name}" zone capacity reached.`, 'ZONE_FULL');
    }
    throw capacityError(`Housefull: Event capacity (${eventCap}) reached.`, 'EVENT_HOUSEFULL');
  }

  // Seal zone / event housefull flags when capacity hits limit
  const cz = rawZone ? (claimed.zones || []).find((z) => z.id === rawZone.id) : null;
  const sealSet = {};
  if (cz && zoneCap > 0 && Number(cz.bookedCouples || 0) >= zoneCap && !cz.isHousefull) {
    sealSet['zones.$.isHousefull'] = true;
    sealSet['zones.$.status'] = 'housefull';
  }
  if (eventCap > 0 && Number(claimed.bookingsCount || 0) >= eventCap && !['completed', 'archived', 'registration_closed'].includes(claimed.status)) {
    sealSet.status = 'housefull';
    sealSet.isHousefull = true;
  }
  if (Object.keys(sealSet).length > 0) {
    await TargetEvent.updateOne(cz ? { _id: claimed._id, 'zones.id': cz.id } : { _id: claimed._id }, { $set: sealSet }).catch(() => { });
  }
  return { ok: true, idempotent: false };
}

export async function computeEventZonesAvailability(event, TargetReg, allowedTiers = [], fallbackProgramId = '') {
  let zones = getEventCandidateZones(event);
  if (Array.isArray(allowedTiers) && allowedTiers.length > 0) {
    const allowedSet = new Set(allowedTiers.map((t) => String(t).trim().toLowerCase()));
    zones = zones.filter((z) => allowedSet.has(String(z.id).toLowerCase()));
  }
  if (zones.length === 0) return [];

  const ids = buildEventMatchIds(event, fallbackProgramId);
  const progMatch = {
    $or: [
      { programId: { $in: ids } },
      ...(event?.date ? [{ programDate: event.date }] : [])
    ],
    isDeleted: { $ne: true },
    status: 'approved'
  };

  const zoneAgg = TargetReg
    ? await TargetReg.aggregate([
      { $match: progMatch },
      {
        $group: {
          _id: {
            zoneId: { $toLower: { $ifNull: ['$zoneId', ''] } },
            zoneName: { $toLower: { $ifNull: ['$zoneName', ''] } }
          },
          count: { $sum: 1 }
        }
      }
    ]).catch(() => [])
    : [];

  const totalLiveApproved = (zoneAgg || []).reduce((sum, s) => sum + Number(s.count || 0), 0);

  return zones.map((z) => {
    const zIdLower = String(z.id || '').trim().toLowerCase();
    const zClean = cleanZoneDisplayName(z.name).toLowerCase();

    let liveBooked = 0;
    for (const stat of zoneAgg || []) {
      const sId = String(stat._id?.zoneId || '').trim().toLowerCase();
      const sName = cleanZoneDisplayName(stat._id?.zoneName || '').toLowerCase();
      const matchesId = Boolean(zIdLower && sId && sId === zIdLower);
      const matchesName = Boolean(!sId && zClean && sName && sName === zClean) || Boolean(zClean && sName && sName === zClean);
      if (matchesId || matchesName) {
        liveBooked += Number(stat.count || 0);
      }
    }

    // Prefer live approved count whenever active registrations exist so stale zone counters never permanently block seats
    const booked = totalLiveApproved > 0 ? liveBooked : Number(z.bookedCouples || 0);
    const cap = Number(z.capacity || 0);
    const isSoldOut = cap > 0 && booked >= cap;
    const remainingSeats = cap > 0 ? Math.max(0, cap - booked) : null;
    return {
      ...z,
      bookedCouples: booked,
      remainingSeats,
      isSoldOut
    };
  });
}

export function isEventClosedForRegistration(event) {
  if (!event) return false;
  return Boolean(
    event.status === 'completed' ||
    event.status === 'archived' ||
    event.status === 'registration_closed' ||
    event.isInquiryClosed === true ||
    event.isRegistrationOpen === false
  );
}
