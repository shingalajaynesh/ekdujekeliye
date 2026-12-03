/**
 * Canonical Capacity & Counter Calculation Policy
 * 
 * Enforces authoritative rules for calculating event and zone capacity,
 * separating real-time database truth from cached display counters.
 */

export const IN_FLIGHT_RESERVATION_TTL_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Calculates canonical capacity metrics from database counts.
 * 
 * @param {Object} params
 * @param {number} params.totalCapacity - Server-configured total capacity
 * @param {number} params.approvedCount - Confirmed, approved couple registrations
 * @param {number} params.activePendingCount - Unpaid checkouts initiated within the last 30 minutes
 * @param {number} [params.checkedInCount=0] - Number of couples marked present at gate
 * @returns {Object} Canonical capacity breakdown
 */
export function calculateCanonicalCapacity({
  totalCapacity,
  approvedCount = 0,
  activePendingCount = 0,
  checkedInCount = 0
}) {
  const safeCapacity = Math.max(0, Number(totalCapacity) || 0);
  const safeApproved = Math.max(0, Number(approvedCount) || 0);
  const safePending = Math.max(0, Number(activePendingCount) || 0);
  const safeCheckedIn = Math.max(0, Number(checkedInCount) || 0);

  // Effective booked encompasses finalized attendees plus active in-flight checkouts
  const effectiveBooked = safeApproved + safePending;
  const remainingCapacity = Math.max(0, safeCapacity - effectiveBooked);
  const isHousefull = safeCapacity > 0 && effectiveBooked >= safeCapacity;

  return {
    totalCapacity: safeCapacity,
    approvedCount: safeApproved,
    activePendingCount: safePending,
    effectiveBookedCount: effectiveBooked,
    remainingCapacity,
    checkedInCount: safeCheckedIn,
    isHousefull
  };
}

/**
 * Determines whether a new registration can be accepted for a given event or zone.
 */
export function canAcceptRegistration({
  totalCapacity,
  approvedCount = 0,
  activePendingCount = 0,
  isOpen = true
}) {
  if (!isOpen) return false;
  if (!totalCapacity || totalCapacity <= 0) return true; // Unlimited / unconstrained

  const { remainingCapacity } = calculateCanonicalCapacity({
    totalCapacity,
    approvedCount,
    activePendingCount
  });

  return remainingCapacity > 0;
}

/**
 * Resolves authoritative price for an event or zone.
 * Rejects any client-supplied amounts.
 */
export function resolveAuthoritativePrice({ event, zoneId }) {
  if (!event) {
    const err = new Error('Event is required to resolve price.');
    err.status = 400;
    err.code = 'EVENT_REQUIRED';
    throw err;
  }

  // Zoned event
  if (event.hasZones && Array.isArray(event.zones) && event.zones.length > 0) {
    if (!zoneId) {
      const err = new Error('A valid zone selection is required for this event.');
      err.status = 400;
      err.code = 'ZONE_REQUIRED';
      throw err;
    }

    const zone = event.zones.find(z => z.id === zoneId);
    if (!zone) {
      const err = new Error(`Zone "${zoneId}" does not exist for this event.`);
      err.status = 400;
      err.code = 'INVALID_ZONE';
      throw err;
    }

    // Check zone housefull flag & capacity
    if (
      zone.isHousefull === true ||
      zone.status === 'housefull' ||
      (zone.capacity && zone.capacity > 0 && (zone.bookedCouples || 0) >= zone.capacity)
    ) {
      const err = new Error(`Zone "${zone.name}" is already at full capacity.`);
      err.status = 400;
      err.code = 'ZONE_FULL';
      throw err;
    }

    return {
      price: Number(zone.price),
      currency: event.currency || 'INR',
      zone
    };
  }

  // Non-zoned event (legacy)
  if (zoneId) {
    // If a zone was submitted for a non-zoned event, reject mismatched input
    const err = new Error('Zone selection is not supported for this event.');
    err.status = 400;
    err.code = 'ZONE_NOT_SUPPORTED';
    throw err;
  }

  const price = event.price !== undefined && event.price !== null ? Number(event.price) : 1500;
  return {
    price,
    currency: event.currency || 'INR',
    zone: null
  };
}
