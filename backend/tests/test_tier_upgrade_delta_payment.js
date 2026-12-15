/**
 * Test Suite: Ticket Tier Upgrade & Delta Payment Engine
 * 
 * Verifies:
 * 1. Strict No-Downgrade Enforcement (throws DOWNGRADE_NOT_ALLOWED).
 * 2. Available upgrade options calculation (strictly higher tiers only).
 * 3. 2-Entry Couple Tracking (1 Couple = 2 Entries).
 * 4. In-place tier update for unpaid registrations.
 * 5. Delta payment order creation (e.g. 1499 - 999 = 500).
 * 6. Verification and atomic zone capacity reallocation.
 * 7. Upgrade history and financial ledger recording.
 * 8. Idempotency on repeated verification calls.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

import assert from 'assert';
import mongoose from 'mongoose';
import {
  validateUpgradeEligibility,
  getAvailableUpgradeOptions,
  resolveTierCode,
  extractTierCodeFromInquiryId
} from '../src/policies/upgrade.policy.js';
import { paymentService } from '../src/modules/payments/payment.service.js';
import { eventService } from '../src/modules/events/event.service.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { Payment } from '../src/models/Payment.js';
import { env } from '../src/config/env.js';

let testsPassed = 0;
let testsFailed = 0;

function check(condition, message) {
  if (condition) {
    console.log(`  ✅ ${message}`);
    testsPassed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    testsFailed++;
  }
}

async function runTests() {
  console.log('\n--- 1. Testing Pure Upgrade Policy Invariants ---');

  const mockEvent = {
    id: 'prog-mega-test-2026',
    name: 'Ek Duje Ke Liye World Record Seminar',
    hasZones: true,
    zones: [
      { id: 'zone-heartbeat', name: 'Heartbeat', price: 999, capacity: 100, bookedCouples: 10, gate: 'Gate C' },
      { id: 'zone-warmhug', name: 'Warm Hug', price: 1499, capacity: 50, bookedCouples: 5, gate: 'Gate B' },
      { id: 'zone-purelove', name: 'Pure Love', price: 2499, capacity: 30, bookedCouples: 30, gate: 'Gate A' }, // FULL
      { id: 'zone-foreverlove', name: 'Forever Love', price: 4999, capacity: 20, bookedCouples: 2, gate: 'VIP Gate' }
    ]
  };

  const mockPaidReg = {
    inquiryId: 'EKDL-HB-001',
    zoneId: 'zone-heartbeat',
    zoneName: 'Heartbeat',
    zonePrice: 999,
    gate: 'Gate C',
    status: 'approved',
    payment: {
      status: 'captured',
      amount: 999,
      provider: 'razorpay'
    }
  };

  // Test 1: Upgrade from 999 to 1499 calculates delta 500
  const eligible1 = validateUpgradeEligibility({
    event: mockEvent,
    registration: mockPaidReg,
    targetZoneId: 'zone-warmhug'
  });
  check(eligible1.deltaAmount === 500, `Delta amount correctly calculated: 1499 - 999 = ₹${eligible1.deltaAmount}`);
  check(eligible1.entries === 2, `Entries correctly set to 2 for couple: ${eligible1.entriesLabel}`);
  check(eligible1.targetZone.name === 'Warm Hug', 'Target zone correctly resolved as Warm Hug');

  // Test 2: Downgrade from 1499 to 999 must throw DOWNGRADE_NOT_ALLOWED
  const mockHigherReg = {
    inquiryId: 'EKDL-WH-002',
    zoneId: 'zone-warmhug',
    zoneName: 'Warm Hug',
    zonePrice: 1499,
    status: 'approved',
    payment: { status: 'captured', amount: 1499 }
  };

  try {
    validateUpgradeEligibility({
      event: mockEvent,
      registration: mockHigherReg,
      targetZoneId: 'zone-heartbeat' // 999 (Downgrade!)
    });
    check(false, 'Should have thrown error on downgrade');
  } catch (err) {
    check(err.code === 'DOWNGRADE_NOT_ALLOWED', `Strictly blocked downgrade with code: ${err.code} (${err.message})`);
  }

  // Test 3: Upgrade to sold out zone must throw ZONE_FULL
  try {
    validateUpgradeEligibility({
      event: mockEvent,
      registration: mockPaidReg,
      targetZoneId: 'zone-purelove' // Booked 30 / 30
    });
    check(false, 'Should have thrown error on full zone');
  } catch (err) {
    check(err.code === 'ZONE_FULL', `Blocked upgrade to sold out zone with code: ${err.code} (${err.message})`);
  }

  // Test 4: Same tier must throw ALREADY_IN_TIER
  try {
    validateUpgradeEligibility({
      event: mockEvent,
      registration: mockPaidReg,
      targetZoneId: 'zone-heartbeat'
    });
    check(false, 'Should have thrown error on same tier');
  } catch (err) {
    check(err.code === 'ALREADY_IN_TIER', `Blocked upgrade to current tier with code: ${err.code}`);
  }

  // Test 5: Available upgrade options returns only strictly higher tiers
  const options = getAvailableUpgradeOptions({
    event: mockEvent,
    registration: mockPaidReg
  });
  check(options.available === true, 'Upgrade options are available');
  check(options.upgrades.length === 3, `Returns exactly 3 higher tiers (found ${options.upgrades.length})`);
  check(!options.upgrades.some(u => u.id === 'zone-heartbeat'), 'Current/lower tier Heartbeat is excluded');
  check(options.upgrades[0].id === 'zone-warmhug' && options.upgrades[0].deltaAmount === 500, 'Warm Hug delta is ₹500');
  check(options.upgrades[1].isSoldOut === true, 'Pure Love is flagged as isSoldOut: true');
  check(options.entries === 2, 'Options include entries: 2 (1 Couple = 2 Entries)');

  // Test 6: Tier Code Resolution & Inquiry ID Code Extraction
  check(resolveTierCode({ id: 'zone-warmhug', name: 'Warm Hug' }) === 'WH', 'resolveTierCode returns WH for Warm Hug');
  check(resolveTierCode({ id: 'zone-heartbeat', name: 'Heartbeat' }) === 'HB', 'resolveTierCode returns HB for Heartbeat');
  check(resolveTierCode({ id: 'zone-purelove', name: 'Pure Love' }) === 'PL', 'resolveTierCode returns PL for Pure Love');
  check(resolveTierCode({ id: 'zone-foreverlove', name: 'Forever Love' }) === 'FL', 'resolveTierCode returns FL for Forever Love');
  check(resolveTierCode({ id: 'zone-beloved', name: 'Beloved' }) === 'BL', 'resolveTierCode returns BL for Beloved');

  check(extractTierCodeFromInquiryId('EKDL-HB-0094') === 'HB', 'extractTierCodeFromInquiryId("EKDL-HB-0094") returns HB');
  check(extractTierCodeFromInquiryId('EKDL-WH-0012') === 'WH', 'extractTierCodeFromInquiryId("EKDL-WH-0012") returns WH');
  check(extractTierCodeFromInquiryId('EKDL-FL-0001') === 'FL', 'extractTierCodeFromInquiryId("EKDL-FL-0001") returns FL');

  // Test 7: Mismatch detection on real-world case: EKDL-HB-0094 assigned to Warm Hug
  const mismatchedAttendee = {
    inquiryId: 'EKDL-HB-0094',
    zoneId: 'zone-warmhug',
    zoneName: 'Warm Hug',
    zonePrice: 1499,
    status: 'pending',
    payment: { status: 'pending', amount: 1499 }
  };
  const mismatchOptions = getAvailableUpgradeOptions({
    event: mockEvent,
    registration: mismatchedAttendee
  });
  check(mismatchOptions.hasTierCodeMismatch === true, 'Accurately detected tier code mismatch (HB inquiry in Warm Hug)');
  check(mismatchOptions.currentTierCode === 'HB', 'currentTierCode identified as HB');
  check(mismatchOptions.expectedTierCode === 'WH', 'expectedTierCode identified as WH');
  check(mismatchOptions.currentTier.tierCode === 'WH', 'currentTier.tierCode is WH');
  check(mismatchOptions.upgrades[0].tierCode === 'PL', 'First upgrade option has tierCode PL');
  check(mismatchOptions.upgrades[1].tierCode === 'FL', 'Second upgrade option has tierCode FL');

  console.log('\n--- 2. Testing End-to-End Service Workflows with MongoDB Memory/Atlas ---');

  const mongoUri = env.MONGO_URI;
  let isDbConnected = false;

  try {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 4000 });
    }
    isDbConnected = mongoose.connection.readyState === 1;
  } catch (e) {
    console.warn(`[Test Note] MongoDB connection unavailable for end-to-end integration: ${e.message}`);
  }

  if (isDbConnected) {
    const testRunId = `UPG_TEST_${Date.now()}`;
    const testEventId = `prog-test-upgrade-${Date.now()}`;

    // Create Test Event with Zones
    const testEvent = await Event.create({
      id: testEventId,
      name: 'Upgrade Test Seminar 2026',
      date: '2027-10-25',
      time: '8:30 PM',
      capacity: 500,
      hasZones: true,
      price: 999,
      zones: [
        { id: 'zone-tier-1', name: 'Standard Couple', price: 999, capacity: 50, bookedCouples: 1, bookedInquiryIds: [], gate: 'Gate 1' },
        { id: 'zone-tier-2', name: 'VIP Couple', price: 1499, capacity: 30, bookedCouples: 0, bookedInquiryIds: [], gate: 'Gate 2' },
        { id: 'zone-tier-3', name: 'Diamond VIP Couple', price: 2499, capacity: 20, bookedCouples: 0, bookedInquiryIds: [], gate: 'VIP Gate' }
      ],
      testRunId
    });

    // Test A: Unpaid Registration In-Place Upgrade
    const unpaidInquiryId = `INQ-UNPAID-${Date.now()}`;
    const unpaidReg = await Registration.create({
      inquiryId: unpaidInquiryId,
      husbandName: 'Jaynesh',
      wifeName: 'TestWife',
      surname: 'Shingala',
      phoneNumber: '9876543210',
      programId: testEventId,
      programName: testEvent.name,
      programDate: testEvent.date,
      zoneId: 'zone-tier-1',
      zoneName: 'Standard Couple',
      zonePrice: 999,
      status: 'pending',
      payment: {
        status: 'pending',
        amount: 999,
        razorpayOrderId: 'order_old_stale'
      },
      testRunId
    });

    const unpaidResult = await paymentService.updateUnpaidTier({
      inquiryId: unpaidInquiryId,
      targetZoneId: 'zone-tier-2'
    });

    check(unpaidResult.success === true, 'updateUnpaidTier succeeded');
    check(unpaidResult.amount === 1499, 'unpaid tier amount updated directly to 1499');

    const reloadedUnpaid = await Registration.findOne({ inquiryId: unpaidInquiryId });
    check(reloadedUnpaid.zoneId === 'zone-tier-2', 'Reloaded registration has new zoneId: zone-tier-2');
    check(reloadedUnpaid.payment.amount === 1499, 'Reloaded registration has payment.amount: 1499');
    check(reloadedUnpaid.payment.razorpayOrderId === null, 'Stale order ID cleared to force fresh order creation');

    // Test B: Paid Registration Upgrade Delta Order Creation
    const paidInquiryId = `INQ-PAID-${Date.now()}`;
    const paidReg = await Registration.create({
      inquiryId: paidInquiryId,
      husbandName: 'Amit',
      wifeName: 'Priya',
      surname: 'Patel',
      phoneNumber: '9898989898',
      programId: testEventId,
      programName: testEvent.name,
      programDate: testEvent.date,
      zoneId: 'zone-tier-1',
      zoneName: 'Standard Couple',
      zonePrice: 999,
      gate: 'Gate 1',
      status: 'approved',
      payment: {
        status: 'captured',
        amount: 999,
        paidAt: new Date()
      },
      testRunId
    });

    // Populate initial zone booked on testEvent
    await Event.updateOne(
      { _id: testEvent._id, 'zones.id': 'zone-tier-1' },
      { $inc: { 'zones.$.bookedCouples': 1 }, $addToSet: { 'zones.$.bookedInquiryIds': paidInquiryId } }
    );

    const upgradeOrder = await paymentService.createUpgradeOrder({
      inquiryId: paidInquiryId,
      targetZoneId: 'zone-tier-2'
    });

    check(upgradeOrder.deltaAmount === 500, `Upgrade order created with deltaAmount = ₹${upgradeOrder.deltaAmount}`);
    check(upgradeOrder.amount === 50000, `Razorpay paise amount = 50000 (${upgradeOrder.amount})`);
    check(upgradeOrder.toTier === 'VIP Couple', 'Target tier is VIP Couple');

    // Test C: Payment Verification & Atomic Capacity Swap
    const mockPaymentId = `pay_mock_${Date.now()}`;
    const mockOrderId = upgradeOrder.orderId;

    // Simulate verification
    const verifyResult = await paymentService.verifyUpgradePayment({
      inquiryId: paidInquiryId,
      targetZoneId: 'zone-tier-2',
      razorpay_order_id: mockOrderId,
      razorpay_payment_id: mockPaymentId,
      razorpay_signature: 'test_synthetic_sig'
    });

    check(verifyResult.success === true, 'verifyUpgradePayment succeeded');
    check(verifyResult.totalAmount === 1499, 'Total registration amount updated to 1499');

    // Verify database updates
    const reloadedPaid = await Registration.findOne({ inquiryId: paidInquiryId });
    check(reloadedPaid.zoneId === 'zone-tier-2', 'Registration upgraded to zone-tier-2');
    check(reloadedPaid.upgradeHistory.length === 1, 'upgradeHistory recorded 1 entry');
    check(reloadedPaid.upgradeHistory[0].deltaAmount === 500, 'upgradeHistory deltaAmount is 500');
    check(reloadedPaid.upgradeHistory[0].paymentId === mockPaymentId, 'upgradeHistory has correct paymentId');

    // Verify Payment ledger record
    const ledgerRecord = await Payment.findOne({ paymentId: mockPaymentId });
    check(Boolean(ledgerRecord), 'Payment ledger record created for delta payment');
    check(ledgerRecord?.amount === 500, `Payment ledger has delta amount ₹${ledgerRecord?.amount}`);

    // Verify Zone Capacity Reallocation on Event
    const reloadedEvent = await Event.findById(testEvent._id);
    const oldZone = reloadedEvent.zones.find(z => z.id === 'zone-tier-1');
    const newZone = reloadedEvent.zones.find(z => z.id === 'zone-tier-2');

    check(oldZone.bookedCouples === 1, 'Old zone bookedCouples decremented by 1 (was 2, now 1)');
    check(!oldZone.bookedInquiryIds.includes(paidInquiryId), 'Old zone bookedInquiryIds no longer contains inquiryId');
    check(newZone.bookedCouples === 1, 'New zone bookedCouples incremented to 1');
    check(newZone.bookedInquiryIds.includes(paidInquiryId), 'New zone bookedInquiryIds contains inquiryId');

    // Test D: Idempotency Replay
    const replayResult = await paymentService.verifyUpgradePayment({
      inquiryId: paidInquiryId,
      targetZoneId: 'zone-tier-2',
      razorpay_order_id: mockOrderId,
      razorpay_payment_id: mockPaymentId,
      razorpay_signature: 'test_synthetic_sig'
    });
    check(replayResult.alreadyProcessed === true, 'Repeated verification recognized as alreadyProcessed');

    const eventAfterReplay = await Event.findById(testEvent._id);
    const newZoneAfterReplay = eventAfterReplay.zones.find(z => z.id === 'zone-tier-2');
    check(newZoneAfterReplay.bookedCouples === 1, 'Idempotency verified: new zone bookedCouples remains strictly 1 on replay');

    // Cleanup test artifacts
    // --- 3. Testing Admin / Super Admin Manual Upgrade Workflows ---
    console.log('\n--- 3. Testing Admin / Super Admin Manual Upgrade Workflows ---');

    // Setup an attendee in tier 1
    const adminTestInquiry = `ADM-UPG-${Date.now()}`;
    const testAdminReg = await Registration.create({
      inquiryId: adminTestInquiry,
      programId: testEvent.id,
      programName: testEvent.name,
      husbandName: 'Admin',
      wifeName: 'Tester',
      surname: 'Patel',
      phoneNumber: '9898000002',
      zoneId: 'zone-tier-1',
      zoneName: 'Heartbeat Couple',
      zonePrice: 999,
      status: 'approved',
      payment: {
        provider: 'razorpay',
        status: 'captured',
        amount: 999,
        paidAt: new Date()
      },
      testRunId
    });

    // 3.1: Admin Cash Upgrade
    const adminCashRes = await paymentService.adminUpgradeTier({
      inquiryId: adminTestInquiry,
      targetZoneId: 'zone-tier-2',
      paymentMode: 'cash',
      adminNotes: 'Paid cash at counter desk',
      adminUser: { id: 'admin_user_01', username: 'jaynesh_admin' }
    });

    check(adminCashRes.success === true, 'adminUpgradeTier succeeded for Cash payment');
    check(adminCashRes.deltaAmount === 500, 'admin upgrade calculated deltaAmount of ₹500');
    check(adminCashRes.totalAmount === 1499, 'admin upgrade updated total to ₹1499');

    const reloadedAdminReg = await Registration.findOne({ inquiryId: adminTestInquiry });
    check(reloadedAdminReg.zoneId === 'zone-tier-2', 'Registration zoneId is now zone-tier-2');
    check(reloadedAdminReg.payment.amount === 1499, 'Registration payment.amount is ₹1499');
    check(reloadedAdminReg.upgradeHistory?.length === 1, 'upgradeHistory contains 1 entry');
    check(reloadedAdminReg.upgradeHistory[0].provider === 'admin_cash', 'upgradeHistory provider is admin_cash');
    check(reloadedAdminReg.upgradeHistory[0].adminNotes === 'Paid cash at counter desk', 'upgradeHistory preserves adminNotes');

    const adminPmtRecord = await Payment.findOne({ inquiryId: adminTestInquiry, provider: 'cash' });
    check(Boolean(adminPmtRecord), 'Payment ledger record created for admin cash upgrade');
    check(adminPmtRecord?.amount === 500, 'Payment ledger has ₹500 delta amount');

    // 3.2: Admin Complimentary Waiver (Waive Delta Fee)
    const compUpgradeRes = await paymentService.adminUpgradeTier({
      inquiryId: adminTestInquiry,
      targetZoneId: 'zone-tier-3',
      paymentMode: 'complimentary',
      waiveDelta: true,
      adminNotes: 'VIP guest complimentary upgrade',
      adminUser: { id: 'super_admin_01', username: 'superadmin' }
    });

    check(compUpgradeRes.success === true, 'adminUpgradeTier succeeded for complimentary waiver');
    check(compUpgradeRes.deltaAmount === 0, 'Complimentary waiver has deltaAmount = 0');
    check(compUpgradeRes.zoneId === 'zone-tier-3', 'Registration zoneId upgraded to zone-tier-3');

    const reloadedCompReg = await Registration.findOne({ inquiryId: adminTestInquiry });
    check(reloadedCompReg.upgradeHistory?.length === 2, 'upgradeHistory has 2 entries');
    check(reloadedCompReg.upgradeHistory[1].deltaAmount === 0, 'Second upgrade history record has deltaAmount 0');
    check(reloadedCompReg.upgradeHistory[1].adminNotes === 'VIP guest complimentary upgrade', 'upgradeHistory preserves waiver reason');

    // 3.3: Admin Downgrade Rejection
    try {
      await paymentService.adminUpgradeTier({
        inquiryId: adminTestInquiry,
        targetZoneId: 'zone-tier-1',
        paymentMode: 'cash',
        adminUser: { id: 'admin_user_01' }
      });
      check(false, 'Should have rejected downgrade in admin upgrade');
    } catch (err) {
      check(err.code === 'DOWNGRADE_NOT_ALLOWED', 'adminUpgradeTier strictly rejected downgrade with DOWNGRADE_NOT_ALLOWED');
    }

    console.log('\n--- 4. Testing Auto-Migration of Registration ID and Tier Code Sync ---');

    // 4.1 Create a registration with Heartbeat ID in event with zones
    const testEventZonedId = `test-evt-zoned-${Date.now()}`;
    await Event.create({
      id: testEventZonedId,
      name: 'Mega World Record Seminar',
      date: '2027-10-25',
      time: '1:30 PM',
      capacity: 1000,
      price: 999,
      programDate: new Date('2027-10-25'),
      isMegaEvent: true,
      hasZones: true,
      zones: [
        { id: 'zone-heartbeat', name: 'Heartbeat', price: 999, capacity: 500, bookedCouples: 1, bookedInquiryIds: [], gate: 'Gate C' },
        { id: 'zone-warm-hug', name: 'Warm Hug', price: 1499, capacity: 300, bookedCouples: 0, bookedInquiryIds: [], gate: 'Gate B' },
        { id: 'zone-forever-love', name: 'Forever Love', price: 4999, capacity: 100, bookedCouples: 0, bookedInquiryIds: [], gate: 'VIP Gate' }
      ],
      testRunId
    });

    const initialInquiryId = `EKDL-HB-${Math.floor(1000 + Math.random() * 9000)}`;
    await Registration.create({
      inquiryId: initialInquiryId,
      programId: testEventZonedId,
      programName: 'Mega World Record Seminar',
      programDate: new Date('2027-10-25'),
      husbandName: 'Parth',
      wifeName: 'Honey',
      surname: 'Padhiyar',
      phoneNumber: '9510150735',
      zoneId: 'zone-heartbeat',
      zoneName: 'Heartbeat',
      zonePrice: 999,
      status: 'pending',
      payment: { status: 'pending', amount: 999, provider: 'razorpay' },
      testRunId
    });

    // 4.2 Upgrade unpaid registration from Heartbeat to Warm Hug -> Should migrate ID to EKDL-WH-XXXX
    const unpaidUpgradeRes = await paymentService.updateUnpaidTier({
      inquiryId: initialInquiryId,
      targetZoneId: 'zone-warm-hug'
    });

    check(unpaidUpgradeRes.success === true, 'updateUnpaidTier succeeded');
    check(unpaidUpgradeRes.inquiryId.startsWith('EKDL-WH-'), `Inquiry ID auto-migrated from ${initialInquiryId} to ${unpaidUpgradeRes.inquiryId} with WH prefix`);
    check(unpaidUpgradeRes.previousInquiryId === initialInquiryId, `previousInquiryId safely stored as ${initialInquiryId}`);

    // Verify lookup by previous inquiry ID still finds the registration
    const lookupByOldId = await Registration.findOne({
      $or: [{ inquiryId: initialInquiryId }, { previousInquiryId: initialInquiryId }]
    });
    check(lookupByOldId !== null, `Registration successfully resolved using old ID ${initialInquiryId}`);
    check(lookupByOldId.inquiryId === unpaidUpgradeRes.inquiryId, 'Resolved doc has new inquiryId');

    // 4.3 Mismatched Registration: Simulate EKDL-HB-0094 assigned to Warm Hug (user's real case)
    const mismatchedInquiry = `EKDL-HB-${Math.floor(1000 + Math.random() * 9000)}`;
    await Registration.create({
      inquiryId: mismatchedInquiry,
      programId: testEventZonedId,
      programName: 'Mega World Record Seminar',
      programDate: new Date('2027-10-25'),
      husbandName: 'Parth',
      wifeName: 'Honey',
      surname: 'Padhiyar',
      phoneNumber: '9510150735',
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      zonePrice: 1499,
      status: 'pending',
      payment: { status: 'pending', amount: 1499, provider: 'razorpay' },
      testRunId
    });

    // Check upgrade options flags mismatch
    const optionsWithMismatch = await paymentService.getUpgradeOptions({ inquiryId: mismatchedInquiry });
    check(optionsWithMismatch.hasTierCodeMismatch === true, 'getUpgradeOptions accurately detected tier code mismatch (HB vs WH)');
    check(optionsWithMismatch.currentTierCode === 'HB', 'currentTierCode is HB');
    check(optionsWithMismatch.expectedTierCode === 'WH', 'expectedTierCode is WH');

    // Call syncTierInquiryId to reconcile
    const syncRes = await paymentService.syncTierInquiryId({
      inquiryId: mismatchedInquiry,
      adminUser: { id: 'admin1', username: 'admin' }
    });

    check(syncRes.success === true, 'syncTierInquiryId succeeded');
    check(syncRes.migrated === true, 'syncTierInquiryId migrated flag is true');
    check(syncRes.newInquiryId.startsWith('EKDL-WH-'), `Mismatched ID migrated to ${syncRes.newInquiryId}`);
    check(syncRes.previousInquiryId === mismatchedInquiry, `previousInquiryId recorded as ${mismatchedInquiry}`);

    // Repeated call should report alreadySynced
    const secondSyncRes = await paymentService.syncTierInquiryId({
      inquiryId: syncRes.newInquiryId,
      adminUser: { id: 'admin1' }
    });
    check(secondSyncRes.alreadySynced === true, 'Subsequent sync reports alreadySynced: true');

    // 4.4 Dynamic Zone Housefull Hydration & Checkout Rejection Test
    console.log('\n--- 5. Testing Dynamic Zone Housefull Hydration & Payment Rejection ---');
    const dynEventId = `prog-dyn-zone-${Date.now()}`;
    const dynSlug = `dyn-zone-${Date.now()}`;
    await Event.create({
      id: dynEventId,
      name: 'Dynamic Zone Test Event',
      slug: dynSlug,
      date: '2026-12-20',
      capacity: 10,
      hasZones: true,
      price: 1500,
      isPaymentEnabled: true,
      status: 'upcoming',
      zones: [
        { id: 'zone-warm-hug', name: 'Warm Hug', price: 1500, capacity: 2, bookedCouples: 1 }, // intentionally stale 1 vs 2 live
        { id: 'zone-pure-love', name: 'Pure Love', price: 3000, capacity: 5, bookedCouples: 0 }
      ],
      testRunId
    });
    await Registration.create([
      {
        inquiryId: `DYNT-${Date.now()}-1`,
        programId: dynEventId,
        programName: 'Dynamic Zone Test Event',
        programDate: '2026-12-20',
        husbandName: 'A1',
        wifeName: 'B1',
        surname: 'Test',
        phoneNumber: '9000000101',
        zoneId: 'zone-warm-hug',
        zoneName: 'Warm Hug',
        zonePrice: 1500,
        status: 'approved',
        payment: { status: 'captured', amount: 1500, provider: 'razorpay' },
        testRunId
      },
      {
        inquiryId: `DYNT-${Date.now()}-2`,
        programId: dynEventId,
        programName: 'Dynamic Zone Test Event',
        programDate: '2026-12-20',
        husbandName: 'A2',
        wifeName: 'B2',
        surname: 'Test',
        phoneNumber: '9000000102',
        zoneId: 'zone-warm-hug',
        zoneName: 'Warm Hug',
        zonePrice: 1500,
        status: 'approved',
        payment: { status: 'captured', amount: 1500, provider: 'razorpay' },
        testRunId
      }
    ]);
    const dynPendingId = `DYNT-${Date.now()}-P`;
    await Registration.create({
      inquiryId: dynPendingId,
      programId: dynEventId,
      programName: 'Dynamic Zone Test Event',
      programDate: '2026-12-20',
      husbandName: 'Pending',
      wifeName: 'Couple',
      surname: 'Test',
      phoneNumber: '9000000103',
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      zonePrice: 1500,
      status: 'pending',
      payment: { status: 'pending', amount: 1500, provider: 'razorpay' },
      testRunId
    });

    eventService.invalidateCache();
    const hydratedSlugEvent = await eventService.getEventBySlug(dynSlug);
    const hydratedWh = hydratedSlugEvent?.zones?.find(z => z.id === 'zone-warm-hug');
    const hydratedPl = hydratedSlugEvent?.zones?.find(z => z.id === 'zone-pure-love');
    check(hydratedWh?.bookedCouples === 2 && hydratedWh?.isHousefull === true && hydratedWh?.remainingSeats === 0,
      `Hydrated Warm Hug dynamically housefull (${hydratedWh?.bookedCouples}/${hydratedWh?.capacity})`);
    check(hydratedPl?.isHousefull === false && hydratedPl?.remainingSeats === 5,
      `Hydrated Pure Love still open (remaining=${hydratedPl?.remainingSeats})`);
    check(hydratedSlugEvent?.isHousefull === false, 'Event overall stays open when one tier remains available');

    let fullBlocked = false;
    try {
      await paymentService.createCheckoutOrder({ inquiryId: dynPendingId, zoneId: 'zone-warm-hug' });
    } catch (e) {
      fullBlocked = e.code === 'ZONE_FULL' || e.code === 'ZONE_HOUSEFULL';
    }
    check(fullBlocked === true, 'createCheckoutOrder blocks payment when selected zone is dynamically housefull');

    // Simulate admin adding new seats to Warm Hug (capacity 2 -> 5): housefull auto-disables dynamically
    await Event.updateOne(
      { id: dynEventId, 'zones.id': 'zone-warm-hug' },
      { $set: { 'zones.$.capacity': 5, 'zones.$.isHousefull': false, 'zones.$.status': '' } }
    );
    eventService.invalidateCache();
    const reopenedEvent = await eventService.getEventBySlug(dynSlug);
    const reopenedWh = reopenedEvent?.zones?.find(z => z.id === 'zone-warm-hug');
    check(reopenedWh?.isHousefull === false && reopenedWh?.remainingSeats === 3,
      `Increasing Warm Hug capacity auto-clears housefull (booked=${reopenedWh?.bookedCouples}/cap=${reopenedWh?.capacity}, remaining=${reopenedWh?.remainingSeats})`);

    await Event.deleteMany({ testRunId });
    await Registration.deleteMany({ testRunId });
    await Payment.deleteMany({ paymentId: mockPaymentId });
    await Payment.deleteMany({ inquiryId: adminTestInquiry });
  }

  console.log(`\n==============================================`);
  console.log(`Results: ${testsPassed} passed, ${testsFailed} failed`);
  console.log(`==============================================\n`);

  if (testsFailed > 0) {
    process.exit(1);
  }
}

runTests().then(() => {
  if (mongoose.connection.readyState !== 0) {
    mongoose.disconnect();
  }
}).catch(err => {
  console.error('Unhandled test failure:', err);
  process.exit(1);
});
