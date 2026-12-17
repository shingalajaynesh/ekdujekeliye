/**
 * Authoritative Ticket Tier Upgrade Policy
 * 
 * Enforces business invariants:
 * - Upgrades ONLY: Downgrades (lower or equal price) are strictly prohibited.
 * - Server-Authoritative delta price calculation: targetPrice - alreadyPaid.
 * - Zone capacity validation.
 * - Entry counting: Every registration represents 1 Couple = 2 Entries.
 */

/**
 * Validates whether a registration can be upgraded to a target zone.
 * Throws structured errors with specific codes if ineligible.
 */
export function validateUpgradeEligibility({ event, registration, targetZoneId }) {
  if (!event) {
    const err = new Error('Associated event is required for tier upgrade.');
    err.status = 400;
    err.code = 'EVENT_REQUIRED';
    throw err;
  }

  if (!event.hasZones || !Array.isArray(event.zones) || event.zones.length === 0) {
    const err = new Error('This event does not have tiered seating or zones.');
    err.status = 400;
    err.code = 'NO_ZONES_AVAILABLE';
    throw err;
  }

  if (!registration) {
    const err = new Error('Registration record is required.');
    err.status = 400;
    err.code = 'REGISTRATION_REQUIRED';
    throw err;
  }

  if (!targetZoneId) {
    const err = new Error('Target zone selection is required.');
    err.status = 400;
    err.code = 'TARGET_ZONE_REQUIRED';
    throw err;
  }

  const targetZone = event.zones.find(z => z.id === targetZoneId);
  if (!targetZone) {
    const err = new Error(`Target tier "${targetZoneId}" does not exist for this event.`);
    err.status = 400;
    err.code = 'INVALID_ZONE';
    throw err;
  }

  if (registration.zoneId === targetZone.id) {
    const err = new Error(`Already registered in tier "${targetZone.name}".`);
    err.status = 400;
    err.code = 'ALREADY_IN_TIER';
    throw err;
  }

  // A couple already checked in at the gate cannot change tier (admin desk upgrade remains available).
  if (registration.attendance === 'present') {
    const err = new Error('Already checked in at the gate. Please contact the help desk to change tier.');
    err.status = 400;
    err.code = 'UPGRADE_AFTER_CHECKIN';
    throw err;
  }

  const currentZone = event.zones.find(z => z.id === registration.zoneId) || null;
  const isPaid = registration.payment?.status === 'captured' || registration.status === 'approved';

  // Resolve what was actually paid or authoritative current price
  const currentPaid = isPaid
    ? (registration.payment?.amount !== undefined && registration.payment?.amount !== null
        ? Number(registration.payment.amount)
        : Number(registration.zonePrice || currentZone?.price || 0))
    : 0;

  const currentBasePrice = currentZone
    ? Number(currentZone.price)
    : Number(registration.zonePrice || registration.payment?.amount || 0);

  const targetPrice = Number(targetZone.price);

  // STRICT UPGRADE ENFORCEMENT: Target price must be strictly greater than both base tier price and amount already paid
  if (targetPrice <= currentBasePrice || (isPaid && targetPrice <= currentPaid)) {
    const err = new Error('Downgrades are not permitted. You can only upgrade to a higher ticket tier.');
    err.status = 400;
    err.code = 'DOWNGRADE_NOT_ALLOWED';
    throw err;
  }

  // Capacity & Housefull Guard on Target Zone
  if (
    targetZone.isHousefull === true ||
    targetZone.status === 'housefull' ||
    (targetZone.capacity && targetZone.capacity > 0 && (targetZone.bookedCouples || 0) >= targetZone.capacity)
  ) {
    const err = new Error(`Tier "${targetZone.name}" is already at full capacity.`);
    err.status = 400;
    err.code = 'ZONE_FULL';
    throw err;
  }

  // Difference = new tier price − current tier price (a promo discount on the first payment is not charged again).
  // Free-seat / VIP couples (nothing paid) pay the full new tier price.
  const isComplimentary = isPaid && (currentPaid <= 0 || registration.isVip === true || Boolean(registration.freeSeatLinkId));
  const deltaAmount = isPaid
    ? (isComplimentary ? targetPrice : Math.max(0, targetPrice - currentBasePrice))
    : targetPrice;

  return {
    isPaid,
    currentZone,
    targetZone,
    currentPaid,
    currentBasePrice,
    targetPrice,
    deltaAmount,
    entries: 2,
    entriesLabel: '1 Couple (2 Entries)'
  };
}

/**
 * Returns all eligible higher tiers for a registration, with calculated delta price and live capacity.
 */
