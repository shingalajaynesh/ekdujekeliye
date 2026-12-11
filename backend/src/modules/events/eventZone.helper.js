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
            _id: { $ifNull: ['$zoneId', '$zoneName'] },
            count: { $sum: 1 }
          }
        }
      ]).catch(() => [])
    : [];

  const zoneCountMap = new Map();
  (zoneAgg || []).forEach((item) => {
    if (!item?._id) return;
    const rawKey = String(item._id).toLowerCase();
    zoneCountMap.set(rawKey, (zoneCountMap.get(rawKey) || 0) + item.count);
  });

  return zones.map((z) => {
    const zIdLower = String(z.id).toLowerCase();
    const zClean = cleanZoneDisplayName(z.name).toLowerCase();
    const byId = zoneCountMap.get(zIdLower) || 0;
    const byName = zClean && zClean !== zIdLower ? (zoneCountMap.get(zClean) || 0) : 0;
    const liveBooked = byId + byName;
    const booked = Math.max(liveBooked, Number(z.bookedCouples || 0));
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
