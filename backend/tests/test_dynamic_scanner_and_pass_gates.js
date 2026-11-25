import assert from 'assert';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import {
  buildScannerEventConfig,
  extractTierCode,
  resolveAssignedGateForTier,
  checkTierAllowed,
  createScannerStation,
  updateScannerStation,
  getScannerStations,
  handleOnlineScan
} from '../src/modules/scanner/scanner.controller.js';
import { getPassDetails } from '../src/modules/passes/pass.controller.js';
import { qrPassService } from '../src/modules/passes/qrPass.service.js';
import { eventService } from '../src/modules/events/event.service.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { Pass } from '../src/models/Pass.js';
import { ScannerStation } from '../src/models/ScannerStation.js';
import { ScanRecord } from '../src/models/ScanRecord.js';

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    data: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    cookie() {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.data = payload;
      return this;
    }
  };
}

async function runTests() {
  console.log('=== RUNNING DYNAMIC EVENT CATEGORIES & GATES TESTS ===\n');

  // 1. Unit tests for pure helpers (2-category Dec event vs Oct-25 Mega vs Custom event)
  const decEvent = {
    id: 'prog-test-dec-2cat',
    name: 'Test 2-Category No-Gate Event',
    isMegaEvent: false,
    hasZones: true,
    zones: [
      { id: 'zone-warm-hug', name: 'Warm Hug', price: 1500, capacity: 435, gate: '' },
      { id: 'zone-pure-love', name: 'Pure Love', price: 3000, capacity: 100, gate: '' }
    ]
  };

  const decConfig = buildScannerEventConfig(decEvent, [
    { stationNumber: 1, gate: 'All Gates', allowedTiers: ['ALL'] }
  ]);
  assert.strictEqual(decConfig.isMegaEvent, false);
  assert.strictEqual(decConfig.hasGates, false, 'Event with empty zone gates & All Gates station should report hasGates=false');
  assert.deepStrictEqual(decConfig.gates, []);
  assert.deepStrictEqual(decConfig.categories.map((c) => c.id), ['WH', 'PL']);
  assert.strictEqual(decConfig.categories[0].name, 'Warm Hug');
  assert.strictEqual(decConfig.categories[1].name, 'Pure Love');

  // Critical regression check: WH/PL with null reg.gate on non-mega event must NEVER leak Oct-25 stadium gates!
  assert.strictEqual(resolveAssignedGateForTier('WH', null, decEvent, 'zone-warm-hug', 'Warm Hug'), '');
  assert.strictEqual(resolveAssignedGateForTier('PL', 'VIP Priority Gate', decEvent, 'zone-pure-love', 'Pure Love'), '');

  // Custom event with custom category and custom physical gate
  const customEvent = {
    id: 'prog-test-custom-gates',
    name: 'Test Custom Gates Event',
    isMegaEvent: false,
    hasZones: true,
    zones: [
      { id: 'zone-gold', name: 'Gold Lounge', price: 2500, capacity: 100, gate: 'Gate East' },
      { id: 'zone-silver', name: 'Silver Hall', price: 1200, capacity: 300, gate: 'Gate West' }
    ]
  };
  const customConfig = buildScannerEventConfig(customEvent);
  assert.strictEqual(customConfig.hasGates, true);
  assert.deepStrictEqual(customConfig.gates, ['Gate East', 'Gate West']);
  assert.deepStrictEqual(customConfig.categories.map((c) => c.id), ['GOL', 'SIL']);
  assert.strictEqual(resolveAssignedGateForTier('GOL', null, customEvent, 'zone-gold', 'Gold Lounge'), 'Gate East');
  assert.strictEqual(
    checkTierAllowed(['GOL'], 'GOL', 'Gold Lounge', false, null, null, customEvent, 'zone-gold'),
    true
  );
  assert.strictEqual(
    checkTierAllowed(['GOL'], 'SIL', 'Silver Hall', false, null, null, customEvent, 'zone-silver'),
    false
  );

  // Oct-25 mega event backward compatibility
  const megaEvent = {
    id: 'prog-25oct-mega-seminar-2026',
    isMegaEvent: true,
    hasZones: true,
    zones: [
      { id: 'zone-pure-love', name: 'Pure Love', price: 2999, capacity: 624, gate: 'Gate C1 - C2' },
      { id: 'zone-warm-hug', name: 'Warm Hug', price: 1499, capacity: 930, gate: 'Gate C / Gate D' }
    ]
  };
  assert.strictEqual(resolveAssignedGateForTier('PL', 'Gate C Lower', megaEvent, 'zone-pure-love', 'Pure Love'), 'Gate C Lower');
  assert.strictEqual(resolveAssignedGateForTier('WH', null, megaEvent), 'Gate C / Gate D');
  console.log('✓ Unit tests passed for buildScannerEventConfig, resolveAssignedGateForTier, checkTierAllowed');

  // 2. Integration tests against test database
  await mongoose.connect(env.MONGO_URI);
  try {
    await Event.deleteMany({ id: /^prog-test-dyn-/ });
    await Registration.deleteMany({ inquiryId: /^TEST-DYN-/ });
    await Pass.deleteMany({ inquiryId: /^TEST-DYN-/ });
    await ScannerStation.deleteMany({ eventId: /^prog-test-dyn-/ });
    await ScanRecord.deleteMany({ eventId: /^prog-test-dyn-/ });

    const seededEvent = await Event.create({
      id: 'prog-test-dyn-01',
      sequenceNumber: 9,
      name: 'Ek Duje Ke Liye Dynamic Audit Event',
      date: '2026-12-06',
      time: '8:30 PM',
      venue: 'Test Auditorium, Surat',
      capacity: 535,
      status: 'upcoming',
      isMegaEvent: false,
      hasZones: true,
      zones: [
        { id: 'zone-warm-hug', name: 'Warm Hug', price: 1500, capacity: 435, gate: '', badge: 'Classic Couple Pass' },
        { id: 'zone-pure-love', name: 'Pure Love', price: 3000, capacity: 100, gate: '', badge: 'Premium Couple Pass' }
      ]
    });

    const regWH = await Registration.create({
      inquiryId: 'TEST-DYN-WH-001',
      husbandName: 'Aarav',
      wifeName: 'Meera',
      surname: 'Patel',
      phoneNumber: '9898000001',
      programId: seededEvent.id,
      programDate: seededEvent.date,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      zonePrice: 1500,
      gate: 'Main Entry', // Stale placeholder gate on registration should be ignored when event zone.gate is ""
      status: 'approved',
      attendance: 'unmarked'
    });
    const passWH = await qrPassService.ensurePass(regWH, seededEvent);

    eventService.invalidateCache();

    // 2a. Pass endpoint returns null gate (no fake gate shown) & accurate event name
    const accessToken = qrPassService.generatePassAccessToken(regWH.inquiryId, regWH.phoneNumber);
    const passReq = {
      params: { inquiryId: regWH.inquiryId },
      query: { token: accessToken },
      headers: {},
      cookies: {},
      ip: '127.0.0.1'
    };
    const passRes = createMockRes();
    await getPassDetails(passReq, passRes);
    assert.strictEqual(passRes.statusCode, 200);
    assert.strictEqual(passRes.data?.gate, null, 'Pass gate should be null when event zone gate is cleared');
    assert.strictEqual(passRes.data?.zoneName, 'Warm Hug');
    assert.strictEqual(passRes.data?.isMegaEvent, false);

    // 2b. Reject station creation with 'all' eventId (no hidden Oct-25 fallback)
    const badCreateRes = createMockRes();
    await createScannerStation({
      body: { eventId: 'all', stationNumber: 1, operatorPhone: '9825012345' }
    }, badCreateRes);
    assert.strictEqual(badCreateRes.statusCode, 400);

    const badUpdateRes = createMockRes();
    await updateScannerStation({
      params: { stationNumber: '1' },
      body: { eventId: 'all', gate: 'All Gates' }
    }, badUpdateRes);
    assert.strictEqual(badUpdateRes.statusCode, 400);

    // 2c. Create station restricted to PL only -> scanning WH rejects cleanly WITHOUT leaking Oct-25 gate names
    const createStRes = createMockRes();
    await createScannerStation({
      body: {
        eventId: seededEvent.id,
        stationNumber: 1,
        name: 'Pure Love Desk',
        gate: '',
        allowedTiers: ['PL'],
        operatorPhone: '9825099881',
        pin: '1234'
      }
    }, createStRes);
    assert.strictEqual(createStRes.statusCode, 200);
    assert.strictEqual(createStRes.data?.station?.gate, 'All Gates');

    const getStRes = createMockRes();
    await getScannerStations({ query: { eventId: seededEvent.id } }, getStRes);
    assert.strictEqual(getStRes.statusCode, 200);
    assert.deepStrictEqual(getStRes.data?.eventConfig?.categories.map((c) => c.id), ['WH', 'PL']);
    assert.deepStrictEqual(getStRes.data?.eventConfig?.gates, []);

    const scanRes = createMockRes();
    await handleOnlineScan({
      body: {
        qrToken: passWH.qrToken,
        eventId: seededEvent.id,
        deviceId: 'TEST-DEVICE-1',
        stationNumber: 1
      },
      user: { username: 'guard_1' }
    }, scanRes);
    assert.strictEqual(scanRes.data?.result, 'TIER_MISMATCH');
    assert.strictEqual(scanRes.data?.assignedGate, undefined);
    assert(!String(scanRes.data?.message || '').includes('Gate C'), 'Must not leak Oct-25 Gate C message');
    assert(String(scanRes.data?.message || '').includes('CATEGORY MISMATCH'));

    // Cleanup test fixtures
    await Event.deleteMany({ id: /^prog-test-dyn-/ });
    await Registration.deleteMany({ inquiryId: /^TEST-DYN-/ });
    await Pass.deleteMany({ inquiryId: /^TEST-DYN-/ });
    await ScannerStation.deleteMany({ eventId: /^prog-test-dyn-/ });
    await ScanRecord.deleteMany({ eventId: /^prog-test-dyn-/ });

    console.log('✓ Integration tests passed for Pass API + Dynamic Scanner Fleet + Mismatch guard');
  } finally {
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('✗ Dynamic scanner & pass gates test failed:', err);
  process.exit(1);
});
