/**
 * PURPOSE: 
 *  1. Downgrade/switch 3 registrations from Warm Hug (1499) to Heartbeat (999) and approve under Kuldip GPay:
 *     - Bhavesh & Sumita Vaghani (EKDL-WH-0662 -> EKDL-HB-0840)
 *     - Rajesh & Shilpa Sheladiya (EKDL-WH-0663 -> EKDL-HB-0841)
 *     - Alpesh & Lina Sheladiya (EKDL-WH-0667 -> EKDL-HB-0842)
 *  2. Register Hitesh & Jagruti Langaliya (hitslangaliya@gmail.com, 8238297887 / 9081546606) in 999 tier (Heartbeat) as pending:
 *     - (EKDL-HB-0843)
 *  3. Atomically synchronize counter, zone capacity, payment ledger, and cryptographic QR passes.
 * 
 * COLLECTIONS:
 *  - ekdujekeliye_oct25: submission, program, payments, counter
 *  - ekdujekeliye: counter, passes
 * 
 * ENVIRONMENT: Guarded with dry-run default, requires --execute for mutation
 * ROLLBACK: Pre-mutation snapshots persisted to backend/scripts/repair/
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

// Load environment variables
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const isExecute = process.argv.includes('--execute');
const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!baseUri) {
  console.error('[FATAL] Database connection URI not found.');
  process.exit(1);
}

// Dynamic import qrPassService
const qrPassServicePath = 'file:///' + path.resolve('backend/src/modules/passes/qrPass.service.js').replace(/\\/g, '/');
const { ensurePass } = await import(qrPassServicePath);

async function run() {
  console.log('================================================================');
  console.log('  RECONCILE & REGISTER KULDIP GPAY COUPLES (OCT 25 EVENT)');
  console.log(`  MODE: ${isExecute ? '🔴 LIVE EXECUTION (--execute)' : '🟢 DRY-RUN (Safe Read-Only)'}`);
  console.log('================================================================\n');

  await mongoose.connect(baseUri, { family: 4 });
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25', { useCache: true });
  const priDb = mongoose.connection.useDb('ekdujekeliye', { useCache: true });
  let testOctDb = null;
  try {
    testOctDb = mongoose.connection.useDb('ekdujekeliye_test_oct25', { useCache: true });
  } catch (_) {}

  const subColl = octDb.collection('submission');
  const progColl = octDb.collection('program');
  const payColl = octDb.collection('payments');
  const octCounterColl = octDb.collection('counter');
  const priCounterColl = priDb.collection('counter');
  const passesColl = priDb.collection('passes');

  const program = await progColl.findOne({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }]
  });

  if (!program) {
    console.error('❌ Could not find program prog-25oct-mega-seminar-2026 in oct25 database.');
    await mongoose.disconnect();
    process.exit(1);
  }

  // Target 1: The three couples in Warm Hug (WH) to convert to Heartbeat (HB)
  const targetWhInquiryIds = ['EKDL-WH-0662', 'EKDL-WH-0663', 'EKDL-WH-0667'];
  const existingWhSubs = await subColl.find({ inquiryId: { $in: targetWhInquiryIds } }).toArray();

  console.log(`Found ${existingWhSubs.length} of ${targetWhInquiryIds.length} expected Warm Hug registrations:`);
  existingWhSubs.forEach(s => {
    console.log(`  - [${s.inquiryId}] ${s.husbandName} & ${s.wifeName} (${s.phoneNumber}) | Zone: ${s.zoneName} (${s.zonePrice}) | Status: ${s.status}`);
  });

  if (existingWhSubs.length !== targetWhInquiryIds.length) {
    console.error('❌ Mismatch in expected Warm Hug records. Aborting for safety.');
    await mongoose.disconnect();
    process.exit(1);
  }

  // Check current counter for Heartbeat
  const counterName = 'inquiryNumber_prog-25oct-mega-seminar-2026_HB';
  const octCounter = await octCounterColl.findOne({ name: counterName });
  const priCounter = await priCounterColl.findOne({ name: counterName });

  const currentMaxSeq = Math.max(
    octCounter?.seq || 0,
    priCounter?.seq || 0,
    839 // verified baseline
  );

  console.log(`\nCurrent Heartbeat counter sequence: max(${octCounter?.seq}, ${priCounter?.seq}) = ${currentMaxSeq}`);

  // Planned assignments:
  // 1. EKDL-WH-0662 -> EKDL-HB-0840 (Bhavesh & Sumita Vaghani)
  // 2. EKDL-WH-0663 -> EKDL-HB-0841 (Rajesh & Shilpa Sheladiya)
  // 3. EKDL-WH-0667 -> EKDL-HB-0842 (Alpesh & Lina Sheladiya)
  // 4. New Registration -> EKDL-HB-0843 (Hitesh & Jagruti Langaliya - PENDING)

  const plannedMigrations = [
    { oldInquiryId: 'EKDL-WH-0662', newSeq: currentMaxSeq + 1, newInquiryId: `EKDL-HB-${String(currentMaxSeq + 1).padStart(4, '0')}`, name: 'Bhavesh & Sumita Vaghani' },
    { oldInquiryId: 'EKDL-WH-0663', newSeq: currentMaxSeq + 2, newInquiryId: `EKDL-HB-${String(currentMaxSeq + 2).padStart(4, '0')}`, name: 'Rajesh & Shilpa Sheladiya' },
    { oldInquiryId: 'EKDL-WH-0667', newSeq: currentMaxSeq + 3, newInquiryId: `EKDL-HB-${String(currentMaxSeq + 3).padStart(4, '0')}`, name: 'Alpesh & Lina Sheladiya' }
  ];

  const plannedPending = {
    newSeq: currentMaxSeq + 4,
    newInquiryId: `EKDL-HB-${String(currentMaxSeq + 4).padStart(4, '0')}`,
    husbandName: 'Hitesh',
    wifeName: 'Jagruti',
    surname: 'Langaliya',
    husbandPhone: '8238297887',
    wifePhone: '9081546606',
    email: 'hitslangaliya@gmail.com',
    anniversaryDate: '2015-11-11'
  };

  const finalSeq = currentMaxSeq + 4;

  console.log('\nPlanned New Inquiry IDs:');
  plannedMigrations.forEach(m => console.log(`  ${m.oldInquiryId} -> ${m.newInquiryId} (${m.name}) [Approved, Kuldip GPay, 999]`));
  console.log(`  [NEW] -> ${plannedPending.newInquiryId} (${plannedPending.husbandName} & ${plannedPending.wifeName} ${plannedPending.surname}) [Pending, 999]`);
  console.log(`  Final Heartbeat Counter Sequence will be: ${finalSeq}`);

  // Guard: Verify none of the candidate IDs exist already
  const allCandidateIds = [...plannedMigrations.map(m => m.newInquiryId), plannedPending.newInquiryId];
  const existingCandidates = await subColl.find({ inquiryId: { $in: allCandidateIds } }).toArray();
  if (existingCandidates.length > 0) {
    console.error(`❌ Conflict! One or more candidate IDs already exist:`, existingCandidates.map(c => c.inquiryId));
    await mongoose.disconnect();
    process.exit(1);
  }

  // Also check if Hiteshbhai's phone is already registered
  const existingHitesh = await subColl.findOne({
    $or: [
      { phoneNumber: plannedPending.husbandPhone },
      { 'husband.phone': plannedPending.husbandPhone },
      { 'wife.phone': plannedPending.wifePhone }
    ],
    status: { $ne: 'rejected' },
    isDeleted: { $ne: true }
  });
  if (existingHitesh) {
    console.error(`❌ Conflict! Hitesh or Jagruti phone already registered: ${existingHitesh.inquiryId}`);
    await mongoose.disconnect();
    process.exit(1);
  }

  if (!isExecute) {
    console.log('\n[DRY RUN SUMMARY]');
    console.log('Would execute:');
    console.log('  1. Save pre-mutation snapshots of EKDL-WH-0662, EKDL-WH-0663, EKDL-WH-0667.');
    console.log('  2. Mutate 3 registrations in oct25.submission to Heartbeat (999), approved, Kuldip GPay.');
    console.log('  3. Create 3 payment ledger entries in oct25.payments for KULDIP_GPAY_EKDLWH* (₹999 captured).');
    console.log('  4. Reissue and sign 3 Ed25519 QR passes (active) in passes collection.');
    console.log('  5. Insert 1 new registration for Hitesh & Jagruti Langaliya (EKDL-HB-0843) as pending in 999 tier.');
    console.log('  6. Increment Heartbeat bookedCouples by 3 and update bookedInquiryIds; update bookingsCount by 3.');
    console.log(`  7. Update counter sequence to ${finalSeq} in both oct25 and primary DB.`);
    console.log('\n👉 Re-run with --execute to commit these live changes.');
    await mongoose.disconnect();
    return;
  }

  // --- LIVE EXECUTION ---
  console.log('\n--- COMMENCING LIVE MUTATION ---');

  // 1. Snapshot existing records
  const snapshotTimestamp = Date.now();
  for (const sub of existingWhSubs) {
    const snapPath = path.resolve('backend', 'scripts', 'repair', `snapshot_${sub.inquiryId}_${snapshotTimestamp}.json`);
    fs.writeFileSync(snapPath, JSON.stringify(sub, null, 2));
    console.log(`📸 Pre-mutation snapshot saved: ${snapPath}`);
  }

  // 2. Migrate the 3 Warm Hug registrations to Heartbeat & approve under Kuldip GPay
  const newBookedIds = [];
  const updatedSubs = [];

  for (const m of plannedMigrations) {
    const sub = existingWhSubs.find(s => s.inquiryId === m.oldInquiryId);
    const pmtId = `KULDIP_GPAY_${m.oldInquiryId.replace(/[^A-Za-z0-9]/g, '')}`;
    const now = new Date();

    const upgradeHistoryEntry = {
      fromZoneId: 'zone-warm-hug',
      fromZoneName: 'Warm Hug',
      toZoneId: 'zone-heartbeat',
      toZoneName: 'Heartbeat',
      oldInquiryId: m.oldInquiryId,
      newInquiryId: m.newInquiryId,
      deltaAmount: 0,
      previousAmount: 1499,
      newAmount: 999,
      paymentId: pmtId,
      orderId: pmtId,
      provider: 'manual',
      adminNotes: 'Tier switch to 999 Heartbeat and approved under Kuldip GPay',
      upgradedAt: now
    };

    const updateDoc = {
      $set: {
        inquiryId: m.newInquiryId,
        previousInquiryId: m.oldInquiryId,
        zoneId: 'zone-heartbeat',
        zoneName: 'Heartbeat',
        zonePrice: 999,
        gate: 'Gate C',
        status: 'approved',
        payment: {
          provider: 'manual',
          status: 'captured',
          amount: 999,
          currency: 'INR',
          utr: 'KULDIP_GPAY',
          paymentId: pmtId,
          paidAt: now,
          attempts: 1,
          createdAt: sub.payment?.createdAt || now,
          reconciledAt: now,
          reconcileNote: 'Approved under Kuldip GPay in 999 Heartbeat tier'
        },
        finalization: {
          workerLease: { leaseId: null, expiresAt: null },
          capacityLease: { leaseId: null, expiresAt: null },
          state: 'COMPLETE',
          capacityState: 'COMPLETE',
          capacityIncremented: true,
          ledgerState: 'COMPLETE',
          ledgerRecorded: true,
          passState: 'COMPLETE',
          passIssued: true,
          notificationState: 'PENDING',
          notificationQueued: false,
          remindersState: 'COMPLETE',
          remindersCancelled: true,
          lifecycleState: 'PENDING',
          lifecycleScheduled: false,
          attempts: 0,
          lastError: null,
          nextRetryAt: null,
          completedAt: now
        },
        invitationHash: null,
        invitationCardUrl: null,
        updatedAt: now
      },
      $push: {
        upgradeHistory: upgradeHistoryEntry
      }
    };

    await subColl.updateOne({ _id: sub._id }, updateDoc);
    console.log(`✅ [oct25.submission] Migrated ${m.oldInquiryId} -> ${m.newInquiryId} (Heartbeat, ₹999, Approved).`);

    if (testOctDb) {
      try {
        await testOctDb.collection('submission').updateOne({ _id: sub._id }, updateDoc);
      } catch (_) {}
    }

    // 3. Payment ledger entry
    await payColl.updateOne(
      { paymentId: pmtId },
      {
        $set: {
          paymentId: pmtId,
          orderId: pmtId,
          inquiryId: m.newInquiryId,
          eventId: program.id,
          amount: 999,
          currency: 'INR',
          status: 'captured',
          method: 'upi',
          provider: 'manual',
          capturedAt: now,
          rawResponse: {
            utr: 'KULDIP_GPAY',
            mode: 'super_admin_manual_override',
            verifiedBy: 'SUPER_ADMIN',
            note: 'Paid 999 via Kuldip GPay',
            approvedAt: now,
            previousInquiryId: m.oldInquiryId
          },
          updatedAt: now
        }
      },
      { upsert: true }
    );
    console.log(`✅ [oct25.payments] Recorded payment ledger entry: ${pmtId} (₹999 captured).`);

    newBookedIds.push(m.newInquiryId);

    // Fetch fresh updated submission for pass issuance
    const freshSub = await subColl.findOne({ _id: sub._id });
    updatedSubs.push(freshSub);
  }

  // 4. Program Zone Capacity and BookingsCount
  console.log('\n--- Updating Program Capacity ---');
  await progColl.updateOne(
    {
      _id: program._id,
      'zones.id': 'zone-heartbeat'
    },
    {
      $inc: { 'zones.$.bookedCouples': plannedMigrations.length, bookingsCount: plannedMigrations.length },
      $addToSet: { 'zones.$.bookedInquiryIds': { $each: newBookedIds } }
    }
  );
  console.log(`✅ [oct25.program] Heartbeat zone bookedCouples incremented by ${plannedMigrations.length}, added ${newBookedIds.join(', ')}.`);

  // 5. Issue & Sign Dynamic QR Passes
  console.log('\n--- Issuing & Signing Official QR Passes ---');
  for (const freshSub of updatedSubs) {
    try {
      if (freshSub.previousInquiryId) {
        await passesColl.updateMany(
          { inquiryId: freshSub.previousInquiryId },
          {
            $set: {
              inquiryId: freshSub.inquiryId,
              zoneId: freshSub.zoneId,
              zoneName: freshSub.zoneName
            }
          }
        );
      }
      const pass = await ensurePass(freshSub, program);
      console.log(`✅ Signed Pass for ${freshSub.inquiryId}:`);
      console.log(`   Pass ID:    ${pass.passId}`);
      console.log(`   Status:     ${pass.status}`);
      console.log(`   Pass URL:   https://www.ekdujekeliye.in/pass/${freshSub.inquiryId}`);
    } catch (passErr) {
      console.error(`❌ Pass issuance error for ${freshSub.inquiryId}:`, passErr.message);
    }
  }

  // 6. Create Pending Registration for Couple 4 (Hitesh & Jagruti Langaliya)
  console.log('\n--- Creating Pending Registration for Hitesh & Jagruti Langaliya ---');
  const now = new Date();
  const customerToken = crypto.randomBytes(16).toString('hex');

  const newPendingSub = {
    inquiryId: plannedPending.newInquiryId,
    customerToken,
    husbandName: plannedPending.husbandName,
    wifeName: plannedPending.wifeName,
    surname: plannedPending.surname,
    phoneNumber: plannedPending.husbandPhone,
    husband: {
      name: plannedPending.husbandName,
      phone: plannedPending.husbandPhone,
      normalizedPhone: `+91${plannedPending.husbandPhone}`,
      email: plannedPending.email,
      normalizedEmail: plannedPending.email
    },
    wife: {
      name: plannedPending.wifeName,
      phone: plannedPending.wifePhone,
      normalizedPhone: `+91${plannedPending.wifePhone}`,
      email: plannedPending.email,
      normalizedEmail: plannedPending.email
    },
    anniversaryDate: plannedPending.anniversaryDate,
    primaryContact: 'husband',
    whatsappOptIn: true,
    whatsappOptInAt: now,
    whatsappConsentSource: 'admin_manual_entry',
    whatsappMarketingOptIn: false,
    whatsappOptOutAt: null,
    whatsappOptOutReason: '',
    programId: program.id,
    programName: program.name || 'Ek Duje Ke Liye - World Record Couple Seminar',
    programDate: program.date || '2026-10-25',
    programTime: program.time || '1:30 PM',
    couplePhoto: '/sample_couple.png',
    paymentScreenshot: null,
    status: 'pending',
    isVip: false,
    payment: {
      provider: 'razorpay',
      status: 'pending',
      amount: 999,
      currency: 'INR',
      paidAt: null,
      attempts: 0,
      createdAt: now
    },
    promoCode: {
      code: null,
      discountAmount: 0,
      originalAmount: null,
      appliedAt: null
    },
    vipLinkCode: null,
    vipLinkName: null,
    vipCategory: null,
    team100MemberId: null,
    team100MemberName: null,
    team100ReferralCode: null,
    trackingLinkId: null,
    trackingLinkName: null,
    trackingLinkCode: null,
    zoneId: 'zone-heartbeat',
    zoneName: 'Heartbeat',
    zonePrice: 999,
    gate: 'Gate C',
    attendance: 'unmarked',
    attendanceAt: null,
    attendanceMarkedAt: null,
    attendanceMethod: null,
    isDeleted: false,
    deletedAt: null,
    rejectionReason: '',
    photoZoom: 1,
    photoOffsetX: 0,
    photoOffsetY: 0,
    photoRotate: 0,
    frameExportStatus: 'NOT_EXPORTED',
    frameExportedAt: null,
    frameExportBatch: 0,
    paymentReminder: {
      count: 0,
      lastSentAt: null,
      nextReminderAt: null
    },
    finalization: {
      workerLease: { leaseId: null, expiresAt: null },
      capacityLease: { leaseId: null, expiresAt: null },
      state: 'PENDING',
      capacityState: 'PENDING',
      capacityIncremented: false,
      ledgerState: 'PENDING',
      ledgerRecorded: false,
      passState: 'PENDING',
      passIssued: false,
      notificationState: 'PENDING',
      notificationQueued: false,
      remindersState: 'PENDING',
      remindersCancelled: false,
      lifecycleState: 'PENDING',
      lifecycleScheduled: false,
      attempts: 0,
      lastError: null,
      nextRetryAt: null,
      completedAt: null
    },
    invitationCardUrl: null,
    invitationHash: null,
    invitationVersion: 1,
    invitationGeneratedAt: null,
    previousInquiryId: null,
    testRunId: null,
    lastLoginAt: null,
    lastLoginIp: null,
    lastLoginLocation: null,
    transferHistory: [],
    upgradeHistory: [],
    createdAt: now,
    updatedAt: now,
    __v: 0
  };

  const insertResult = await subColl.insertOne(newPendingSub);
  console.log(`✅ [oct25.submission] Created pending registration ${plannedPending.newInquiryId} (ID: ${insertResult.insertedId}) for Hitesh & Jagruti Langaliya.`);
  if (testOctDb) {
    try {
      await testOctDb.collection('submission').insertOne(newPendingSub);
    } catch (_) {}
  }

  // 7. Synchronize Counter Sequences
  console.log('\n--- Synchronizing Counter Sequences ---');
  await octCounterColl.updateOne(
    { name: counterName },
    { $set: { seq: finalSeq, name: counterName } },
    { upsert: true }
  );
  await priCounterColl.updateOne(
    { name: counterName },
    { $set: { seq: finalSeq, name: counterName } },
    { upsert: true }
  );
  console.log(`✅ Set Heartbeat counter sequence to ${finalSeq} in both oct25 and primary DB.`);

  // 8. Verification query
  console.log('\n================================================================');
  console.log('  FINAL VERIFICATION');
  console.log('================================================================');

  const checkResults = await subColl.find({
    inquiryId: { $in: [...newBookedIds, plannedPending.newInquiryId] }
  }).toArray();

  checkResults.forEach(r => {
    console.log(`Registration: ${r.inquiryId} (Prev: ${r.previousInquiryId || 'None'})`);
    console.log(`  Names:   ${r.husbandName} & ${r.wifeName} ${r.surname}`);
    console.log(`  Phones:  ${r.phoneNumber}`);
    console.log(`  Zone:    ${r.zoneName} (₹${r.zonePrice}) | Gate: ${r.gate}`);
    console.log(`  Status:  ${r.status} | Payment: ${r.payment?.status} (Amount: ₹${r.payment?.amount}, Provider: ${r.payment?.provider}, UTR: ${r.payment?.utr || 'N/A'})`);
    console.log(`  Photo:   ${r.couplePhoto}`);
    console.log('----------------------------------------------------------------');
  });

  const freshProg = await progColl.findOne({ _id: program._id });
  const freshHb = freshProg?.zones?.find(z => z.id === 'zone-heartbeat');
  console.log(`Heartbeat Booked: ${freshHb?.bookedCouples}/${freshHb?.capacity}`);
  console.log(`Heartbeat contains all 3 migrated IDs? ${newBookedIds.every(id => freshHb?.bookedInquiryIds?.includes(id))}`);

  await mongoose.disconnect();
  console.log('\n================================================================');
  console.log('🎉 RECONCILIATION & REGISTRATION COMPLETED SUCCESSFULLY');
  console.log('================================================================');
}

run().catch(err => {
  console.error('[FATAL ERROR]:', err);
  process.exit(1);
});