export function getAvailableUpgradeOptions({ event, registration }) {
  if (!event || !event.hasZones || !Array.isArray(event.zones)) {
    return {
      available: false,
      reason: 'Event does not support tier upgrades.',
      upgrades: []
    };
  }

  const isPaid = registration.payment?.status === 'captured' || registration.status === 'approved';
  const currentPaid = isPaid
    ? (registration.payment?.amount !== undefined && registration.payment?.amount !== null
        ? Number(registration.payment.amount)
        : Number(registration.zonePrice || 0))
    : 0;

  const currentZone = event.zones.find(z => z.id === registration.zoneId) || null;
  const currentBasePrice = currentZone
    ? Number(currentZone.price)
    : Number(registration.zonePrice || registration.payment?.amount || 0);

  // Same price rule as validateUpgradeEligibility
  const isComplimentary = isPaid && (currentPaid <= 0 || registration.isVip === true || Boolean(registration.freeSeatLinkId));

  // Filter ONLY strictly higher priced tiers (No downgrades, no same tier)
  const eligibleUpgrades = event.zones
    .filter(z => {
      if (z.id === registration.zoneId) return false;
      const zPrice = Number(z.price);
      return zPrice > currentBasePrice && (!isPaid || zPrice > currentPaid);
    })
    .map(z => {
      const zPrice = Number(z.price);
      const deltaAmount = isPaid
        ? (isComplimentary ? zPrice : Math.max(0, zPrice - currentBasePrice))
        : zPrice;
      const booked = z.bookedCouples || 0;
      const capacity = z.capacity || 0;
      const remainingCapacity = capacity > 0 ? Math.max(0, capacity - booked) : 9999;
      const isSoldOut = Boolean(z.isHousefull === true || z.status === 'housefull' || (capacity > 0 && booked >= capacity));

      return {
        id: z.id,
        name: z.name,
        price: zPrice,
        deltaAmount,
        tierCode: resolveTierCode(z),
        gate: z.gate || '',
        badge: z.badge || '',
        description: z.description || '',
        subtitle: z.subtitle || '',
        amenities: z.amenities || [],
        remainingCapacity,
        isSoldOut,
        entries: 2,
        entriesLabel: '1 Couple (2 Entries)'
      };
    })
    .sort((a, b) => a.price - b.price);

  const currentTierCode = extractTierCodeFromInquiryId(registration.inquiryId);
  const expectedTierCode = resolveTierCode(currentZone || { id: registration.zoneId, name: registration.zoneName });
  const hasTierCodeMismatch = Boolean(currentTierCode && expectedTierCode && currentTierCode !== expectedTierCode);

  return {
    available: eligibleUpgrades.length > 0,
    inquiryId: registration.inquiryId,
    previousInquiryId: registration.previousInquiryId || null,
    isPaid,
    currentTierCode,
    expectedTierCode,
    hasTierCodeMismatch,
    currentTier: {
      id: registration.zoneId || currentZone?.id || null,
      name: registration.zoneName || currentZone?.name || 'Standard',
      tierCode: expectedTierCode,
      paidAmount: currentPaid,
      basePrice: currentBasePrice,
      gate: registration.gate || currentZone?.gate || ''
    },
    entries: 2,
    entriesLabel: '1 Couple (2 Entries)',
    upgrades: eligibleUpgrades
  };
}

/**
 * Resolves standard 2-letter uppercase tier code for the 5 canonical database zones:
 * - Forever Love -> FL
 * - Beloved -> BL
 * - Pure Love -> PL
 * - Warm Hug -> WH
 * - Heartbeat -> HB
 */
export function resolveTierCode(zone) {
  if (!zone) return 'GN';
  // A code set on the tier in the database wins, so seat numbers, scanner and passes agree.
  const explicit = String(zone.code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (explicit) return explicit;
  const zoneId = (zone.id || '').toLowerCase();
  const zoneName = (zone.name || '').toLowerCase();

  if (zoneId.includes('vvip') || zoneName.includes('vvip')) return 'VVIP';
  if (zoneId.includes('forever-love') || zoneName.includes('forever love')) return 'FL';
  if (zoneId.includes('beloved') || zoneName.includes('beloved')) return 'BL';
  if (zoneId.includes('pure-love') || zoneName.includes('pure love')) return 'PL';
  if (zoneId.includes('warm-hug') || zoneName.includes('warm hug')) return 'WH';
  if (zoneId.includes('heartbeat') || zoneName.includes('heartbeat')) return 'HB';

  return (zone.name || zone.id || 'GN').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'TR';
}

/**
 * Extracts current tier code from an existing inquiry ID (e.g. EKDL-HB-0094 -> HB)
 */
export function extractTierCodeFromInquiryId(inquiryId) {
  if (!inquiryId || typeof inquiryId !== 'string') return null;
  const match = inquiryId.trim().match(/^(?:EKDL|EK\d+)-([A-Z0-9]+)-\d+$/i);
  return match ? match[1].toUpperCase() : null;
}
