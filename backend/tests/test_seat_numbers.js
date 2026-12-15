/**
 * Seat numbers (EK91-WH-001) and paid-couple upgrades — test DB only.
 *
 * Covers: no number before payment, lowest-free numbering, idempotency, concurrency without gaps or
 * duplicates, reuse of a cancelled couple's number, seat move on tier change, capacity bound,
 * legacy / completed events untouched, upgrade price rule, check-in block, upgrade seat hold,
 * expired hold release, refund-due when the tier fills, and the seat moving after a paid upgrade.
 */
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { Payment } from '../src/models/Payment.js';
import { ensureSeatNumber, hasLegacyTierNumber } from '../src/modules/registrations/seatNumber.service.js';
import { paymentService } from '../src/modules/payments/payment.service.js';
import { qrPassService } from '../src/modules/passes/qrPass.service.js';
import { validateUpgradeEligibility, getAvailableUpgradeOptions } from '../src/policies/upgrade.policy.js';

let passed = 0;
let failed = 0;
function check(condition, message) {
  if (condition) { passed++; console.log(`  ✅ ${message}`); }
  else { failed++; console.error(`  ❌ FAIL: ${message}`); }
}

// Fail closed: this suite writes registrations (the database name is checked again after connect).
if (env.APP_ENV === 'production') {
  console.error('Refusing to run seat-number tests against production.');
  process.exit(1);
}

const RUN = `SEAT_TEST_${Date.now()}`;
const EVENT_ID = `prog-seat-test-${Date.now()}`;
const FUTURE_DATE = '2027-03-14';
let phoneSeq = 0;

function makeReg(overrides = {}) {
  phoneSeq += 1;
  return {
    inquiryId: `EK91-INQ-${String(phoneSeq).padStart(3, '0')}-${RUN.slice(-5)}`,
    husbandName: 'Test',
    wifeName: 'Couple',
    surname: `Seat${phoneSeq}`,
    phoneNumber: `90000${String(phoneSeq).padStart(5, '0')}`,
    programId: EVENT_ID,
    programName: 'Seat Number Test',
    programDate: FUTURE_DATE,
    zoneId: 'zone-wh',
    zoneName: 'Warm Hug',
    zonePrice: 999,
    status: 'approved',
    payment: { status: 'captured', amount: 999, paidAt: new Date() },
    testRunId: RUN,
    ...overrides
  };
}

async function approved(overrides = {}) {
  const reg = await Registration.create(makeReg(overrides));
  await ensureSeatNumber(reg);
  return reg;
}

