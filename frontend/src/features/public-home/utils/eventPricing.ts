import { Program } from '../types';

export interface EventPricingSummary {
  startingPrice: number;
  hasZones: boolean;
  publicZones: Array<NonNullable<Program['zones']>[number]>;
  availablePublicZones: Array<NonNullable<Program['zones']>[number]>;
  isAllHousefull: boolean;
  isTierHousefull: (zone: { id?: string; price?: number; capacity?: number; bookedCouples?: number; status?: string; isHousefull?: boolean }) => boolean;
}

/**
 * Checks whether a specific seating zone/tier is housefull or closed for general public booking.
 * 
 * Rules:
 * - Internal/VVIP zones (price <= 0 or isPublic === false or id contains 'vvip') are not public purchasable passes.
 * - Heartbeat (₹999) & Warm Hug (₹1,499) are housefull / exclusive for public direct checkout.
 * - Any tier whose bookedCouples >= capacity is strictly housefull.
 * - Any tier with status === 'housefull' or isHousefull === true is housefull.
 */
export function isPublicTierHousefull(
  zone: { id?: string; price?: number; capacity?: number; bookedCouples?: number; status?: string; isHousefull?: boolean },
  isMegaEvent?: boolean
): boolean {
  if (!zone) return true;

  const id = (zone.id || '').toLowerCase();
  const price = zone.price;

    // Heartbeat (₹999) & Warm Hug (₹1,499) are housefull / closed for public direct booking ONLY on 25 Oct Mega Event
    if (isMegaEvent) {
      const isHeartbeat = id.includes('heartbeat') || price === 999;
      const isWarmHug = id.includes('warm-hug') || price === 1499;
      if (isHeartbeat || isWarmHug) {
        return true;
      }
    }

    // Capacity exhaustion check
    const capacity = zone.capacity || 0;
    const booked = zone.bookedCouples || 0;
    if (capacity > 0 && booked >= capacity) {
      return true;
    }

    // Explicit status check
    if (zone.status === 'housefull' || zone.isHousefull === true) {
      return true;
    }

    return false;
  }

  /**
   * Authoritative public tier pricing resolver.
   * 
   * Logic cascade:
   * - If 1499 and 999 slots are housefull (or public-locked), shows ₹2,999 (Pure Love).
   * - If 2999 is housefull (capacity reached or status housefull), shows ₹3,499 (Beloved).
   * - If 3499 is housefull (capacity reached or status housefull), shows ₹4,999 (Forever Love).
   * - Strictly filters out any ₹0 VVIP/private guest passes. Never returns ₹0.
   */
  export function resolveEventPricing(prog?: Program | null): EventPricingSummary {
    if (!prog) {
      return {
        startingPrice: 2999,
        hasZones: false,
        publicZones: [],
        availablePublicZones: [],
        isAllHousefull: false,
        isTierHousefull: () => false
      };
    }

    const hasZones = Boolean(prog.hasZones && Array.isArray(prog.zones) && prog.zones.length > 0);

    if (!hasZones) {
      const singlePrice = prog.price && prog.price > 0 ? prog.price : 1499;
      const isSingleHousefull = Boolean(prog.isHousefull || prog.status === 'housefull');
      return {
        startingPrice: singlePrice,
        hasZones: false,
        publicZones: [],
        availablePublicZones: [],
        isAllHousefull: isSingleHousefull,
        isTierHousefull: () => isSingleHousefull
      };
    }

    // 1. Strictly filter to valid public tiers (price > 0, not VVIP, not isPublic === false)
    const publicZones = (prog.zones || []).filter((z) => {
      if (!z || typeof z.price !== 'number' || z.price <= 0) return false;
      if ((z as any).isPublic === false) return false;
      if (z.id?.toLowerCase().includes('vvip')) return false;
      return true;
    });

    const isMega = Boolean(
      prog.isMegaEvent ||
      prog.isRecordAttempt ||
      prog.isGuinnessAttempt ||
      prog.id === 'prog-25oct-mega-seminar-2026' ||
      prog.slug?.includes('25-october')
    );

    // 2. Filter available public zones (not housefull)
    const availablePublicZones = publicZones
      .filter((z) => !isPublicTierHousefull(z, isMega))
      .sort((a, b) => a.price - b.price);

    const isAllHousefull = Boolean(
      prog.isHousefull ||
      prog.status === 'housefull' ||
      (publicZones.length > 0 && availablePublicZones.length === 0)
    );

    let startingPrice = 2999;
    if (availablePublicZones.length > 0) {
      startingPrice = availablePublicZones[0].price;
    } else if (publicZones.length > 0) {
      // If all public tiers are full, fallback to lowest positive public tier (never 0)
      const validPublicPrices = publicZones.map((z) => z.price).filter((p) => p > 0);
      const nonClosedPrices = publicZones
        .filter((z) => {
          if (isMega) {
            return !z.id.includes('heartbeat') && z.price !== 999 && !z.id.includes('warm-hug') && z.price !== 1499 && z.price > 0;
          }
          return z.price > 0;
        })
        .map((z) => z.price);
      startingPrice = nonClosedPrices.length > 0 ? Math.min(...nonClosedPrices) : Math.min(...validPublicPrices);
    } else if (prog.price && prog.price > 0) {
      startingPrice = prog.price;
    }

    // Absolute safety guarantee: Never return <= 0
    if (!startingPrice || startingPrice <= 0) {
      startingPrice = availablePublicZones[0]?.price || publicZones[0]?.price || (isMega ? 2999 : 1499);
    }

    return {
      startingPrice,
      hasZones: true,
      publicZones,
      availablePublicZones,
      isAllHousefull,
    isTierHousefull: (z) => isPublicTierHousefull(z, isMega)
    };
  }
