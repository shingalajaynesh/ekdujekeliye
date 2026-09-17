/**
 * Phase 0 Test Suite: Payment & Webhook Idempotency & Concurrency Verification
 */

import assert from 'assert';
import mongoose from 'mongoose';
import crypto from 'crypto';
import { env } from '../src/config/env.js';
import { assertSafeTestEnvironment, createTestRunContext } from './helpers/testSafetyGuard.js';
import { Registration } from '../src/models/Registration.js';
import { Event } from '../src/models/Event.js';
import { Payment } from '../src/models/Payment.js';
import { WebhookEvent } from '../src/models/WebhookEvent.js';
import { paymentService } from '../src/modules/payments/payment.service.js';
import { verifyWebhookSignature } from '../src/integrations/razorpay/razorpay.service.js';

async function runPaymentIdempotencyTests() {
  console.log('=== RUNNING PHASE 0: PAYMENT & WEBHOOK IDEMPOTENCY TESTS ===\n');
  let passed = 0;
  let failed = 0;

  function check(condition, desc) {
    if (condition) {
      console.log(`  ✓ ${desc}`);
      passed++;
    } else {
      console.error(`  ✗ ${desc}`);
      failed++;
    }
  }

  assertSafeTestEnvironment({
    uri: env.MONGO_URI,
    databaseName: env.DATABASE_NAME,
    requireSafeFlag: false
  });

  await mongoose.connect(env.MONGO_URI);

  const ctx = createTestRunContext('IDEMP');
  const testInquiryId = `CPL-IDEMP-${Date.now()}`;
  const testOrderId = `order_test_${Date.now()}`;
  const testPaymentId = `pay_test_${Date.now()}`;
  const testEventId = `prog-test-idemp-${Date.now()}`;

  const testInquiryId2 = `CPL-RACE-${Date.now()}`;
  const testOrderId2 = `order_race_${Date.now()}`;
  const testPaymentId2 = `pay_race_${Date.now()}`;
  const testEventId2 = `prog-race-${Date.now()}`;

  const testInquiryId3 = `CPL-ORD-${Date.now()}`;
  const testOrderId3 = `order_reuse_${Date.now()}`;

  const testInquiryId4 = `CPL-PARTIAL-${Date.now()}`;
  const testOrderId4 = `order_partial_${Date.now()}`;
  const testPaymentId4 = `pay_partial_${Date.now()}`;

  try {
    // Setup test event 1 with zones and tracked capacity
    const testEvent = await Event.create({
      id: testEventId,
      name: 'Test Idempotency Event',
      slug: `test-idemp-${Date.now()}`,
      date: '2026-11-20',
      price: 1500,
      capacity: 50,
      bookingsCount: 0,
      hasZones: true,
      zones: [
        {
          id: 'zone-test-idemp',
          name: 'Test Zone',
          price: 2500,
          capacity: 25,
          bookedCouples: 0
        }
      ],
      targetDatabase: 'primary',
      status: 'upcoming',
      isRegistrationOpen: true,
      isPaymentEnabled: true
    });

    // Create a pending registration for this test
    const testRegistration = await Registration.create({
      inquiryId: testInquiryId,
      customerToken: `tok_${Date.now()}`,
      husbandName: 'Kavya',
      wifeName: 'Rohan',
      surname: 'Mehta',
      phoneNumber: '918320594829',
      programId: testEvent.id,
      programDate: testEvent.date,
      zoneId: 'zone-test-idemp',
      zoneName: 'Test Zone',
      zonePrice: 2500,
      status: 'pending',
      payment: {
        provider: 'razorpay',
        status: 'pending',
        amount: 2500,
        currency: 'INR',
        razorpayOrderId: testOrderId
      }
    });

    // -------------------------------------------------------------
    // 1. Signature Verification Safety (Rejection of tampered payloads)
    // -------------------------------------------------------------
    console.log('--- Signature Verification Guard ---');

    const rawPayload = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: testPaymentId } } } });
    const invalidSignature = 'tampered_signature_hex_0000';

    const isSigValid = verifyWebhookSignature({ rawBody: rawPayload, signature: invalidSignature });
    check(isSigValid === false, 'Invalid webhook signature is safely rejected');

    // -------------------------------------------------------------
    // 2. Strict Order-Inquiry Consistency Check
    // -------------------------------------------------------------
    console.log('\n--- Order-Inquiry Consistency Binding ---');

    let orderMismatchCaught = false;
    try {
      await paymentService.verifyPaymentSignature({
        razorpay_order_id: testOrderId,
        razorpay_payment_id: testPaymentId,
        razorpay_signature: 'dummy_sig',
        inquiryId: 'CPL-WRONG-INQUIRY'
      });
    } catch (err) {
      if (err.message.includes('does not belong to inquiry')) {
        orderMismatchCaught = true;
      }
    }
    check(orderMismatchCaught, 'Mismatched inquiryId for a valid order is strictly rejected');

    let missingOrderCaught = false;
    try {
      await paymentService.verifyPaymentSignature({
        razorpay_payment_id: testPaymentId,
        razorpay_signature: 'dummy_sig',
        inquiryId: testInquiryId
      });
    } catch (err) {
      if (err.message.includes('razorpayOrderId is required')) {
        missingOrderCaught = true;
      }
    }
    check(missingOrderCaught, 'Verification attempt without razorpayOrderId is rejected');

    // -------------------------------------------------------------
    // 3. Webhook First Capture Finalization
    // -------------------------------------------------------------
    console.log('\n--- Webhook First Finalization ---');

    const webhookRes1 = await paymentService.finalizeWebhookPayment({
      eventId: `evt_hook_${Date.now()}`,
      orderId: testOrderId,
      paymentId: testPaymentId,
      amount: 250000,
      inquiryId: testInquiryId,
      rawPayload
    });

    check(webhookRes1.status === 'captured', 'First webhook successfully transitions registration to captured');

    const regAfterHook1 = await Registration.findOne({ inquiryId: testInquiryId }).lean();
    check(regAfterHook1.status === 'approved', 'Registration status is approved');
    check(regAfterHook1.payment?.status === 'captured', 'Payment status is captured');
    check(regAfterHook1.payment?.razorpayPaymentId === testPaymentId, 'Payment record references paymentId');

    const eventAfterHook1 = await Event.findOne({ id: testEventId }).lean();
    const zoneAfterHook1 = eventAfterHook1.zones.find(z => z.id === 'zone-test-idemp');
    check(zoneAfterHook1.bookedCouples === 1, 'Zone bookedCouples was incremented to exactly 1');
    check(eventAfterHook1.bookingsCount === 1, 'Event bookingsCount was incremented to exactly 1');

    // -------------------------------------------------------------
    // 4. Webhook Replay (Duplicate Delivery) Idempotency
    // -------------------------------------------------------------
    console.log('\n--- Webhook Replay Idempotency ---');

    const webhookRes2 = await paymentService.finalizeWebhookPayment({
      eventId: `evt_hook_duplicate_${Date.now()}`,
      orderId: testOrderId,
      paymentId: testPaymentId,
      amount: 250000,
      inquiryId: testInquiryId,
      rawPayload
    });

    check(webhookRes2.status === 'already_processed', 'Replayed webhook returns already_processed');

    const eventAfterReplay = await Event.findOne({ id: testEventId }).lean();
    const zoneAfterReplay = eventAfterReplay.zones.find(z => z.id === 'zone-test-idemp');
    check(zoneAfterReplay.bookedCouples === 1, 'Zone bookedCouples remained exactly 1 (no duplicate increment)');
    check(eventAfterReplay.bookingsCount === 1, 'Event bookingsCount remained exactly 1 (no duplicate increment)');

    // -------------------------------------------------------------
    // 5. VerifyPayment Called on Already Captured Record
    // -------------------------------------------------------------
    console.log('\n--- VerifyPayment Idempotency on Already Captured Record ---');

    // Replay verifyPayment with valid cryptographic HMAC signature
    const validCheckoutSig = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${testOrderId}|${testPaymentId}`)
      .digest('hex');

    const verifyReplay = await paymentService.verifyPayment({
      inquiryId: testInquiryId,
      razorpay_order_id: testOrderId,
      razorpay_payment_id: testPaymentId,
      razorpay_signature: validCheckoutSig
    });

    check(verifyReplay && verifyReplay.status === 'approved', 'verifyPayment on already-captured record returns approved registration idempotently');

    const eventAfterVerifyReplay = await Event.findOne({ id: testEventId }).lean();
    const zoneAfterVerifyReplay = eventAfterVerifyReplay.zones.find(z => z.id === 'zone-test-idemp');
    check(zoneAfterVerifyReplay.bookedCouples === 1, 'Zone bookedCouples remained exactly 1 after verify replay');

    // -------------------------------------------------------------
    // 6. Webhook Amount Mismatch Rejection
    // -------------------------------------------------------------
    console.log('\n--- Webhook Amount Mismatch Rejection ---');

    let amountMismatchCaught = false;
    try {
      await paymentService.finalizeWebhookPayment({
        eventId: `evt_mismatch_${Date.now()}`,
        orderId: testOrderId,
        paymentId: `pay_diff_${Date.now()}`,
        amount: 99999, // Mismatched paise
        inquiryId: testInquiryId,
        rawPayload
      });
    } catch (err) {
      if (err.message.includes('amount mismatch')) {
        amountMismatchCaught = true;
      }
    }
    check(amountMismatchCaught, 'Webhook with mismatched amount is rejected');

    // -------------------------------------------------------------
    // 7. Concurrent Race Condition Safety (Atomic Transition Verification)
    // -------------------------------------------------------------
    console.log('\n--- Concurrent Race Condition Safety ---');

    const testEvent2 = await Event.create({
      id: testEventId2,
      name: 'Test Race Event',
      slug: `test-race-${Date.now()}`,
      date: '2026-12-15',
      price: 3000,
      capacity: 50,
      bookingsCount: 0,
      hasZones: true,
      zones: [
        {
          id: 'zone-test-race',
          name: 'Race Zone',
          price: 3000,
          capacity: 30,
          bookedCouples: 0
        }
      ],
      targetDatabase: 'primary',
      status: 'upcoming',
      isRegistrationOpen: true,
      isPaymentEnabled: true
    });

    const testRegistration2 = await Registration.create({
      inquiryId: testInquiryId2,
      customerToken: `tok_race_${Date.now()}`,
      husbandName: 'Aman',
      wifeName: 'Priya',
      surname: 'Patel',
      phoneNumber: '919876543210',
      programId: testEvent2.id,
      programDate: testEvent2.date,
      zoneId: 'zone-test-race',
      zoneName: 'Race Zone',
      zonePrice: 3000,
      status: 'pending',
      payment: {
        provider: 'razorpay',
        status: 'pending',
        amount: 3000,
        currency: 'INR',
        razorpayOrderId: testOrderId2
      }
    });

    // Fire two competing webhook handlers at the exact same instant
    const [raceRes1, raceRes2] = await Promise.all([
      paymentService.finalizeWebhookPayment({
        eventId: `evt_race_A_${Date.now()}`,
        orderId: testOrderId2,
        paymentId: testPaymentId2,
        amount: 300000,
        inquiryId: testInquiryId2,
        rawPayload
      }),
      paymentService.finalizeWebhookPayment({
        eventId: `evt_race_B_${Date.now()}`,
        orderId: testOrderId2,
        paymentId: testPaymentId2,
        amount: 300000,
        inquiryId: testInquiryId2,
        rawPayload
      })
    ]);

    const eventAfterRace = await Event.findOne({ id: testEventId2 }).lean();
    const zoneAfterRace = eventAfterRace.zones.find(z => z.id === 'zone-test-race');

    check(
      zoneAfterRace.bookedCouples === 1,
      `Concurrent webhooks incremented zone bookedCouples exactly once (bookedCouples = ${zoneAfterRace.bookedCouples})`
    );
    check(
      eventAfterRace.bookingsCount === 1,
      `Concurrent webhooks incremented event bookingsCount exactly once (bookingsCount = ${eventAfterRace.bookingsCount})`
    );

    // -------------------------------------------------------------
    // 8. Order Creation Idempotency (Reuses Existing Order)
    // -------------------------------------------------------------
    console.log('\n--- Order Creation Idempotency ---');

    await Registration.create({
      inquiryId: testInquiryId3,
      customerToken: `tok_ord_${Date.now()}`,
      husbandName: 'Karan',
      wifeName: 'Neha',
      surname: 'Shah',
      phoneNumber: '919876543211',
      programId: testEvent.id,
      programDate: testEvent.date,
      zoneId: 'zone-test-idemp',
      zoneName: 'Test Zone',
      zonePrice: 2500,
      status: 'pending',
      payment: {
        provider: 'razorpay',
        status: 'pending',
        amount: 2500,
        currency: 'INR',
        razorpayOrderId: testOrderId3
      }
    });

    const orderRes1 = await paymentService.createCheckoutOrder({ inquiryId: testInquiryId3 });
    check(orderRes1.orderId === testOrderId3, `createCheckoutOrder reuses existing order ID (${orderRes1.orderId})`);

    const orderRes2 = await paymentService.createCheckoutOrder({ inquiryId: testInquiryId3 });
    check(orderRes2.orderId === testOrderId3, 'Repeated call returned identical order without creating duplicate');

    // -------------------------------------------------------------
    // 9. Durable Outbox & Partial Finalization Resumption
    // -------------------------------------------------------------
    console.log('\n--- Partial Finalization Resumption ---');

    // Create a registration simulated in PARTIAL state (e.g. crashed after core capture)
    const partialReg = await Registration.create({
      inquiryId: testInquiryId4,
      customerToken: `tok_partial_${Date.now()}`,
      husbandName: 'Vikram',
      wifeName: 'Sunita',
      surname: 'Joshi',
      phoneNumber: '919876543212',
      programId: testEvent.id,
      programDate: testEvent.date,
      zoneId: 'zone-test-idemp',
      zoneName: 'Test Zone',
      zonePrice: 2500,
      status: 'approved',
      payment: {
        provider: 'razorpay',
        status: 'captured',
        amount: 2500,
        currency: 'INR',
        razorpayOrderId: testOrderId4,
        razorpayPaymentId: testPaymentId4
      },
      finalization: {
        state: 'PARTIAL',
        capacityIncremented: true, // Already incremented before crash
        ledgerRecorded: false,     // Ledger was NOT written before crash
        passIssued: false,         // Pass was NOT issued before crash
        notificationQueued: false, // WhatsApp was NOT sent before crash
        attempts: 1,
        lastError: 'Simulated crash before ledger write'
      }
    });

    // Reconcile the partial registration
    const reconciled = await paymentService.reconcilePaymentFinalization({
      submission: partialReg,
      eventObj: testEvent,
      isOct25: false,
      paymentId: testPaymentId4,
      orderId: testOrderId4,
      amount: 2500,
      triggerSource: 'reconciliation_test'
    });

    check(reconciled.finalization?.state === 'COMPLETE', 'Partial registration successfully resumed and marked COMPLETE');
    check(reconciled.finalization?.ledgerRecorded === true, 'Missing payment ledger was repaired');

    const ledgerCheck = await Payment.findOne({ paymentId: testPaymentId4 }).lean();
    check(ledgerCheck !== null, 'Payment ledger entry physically exists in database');

    const eventCheck = await Event.findOne({ id: testEventId }).lean();
    const zoneCheck = eventCheck.zones.find(z => z.id === 'zone-test-idemp');
    check(
      zoneCheck.bookedCouples === 1,
      `Zone bookedCouples was NOT double-incremented on partial resumption (bookedCouples = ${zoneCheck.bookedCouples})`
    );

    // -------------------------------------------------------------
    // 10. Verification Rejects Invalid Signature (No HMAC Bypass)
    // -------------------------------------------------------------
    console.log('\n--- Signature Bypass Rejection ---');
    const testInquiryId5 = `CPL-SIG-${Date.now()}`;
    const testOrderId5 = `order_sig_${Date.now()}`;
    const testPaymentId5 = `pay_sig_${Date.now()}`;

    await Registration.create({
      inquiryId: testInquiryId5,
      customerToken: `tok_sig_${Date.now()}`,
      husbandName: 'Kunal',
      wifeName: 'Simran',
      surname: 'Verma',
      phoneNumber: '919876543213',
      programId: testEvent.id,
      programDate: testEvent.date,
      zoneId: 'zone-test-idemp',
      zoneName: 'Test Zone',
      zonePrice: 2500,
      status: 'pending',
      payment: {
        provider: 'razorpay',
        status: 'pending',
        amount: 2500,
        currency: 'INR',
        razorpayOrderId: testOrderId5
      }
    });

    let sigRejected = false;
    try {
      await paymentService.verifyPaymentSignature({
        orderId: testOrderId5,
        paymentId: testPaymentId5,
        signature: 'invalid_client_signature_abc123'
      });
    } catch (sigErr) {
      sigRejected = sigErr.message.includes('Invalid Razorpay cryptographic payment signature') ||
                    sigErr.message.includes('Authoritative Razorpay payment verification failed');
    }
    check(sigRejected, 'verifyPaymentSignature strictly rejects invalid client signature (no bypass)');

    // -------------------------------------------------------------
    // 11. Automated Reconciliation Worker with Distributed Leasing
    // -------------------------------------------------------------
    console.log('\n--- Background Reconciliation Worker ---');
    const workerResult = await paymentService.reconcilePendingFinalizations({ limit: 10 });
    check(typeof workerResult.reconciled === 'number', `Reconciliation worker executed safely (reconciled = ${workerResult.reconciled})`);

  } finally {
    // Bounded cleanup strictly limited to this test run's records
    await Registration.deleteMany({ inquiryId: { $in: [testInquiryId, testInquiryId2, testInquiryId3, testInquiryId4, 'CPL-SIG'] } });
    await Registration.deleteMany({ inquiryId: { $regex: 'CPL-SIG' } });
    await Event.deleteMany({ id: { $in: [testEventId, testEventId2] } });
    await Payment.deleteMany({ paymentId: { $in: [testPaymentId, testPaymentId2, testPaymentId4] } });
    await WebhookEvent.deleteMany({ 'payloadSummary.inquiryId': { $in: [testInquiryId, testInquiryId2, testInquiryId3, testInquiryId4] } });
    await mongoose.disconnect();
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

runPaymentIdempotencyTests().catch(err => {
  console.error('[Idempotency Test Error]:', err);
  process.exit(1);
});
