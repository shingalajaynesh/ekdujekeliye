import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { getOct25Database } from '../src/db/megaEventDb.js';
import { registrationService } from '../src/modules/registrations/registration.service.js';
import { PaymentService } from '../src/modules/payments/payment.service.js';
import { assertSafeTestEnvironment, createTestRunContext } from '../tests/helpers/testSafetyGuard.js';

async function runIsolationTest() {
  console.log('====================================================');
  console.log('[Test] Running 25 October Mega Event Isolation Verification');
  console.log('====================================================');

  // Safety Gate: Refuse execution if not pointing to an isolated, disposable test database
  assertSafeTestEnvironment({
    uri: env.MONGO_URI,
    databaseName: env.OCT25_DB_NAME,
    requireSafeFlag: true
  });

  const testContext = createTestRunContext('MEGA_ISOLATION');
  let oct25Db = null;
  const runOwnedEventId = `test-evt-iso-${testContext.runId}`.toLowerCase();
  const runOwnedSlug = `test-slug-iso-${testContext.runId}`.toLowerCase();
  let regResult = null;
  let mockPaymentId = null;
  let mockOrderId = null;

  try {
    await mongoose.connect(env.MONGO_URI, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 15000,
      family: 4
    });

    oct25Db = getOct25Database();

    // 1. Create a dedicated run-owned test event in ekdujekeliye_oct25
    // Zero mutations to any static or production-shaped event
    const testEventDoc = await oct25Db.Event.create({
      id: runOwnedEventId,
      slug: runOwnedSlug,
      name: `Test Mega Event ${testContext.runId}`,
      date: '25/10/2026',
      time: '8:30 PM',
      city: 'Surat',
      venue: 'Test Venue',
      capacity: 100,
      hasZones: true,
      isMegaEvent: true,
      targetDatabase: 'ekdujekeliye_oct25',
      razorpayAccount: 'oct25',
      paymentAccount: 'oct25',
      zones: [
        {
          id: 'zone-forever-love',
          name: 'Forever Love',
          price: 4999,
          capacity: 50,
          bookedCouples: 0
        }
      ],
      testRunId: testContext.runId
    });

    console.log('✅ Created run-owned isolated test event in ekdujekeliye_oct25:');
    console.log(`   ID: ${testEventDoc.id}, Slug: ${testEventDoc.slug}`);
    console.log(`   Zone: Forever Love, Initial bookedCouples: 0`);

    // 2. Create registration for the run-owned event via application service
    const testPhone = '999' + String(Date.now()).slice(-7);
    console.log('\n[Test] Creating registration for run-owned event via registrationService...');

    regResult = await registrationService.createRegistration({
      husbandName: `Aarav_${testContext.runId}`,
      wifeName: 'Ananya',
      surname: 'Sharma',
      phoneNumber: testPhone,
      programId: runOwnedSlug,
      zoneId: 'zone-forever-love',
      whatsappOptIn: true,
      testRunId: testContext.runId
    }, { allowIsolatedTest: true, testRunId: testContext.runId });

    // Tag the registration document immediately with testRunId for cleanup containment
    await oct25Db.Registration.updateOne(
      { inquiryId: regResult.inquiryId },
      { $set: { testRunId: testContext.runId } }
    );

    console.log('✅ Registration created successfully:');
    console.log(`   Inquiry ID: ${regResult.inquiryId}`);
    console.log(`   Selected Zone: ${regResult.zoneName} (${regResult.zoneId})`);
    console.log(`   Enforced Amount: ₹${regResult.amount} (Expected ₹4999)`);

    if (regResult.amount !== 4999) {
      throw new Error(`Amount mismatch: expected 4999, got ${regResult.amount}`);
    }

    // 3. Verify record was written to ekdujekeliye_oct25 and NOT to primary
    const savedInOct25 = await oct25Db.Registration.findOne({ inquiryId: regResult.inquiryId }).lean();
    if (!savedInOct25) {
      throw new Error('Registration was NOT found in ekdujekeliye_oct25!');
    }
    console.log('✅ Verified registration physically exists in ekdujekeliye_oct25.');

    const savedInPrimary = await mongoose.connection.collection('submission').findOne({ inquiryId: regResult.inquiryId });
    if (savedInPrimary) {
      throw new Error('CRITICAL FAILURE: Registration leaked into primary database!');
    }
    console.log('✅ Verified zero leakage into primary database (ekdujekeliye)!');

    // 4. Test Payment Finalization Workflow (Application Logic, not manual updates)
    console.log('\n[Test] Exercising application payment finalization & durable outbox...');
    const paymentService = new PaymentService();
    mockPaymentId = `pay_iso_${testContext.runId}`;
    mockOrderId = `order_iso_${testContext.runId}`;

    await oct25Db.Registration.updateOne(
      { inquiryId: regResult.inquiryId },
      {
        $set: {
          'payment.razorpayOrderId': mockOrderId,
          'payment.amount': 4999
        }
      }
    );

    const submissionDoc = await oct25Db.Registration.findOne({ inquiryId: regResult.inquiryId });

    // Execute application finalization through durable reconciliation
    const finalized = await paymentService.reconcilePaymentFinalization({
      submission: submissionDoc,
      eventObj: testEventDoc,
      isOct25: true,
      paymentId: mockPaymentId,
      orderId: mockOrderId,
      amount: 4999,
      triggerSource: 'isolation_test'
    });

    console.log('✅ Finalization executed via PaymentService:');
    console.log(`   Finalization State: ${finalized.finalization?.state}`);
    console.log(`   Capacity Incremented: ${finalized.finalization?.capacityIncremented}`);
    console.log(`   Ledger Recorded: ${finalized.finalization?.ledgerRecorded}`);

    if (finalized.finalization?.state !== 'COMPLETE') {
      throw new Error(`Expected finalization state COMPLETE, received ${finalized.finalization?.state}`);
    }
    if (!finalized.finalization?.capacityIncremented) {
      throw new Error('Expected capacityIncremented flag to be true.');
    }

    // Verify application atomically incremented the zone's bookedCouples
    const reloadedEvent = await oct25Db.Event.findOne({ id: runOwnedEventId }).lean();
    const zoneBooked = reloadedEvent.zones.find(z => z.id === 'zone-forever-love')?.bookedCouples || 0;
    console.log(`✅ Zone bookedCouples updated by application: 0 -> ${zoneBooked}`);
    if (zoneBooked !== 1) {
      throw new Error(`Expected zone bookedCouples to be 1, found ${zoneBooked}`);
    }

    // Verify Payment ledger record in ekdujekeliye_oct25
    const ledgerRecord = await oct25Db.Payment.findOne({ paymentId: mockPaymentId }).lean();
    if (!ledgerRecord) {
      throw new Error('Payment ledger record was not persisted to ekdujekeliye_oct25!');
    }
    console.log('✅ Payment ledger entry verified in ekdujekeliye_oct25.');

    // 5. Test Finalization Idempotency: Re-running must NOT double-increment capacity
    console.log('\n[Test] Testing finalization idempotency replay...');
    await paymentService.reconcilePaymentFinalization({
      submission: finalized,
      eventObj: reloadedEvent,
      isOct25: true,
      paymentId: mockPaymentId,
      orderId: mockOrderId,
      amount: 4999,
      triggerSource: 'isolation_test_replay'
    });

    const eventAfterReplay = await oct25Db.Event.findOne({ id: runOwnedEventId }).lean();
    const zoneBookedAfterReplay = eventAfterReplay.zones.find(z => z.id === 'zone-forever-love')?.bookedCouples || 0;
    if (zoneBookedAfterReplay !== 1) {
      throw new Error(`Idempotency failure: zone bookedCouples changed to ${zoneBookedAfterReplay} on replay!`);
    }
    console.log(`✅ Idempotency verified: zone bookedCouples remains strictly 1 on replay.`);

  } finally {
    // Guaranteed run-scoped cleanup: removes documents by testRunId AND exact run IDs
    if (oct25Db) {
      const scope = testContext.scopeQuery('testRunId');
      const evDel = await oct25Db.Event.deleteMany({
        $or: [
          scope,
          ...(runOwnedEventId ? [{ id: runOwnedEventId }] : [])
        ]
      });
      const rgDel = await oct25Db.Registration.deleteMany({
        $or: [
          scope,
          ...(regResult?.inquiryId ? [{ inquiryId: regResult.inquiryId }] : [])
        ]
      });
      const pmDel = await oct25Db.Payment.deleteMany({
        $or: [
          scope,
          ...(mockPaymentId ? [{ paymentId: mockPaymentId }] : []),
          { inquiryId: { $regex: testContext.runId } }
        ]
      });
      console.log(`[Cleanup] Deleted ${evDel.deletedCount} events, ${rgDel.deletedCount} registrations, ${pmDel.deletedCount} payments.`);
      if (evDel.deletedCount < 1 || rgDel.deletedCount < 1) {
        throw new Error(`Isolation test cleanup assertion failed: expected >= 1 event and >= 1 registration deleted, got ${evDel.deletedCount} events and ${rgDel.deletedCount} registrations`);
      }
      console.log('✅ Run-scoped cleanup completed successfully (deletion counts verified >= 1).');
    }
    await mongoose.disconnect();
  }

  console.log('\n====================================================');
  console.log('🎉 ALL ISOLATION & APPLICATION TESTS PASSED SAFELY!');
  console.log('====================================================');
}

runIsolationTest().catch(err => {
  console.error('[Isolation Test Error]:', err);
  process.exit(1);
});