async function run() {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  const dbName = mongoose.connection.db.databaseName;
  if (!/test/i.test(dbName)) throw new Error(`Refusing to run on non-test database ${dbName}`);
  const indexNames = (await Registration.collection.indexes()).map((i) => i.name);
  if (!indexNames.includes('uniq_event_zone_seat')) {
    throw new Error('Run scripts/migrate-registration-seat-indexes.mjs --execute on the test database first.');
  }

  const event = await Event.create({
    id: EVENT_ID,
    slug: EVENT_ID,
    name: 'Seat Number Test',
    date: FUTURE_DATE,
    time: '8:30 PM',
    sequenceNumber: 91,
    capacity: 500,
    hasZones: true,
    price: 999,
    zones: [
      { id: 'zone-wh', name: 'Warm Hug', price: 999, capacity: 300, bookedCouples: 0, bookedInquiryIds: [] },
      { id: 'zone-pl', name: 'Pure Love', price: 1499, capacity: 200, bookedCouples: 0, bookedInquiryIds: [] },
      { id: 'zone-fl', name: 'Forever Love', price: 2499, capacity: 1, bookedCouples: 0, bookedInquiryIds: [], code: 'FLX' },
      { id: 'zone-tiny', name: 'Tiny Tier', price: 999, capacity: 2, bookedCouples: 0, bookedInquiryIds: [] }
    ],
    testRunId: RUN
  });

  console.log('\n--- R1: no seat number before payment ---');
  const pending = await Registration.create(makeReg({ status: 'pending', payment: { status: 'pending', amount: 999 } }));
  check((await ensureSeatNumber(pending)) === null, 'Pending registration gets no seat number');
  check(!(await Registration.findById(pending._id).lean()).seatNumber, 'Nothing stored on the pending record');

  console.log('\n--- R2/R3: lowest-free numbering, format, idempotency ---');
  const a = await approved();
  const b = await approved();
  const c = await approved();
  check(a.seatNumber === 'EK91-WH-001', `First paid couple gets EK91-WH-001 (${a.seatNumber})`);
  check(b.seatNumber === 'EK91-WH-002' && c.seatNumber === 'EK91-WH-003', 'Next couples get 002 and 003');
  check((await ensureSeatNumber(a)) === 'EK91-WH-001', 'Re-running for the same couple returns the same number');
  const aHistory = (await Registration.findById(a._id).lean()).seatHistory || [];
  check(aHistory.filter((h) => h.action === 'assigned').length === 1, 'Only one "assigned" history entry after retries');
  check(a.inquiryId.includes('-INQ-'), 'inquiryId is unchanged (link identity stays the same)');

  console.log('\n--- R4: concurrent approvals give unique numbers with no gaps ---');
  const burst = await Promise.all(Array.from({ length: 12 }, () => Registration.create(makeReg())));
  await Promise.all(burst.map((r) => ensureSeatNumber(r)));
  const burstSeqs = (await Registration.find({ _id: { $in: burst.map((r) => r._id) } }).lean()).map((r) => r.seatSeq).sort((x, y) => x - y);
  check(burstSeqs.length === 12 && new Set(burstSeqs).size === 12, 'All 12 concurrent couples got distinct numbers');
  check(burstSeqs[0] === 4 && burstSeqs[11] === 15, `Numbers run 4..15 with no gaps (${burstSeqs[0]}..${burstSeqs[11]})`);

  console.log('\n--- C1: cancelled couple\'s number is reused ---');
  await Registration.updateOne({ _id: b._id }, { $set: { status: 'rejected' } });
  const d = await approved();
  check(d.seatNumber === 'EK91-WH-002', `Next couple reuses the freed 002 (${d.seatNumber})`);
  const bAfter = await Registration.findById(b._id).lean();
  check(!bAfter.seatNumber && bAfter.seatHistory.some((h) => h.action === 'released'), 'Cancelled couple released 002 with a history entry');

  console.log('\n--- T1: tier change moves the seat ---');
  await Registration.updateOne({ _id: c._id }, { $set: { zoneId: 'zone-pl', zoneName: 'Pure Love' } });
  const cDoc = await Registration.findById(c._id);
  await ensureSeatNumber(cDoc);
  check(cDoc.seatNumber === 'EK91-PL-001', `Couple moved to Pure Love gets EK91-PL-001 (${cDoc.seatNumber})`);
  const e = await approved();
  check(e.seatNumber === 'EK91-WH-003', `Warm Hug 003 freed by the move is reused (${e.seatNumber})`);

  console.log('\n--- Custom zone code and capacity bound ---');
  const t1 = await approved({ zoneId: 'zone-tiny', zoneName: 'Tiny Tier' });
  const t2 = await approved({ zoneId: 'zone-tiny', zoneName: 'Tiny Tier' });
  const t3 = await approved({ zoneId: 'zone-tiny', zoneName: 'Tiny Tier' });
  check(Boolean(t1.seatNumber && t2.seatNumber), 'Two couples fit a 2-seat tier');
  check(!t3.seatNumber, 'Third couple in a 2-seat tier gets no number (never above capacity)');

  console.log('\n--- Legacy / completed events are untouched ---');
  check(hasLegacyTierNumber('EK10-WH-517', event.toObject()) === true, 'EK10-WH-517 is recognised as a legacy tier number');
  check(hasLegacyTierNumber('EK11-INQ-004', event.toObject()) === false, 'EK11-INQ-004 is not a tier number');
  const legacy = await approved({ inquiryId: `EK91-WH-9${String(Date.now()).slice(-2)}` });
  check(!legacy.seatNumber, 'Old-style tier-numbered registration does not get a second number');
  const pastId = `${EVENT_ID}-past`;
  await Event.create({ id: pastId, slug: pastId, name: 'Past', date: '2026-12-06', time: '8:30 PM', sequenceNumber: 92, capacity: 300, hasZones: true, zones: [{ id: 'zone-wh', name: 'Warm Hug', price: 999, capacity: 300 }], testRunId: RUN });
  const past = await approved({ programId: pastId, programDate: '2026-12-06' });
  check(!past.seatNumber, 'Registration of a finished event gets no new number');

  console.log('\n--- Upgrade price rule and check-in block ---');
  const plain = event.toObject();
  const promoPaid = { zoneId: 'zone-wh', zonePrice: 999, status: 'approved', payment: { status: 'captured', amount: 899 } };
  check(validateUpgradeEligibility({ event: plain, registration: promoPaid, targetZoneId: 'zone-pl' }).deltaAmount === 500,
    'Promo couple (paid ₹899 for ₹999 tier) pays the tier difference ₹500');
  const freeSeat = { zoneId: 'zone-wh', zonePrice: 999, status: 'approved', freeSeatLinkId: 'fsl1', payment: { status: 'captured', amount: 0 } };
  check(validateUpgradeEligibility({ event: plain, registration: freeSeat, targetZoneId: 'zone-pl' }).deltaAmount === 1499,
    'Free-seat couple pays the full new tier price ₹1499');
  const optionDelta = getAvailableUpgradeOptions({ event: plain, registration: promoPaid }).upgrades.find((u) => u.id === 'zone-pl')?.deltaAmount;
  check(optionDelta === 500, `Upgrade options show the same ₹500 (${optionDelta})`);
  let checkinErr = null;
  try { validateUpgradeEligibility({ event: plain, registration: { ...promoPaid, attendance: 'present' }, targetZoneId: 'zone-pl' }); }
  catch (err) { checkinErr = err; }
  check(checkinErr?.code === 'UPGRADE_AFTER_CHECKIN', 'Upgrade is blocked after gate check-in');

  console.log('\n--- U: paid upgrade with seat hold, release, refund-due ---');
  const u1 = await approved();
  const u2 = await approved();
  await Event.updateOne({ _id: event._id, 'zones.id': 'zone-wh' }, { $inc: { 'zones.$.bookedCouples': 2 }, $addToSet: { 'zones.$.bookedInquiryIds': { $each: [u1.inquiryId, u2.inquiryId] } } });

  const order1 = await paymentService.createUpgradeOrder({ inquiryId: u1.inquiryId, targetZoneId: 'zone-fl' });
  check(order1.deltaAmount === 1500, `Upgrade WH→FL costs the difference ₹1500 (${order1.deltaAmount})`);
  const u1Hold = (await Registration.findById(u1._id).lean()).upgradeHold;
  check(u1Hold?.zoneId === 'zone-fl' && u1Hold?.orderId === order1.orderId, 'Target seat is held against the upgrade order');

  let fullErr = null;
  try { await paymentService.createUpgradeOrder({ inquiryId: u2.inquiryId, targetZoneId: 'zone-fl' }); }
  catch (err) { fullErr = err; }
  check(fullErr?.code === 'ZONE_FULL', 'Second couple cannot start an upgrade into the held last seat');

  await Registration.updateOne({ _id: u1._id }, { $set: { 'upgradeHold.expiresAt': new Date(Date.now() - 30 * 60 * 1000) } });
  const sweep = await paymentService.releaseExpiredUpgradeHolds();
  check(sweep.released >= 1, 'Worker releases the unpaid hold');
  const flAfterSweep = (await Event.findById(event._id).lean()).zones.find((z) => z.id === 'zone-fl');
  check(flAfterSweep.bookedCouples === 0 && !(await Registration.findById(u1._id).lean()).upgradeHold, 'Held seat is back on sale');
  const whAfterSweep = (await Event.findById(event._id).lean()).zones.find((z) => z.id === 'zone-wh');
  check(whAfterSweep.bookedInquiryIds.includes(u1.inquiryId), 'Couple still holds their original Warm Hug seat');

  const order2 = await paymentService.createUpgradeOrder({ inquiryId: u2.inquiryId, targetZoneId: 'zone-fl' });
  check(Boolean(order2.orderId), 'Second couple can now hold the seat');

  // Couple 1 pays late for the released hold: tier is full again -> refund due, old seat kept.
  const latePaymentId = `pay_mock_late_${Date.now()}`;
  let lateErr = null;
  try {
    await paymentService.verifyUpgradePayment({ inquiryId: u1.inquiryId, targetZoneId: 'zone-fl', orderId: order1.orderId, paymentId: latePaymentId, signature: 'test_synthetic_sig' });
  } catch (err) { lateErr = err; }
  const u1Late = await Registration.findById(u1._id).lean();
  check(lateErr?.code === 'ZONE_FULL', 'Late payment for a full tier is not applied');
  check(u1Late.zoneId === 'zone-wh' && u1Late.seatNumber === u1.seatNumber, 'Couple keeps their old tier and seat number');
  check((u1Late.upgradeHistory || []).some((h) => h.paymentId === latePaymentId && h.status === 'REFUND_DUE'), 'Refund-due entry recorded for the ₹1500');
  check(Boolean(await Payment.findOne({ paymentId: latePaymentId }).lean()), 'Late payment is in the ledger');

  // Couple 2 pays in time: tier moves and the seat number moves with it.
  const goodPaymentId = `pay_mock_ok_${Date.now()}`;
  const verified = await paymentService.verifyUpgradePayment({ inquiryId: u2.inquiryId, targetZoneId: 'zone-fl', orderId: order2.orderId, paymentId: goodPaymentId, signature: 'test_synthetic_sig' });
  const u2After = await Registration.findById(u2._id).lean();
  check(verified.success === true && u2After.zoneId === 'zone-fl', 'Paid upgrade applied');
  check(u2After.payment.amount === 999 + 1500, `Total paid recorded as ₹2499 (${u2After.payment.amount})`);
  check(u2After.seatNumber === 'EK91-FLX-001', `Seat moved to the new tier using the zone code (${u2After.seatNumber})`);
  check(u2After.inquiryId === u2.inquiryId, 'inquiryId unchanged by the upgrade (pass and links keep working)');
  check(!u2After.upgradeHold, 'Hold cleared after the upgrade');
  const flFinal = (await Event.findById(event._id).lean()).zones.find((z) => z.id === 'zone-fl');
  check(flFinal.bookedCouples === 1, `Forever Love counts exactly 1 couple (${flFinal.bookedCouples})`);
  const replay = await paymentService.verifyUpgradePayment({ inquiryId: u2.inquiryId, targetZoneId: 'zone-fl', orderId: order2.orderId, paymentId: goodPaymentId, signature: 'test_synthetic_sig' });
  check(replay.alreadyProcessed === true, 'Webhook + callback replay is ignored');

  console.log('\n--- ensurePass assigns the number on approval paths ---');
  const viaPass = await Registration.create(makeReg());
  await qrPassService.ensurePass(viaPass, event.toObject());
  check(Boolean(viaPass.seatNumber), `ensurePass gives the seat number (${viaPass.seatNumber})`);
}

async function cleanup() {
  try {
    const regs = await Registration.find({ testRunId: RUN }).select('inquiryId').lean();
    await Payment.deleteMany({ inquiryId: { $in: regs.map((r) => r.inquiryId) } });
    const { Pass } = await import('../src/models/Pass.js');
    await Pass.deleteMany({ inquiryId: { $in: regs.map((r) => r.inquiryId) } });
    await Registration.deleteMany({ testRunId: RUN });
    await Event.deleteMany({ testRunId: RUN });
  } catch (err) {
    console.warn('Cleanup warning:', err.message);
  }
}

run()
  .catch((err) => { failed++; console.error('Suite error:', err); })
  .finally(async () => {
    await cleanup();
    await mongoose.disconnect();
    console.log(`\nSeat number tests: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  });
