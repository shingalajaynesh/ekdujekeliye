/**
 * Phase 0 Test Suite: Canonical Pricing & Capacity Calculations
 */

import assert from 'assert';
import {
  calculateCanonicalCapacity,
  canAcceptRegistration,
  resolveAuthoritativePrice
} from '../src/policies/capacity.policy.js';

function runPricingAndCapacityTests() {
  console.log('=== RUNNING PHASE 0: PRICING & CAPACITY TESTS ===\n');
  let passed = 0;
  let failed = 0;

  function it(desc, fn) {
    try {
      fn();
      console.log(`  ✓ ${desc}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${desc}`);
      console.error(`    ${err.message}`);
      failed++;
    }
  }

  // 1. Canonical Capacity Tests
  it('calculates remaining capacity correctly with active pending and approved attendees', () => {
    const res = calculateCanonicalCapacity({
      totalCapacity: 500,
      approvedCount: 229,
      activePendingCount: 21,
      checkedInCount: 150
    });

    assert.strictEqual(res.totalCapacity, 500);
    assert.strictEqual(res.approvedCount, 229);
    assert.strictEqual(res.activePendingCount, 21);
    assert.strictEqual(res.effectiveBookedCount, 250);
    assert.strictEqual(res.remainingCapacity, 250);
    assert.strictEqual(res.isHousefull, false);
    assert.strictEqual(res.checkedInCount, 150);
  });

  it('marks event housefull when effective bookings equal or exceed total capacity', () => {
    const res = calculateCanonicalCapacity({
      totalCapacity: 420,
      approvedCount: 400,
      activePendingCount: 20
    });

    assert.strictEqual(res.effectiveBookedCount, 420);
    assert.strictEqual(res.remainingCapacity, 0);
    assert.strictEqual(res.isHousefull, true);
  });

  it('never returns negative remaining capacity even if bookings exceed capacity', () => {
    const res = calculateCanonicalCapacity({
      totalCapacity: 100,
      approvedCount: 110,
      activePendingCount: 5
    });

    assert.strictEqual(res.remainingCapacity, 0);
    assert.strictEqual(res.isHousefull, true);
  });

  it('canAcceptRegistration rejects when remaining capacity is zero', () => {
    const canAccept = canAcceptRegistration({
      totalCapacity: 300,
      approvedCount: 280,
      activePendingCount: 20,
      isOpen: true
    });

    assert.strictEqual(canAccept, false);
  });

  it('canAcceptRegistration rejects when event is marked closed', () => {
    const canAccept = canAcceptRegistration({
      totalCapacity: 500,
      approvedCount: 10,
      isOpen: false
    });

    assert.strictEqual(canAccept, false);
  });

  // 2. Authoritative Price Resolution Tests: Legacy Non-Zoned Events
  it('resolves authoritative price for legacy non-zoned event', () => {
    const legacyEvent = {
      id: 'prog-bhavnagar-2026',
      name: 'Bhavnagar Seminar',
      price: 1500,
      currency: 'INR',
      hasZones: false
    };

    const result = resolveAuthoritativePrice({ event: legacyEvent });
    assert.strictEqual(result.price, 1500);
    assert.strictEqual(result.currency, 'INR');
    assert.strictEqual(result.zone, null);
  });

  it('rejects client submitting zoneId for a non-zoned event', () => {
    const legacyEvent = {
      id: 'prog-bhavnagar-2026',
      hasZones: false,
      price: 1500
    };

    assert.throws(
      () => resolveAuthoritativePrice({ event: legacyEvent, zoneId: 'zone-vip' }),
      /Zone selection is not supported for this event/
    );
  });

  // 3. Authoritative Price Resolution Tests: Zoned Events
  it('resolves server-authoritative zone price for zoned events', () => {
    const zonedEvent = {
      id: 'mega-seminar-2026',
      hasZones: true,
      price: 999, // Base event price
      zones: [
        { id: 'zone-forever-love', name: 'Forever Love', price: 4999, capacity: 250, bookedCouples: 10 },
        { id: 'zone-heartbeat', name: 'Heartbeat', price: 999, capacity: 1400, bookedCouples: 50 }
      ]
    };

    const resForeverLove = resolveAuthoritativePrice({ event: zonedEvent, zoneId: 'zone-forever-love' });
    assert.strictEqual(resForeverLove.price, 4999);
    assert.strictEqual(resForeverLove.zone.name, 'Forever Love');

    const resHeartbeat = resolveAuthoritativePrice({ event: zonedEvent, zoneId: 'zone-heartbeat' });
    assert.strictEqual(resHeartbeat.price, 999);
  });

  it('rejects registration when zoneId is missing for a zoned event', () => {
    const zonedEvent = {
      id: 'mega-seminar-2026',
      hasZones: true,
      zones: [{ id: 'zone-1', name: 'Zone 1', price: 1500, capacity: 100 }]
    };

    assert.throws(
      () => resolveAuthoritativePrice({ event: zonedEvent }),
      /A valid zone selection is required for this event/
    );
  });

  it('rejects registration when invalid zoneId is supplied', () => {
    const zonedEvent = {
      id: 'mega-seminar-2026',
      hasZones: true,
      zones: [{ id: 'zone-1', name: 'Zone 1', price: 1500, capacity: 100 }]
    };

    assert.throws(
      () => resolveAuthoritativePrice({ event: zonedEvent, zoneId: 'zone-tampered-non-existent' }),
      /does not exist for this event/
    );
  });

  it('rejects registration for sold-out zone', () => {
    const zonedEvent = {
      id: 'mega-seminar-2026',
      hasZones: true,
      zones: [
        { id: 'zone-vvip', name: 'VVIP Front Row', price: 5000, capacity: 50, bookedCouples: 50 }
      ]
    };

    assert.throws(
      () => resolveAuthoritativePrice({ event: zonedEvent, zoneId: 'zone-vvip' }),
      /is already at full capacity/
    );
  });

  it('rejects registration for zone marked dynamically isHousefull=true', () => {
    const zonedEvent = {
      id: 'prog-dynamic-test',
      hasZones: true,
      zones: [
        { id: 'zone-warm-hug', name: 'Warm Hug', price: 1500, capacity: 418, bookedCouples: 400, isHousefull: true }
      ]
    };

    assert.throws(
      () => resolveAuthoritativePrice({ event: zonedEvent, zoneId: 'zone-warm-hug' }),
      /is already at full capacity/
    );
  });

  console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

runPricingAndCapacityTests();
