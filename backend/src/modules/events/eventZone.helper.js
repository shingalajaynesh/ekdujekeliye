/**
 * Shared dynamic Event Zone normalization, matching, and live capacity helpers.
 * Reused across VIP Links, VIP Requests, and Free Seat Links so all modules derive
 * tiers strictly from the configured Event document without hardcoded tier lists.
 */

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

export async function getZoneLiveBookedCount(TargetReg, event, zone, fallbackProgramId = '') {
  if (!TargetReg || !zone) return 0;
  const cleanName = cleanZoneDisplayName(zone.name).toLowerCase();
  const ids = buildEventMatchIds(event, fallbackProgramId);
  return TargetReg.countDocuments({
    status: 'approved',
    isDeleted: { $ne: true },
    $and: [
      {
        $or: [
          { programId: { $in: ids } },
          ...(event?.date ? [{ programDate: event.date }] : [])
        ]
      },
      {
        $or: [
          { zoneId: zone.id },
          ...(cleanName ? [{ zoneName: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }] : [])
        ]
      }
    ]
  });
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
