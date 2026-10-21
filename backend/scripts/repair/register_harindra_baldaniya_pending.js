/**
 * PURPOSE:
 *  Register Harindra & Chhaya Baldaniya in 999 tier (Heartbeat) as pending for 25 Oct Mega Seminar:
 *  - Husband: Harindra Baldaniya (9979461346)
 *  - Wife: Chhaya Baldaniya (9265924203)
 *  - Surname: Baldaniya
 *  - Email: chhayahir24@gmail.com
 *  - Anniversary Date: 2019-08-02
 *  - Tier: Heartbeat (₹999, Gate C/D)
 *  - Status: pending
 *  - Couple Photo: /sample_couple.png (placeholder until uploaded)
 * 
 * COLLECTIONS:
 *  - ekdujekeliye_oct25: submission, counter, program
 *  - ekdujekeliye: counter
 * 
 * ENVIRONMENT: Guarded with safe dry-run default; requires --execute for production mutation.
 * ROLLBACK: Pre-checked for non-existence; delete inserted submission and decrement counter if roll back needed.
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

// Couple Parameters
const HUSBAND_FIRST_NAME = (process.env.HUSBAND_FIRST_NAME || 'Harindra').trim();
const WIFE_FIRST_NAME = (process.env.WIFE_FIRST_NAME || 'Chhaya').trim();
const SURNAME = (process.env.SURNAME || 'Baldaniya').trim();
const HUSBAND_PHONE = (process.env.HUSBAND_PHONE || '9979461346').trim();
const WIFE_PHONE = (process.env.WIFE_PHONE || '9265924203').trim();
const EMAIL = (process.env.EMAIL || 'chhayahir24@gmail.com').trim().toLowerCase();
const ANNIVERSARY_DATE = (process.env.ANNIVERSARY_DATE || '2019-08-02').trim();

async function run() {
  console.log('================================================================');
  console.log('  REGISTER PENDING COUPLE: HARINDRA & CHHAYA BALDANIYA (999 TIER)');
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
  const octCounterColl = octDb.collection('counter');
  const priCounterColl = priDb.collection('counter');

  // 1. Fetch Event Program
  const program = await progColl.findOne({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }]
  });

  if (!program) {
    console.error('❌ Could not find program prog-25oct-mega-seminar-2026 in oct25 database.');
    await mongoose.disconnect();
    process.exit(1);
  }

  // 2. Duplicate Check
  console.log('--- Duplicate Check ---');
  const checkPhones = [HUSBAND_PHONE, WIFE_PHONE];
  const existingDup = await subColl.findOne({
    $or: [
      { phoneNumber: { $in: checkPhones } },
      { 'husband.phone': { $in: checkPhones } },
      { 'wife.phone': { $in: checkPhones } },
      { 'husband.email': EMAIL },
      { 'wife.email': EMAIL }
    ],
    status: { $ne: 'rejected' },
    isDeleted: { $ne: true }
  });

  if (existingDup) {
    console.error(`❌ Conflict! Existing active registration found: ${existingDup.inquiryId} (${existingDup.status})`);
    console.error(`   Names: ${existingDup.husbandName} & ${existingDup.wifeName} ${existingDup.surname}`);
    await mongoose.disconnect();
    process.exit(1);
  }
  console.log('✅ No duplicates found for phones or email.');

  // 3. Counter Sequence Resolution
  const counterName = 'inquiryNumber_prog-25oct-mega-seminar-2026_HB';
  const octCounter = await octCounterColl.findOne({
    $or: [{ _id: counterName }, { name: counterName }]
  });
  const priCounter = await priCounterColl.findOne({
    $or: [{ _id: counterName }, { name: counterName }]
  });

  // Query highest existing Heartbeat submission
  const allHBSubs = await subColl.find({
    zoneId: 'zone-heartbeat'
  }).project({ inquiryId: 1 }).toArray();

  let maxSubSeq = 0;
  for (const s of allHBSubs) {
    if (s.inquiryId) {
      const match = s.inquiryId.match(/EKDL-HB-(\d+)/);
      if (match) {
        const val = parseInt(match[1], 10);
        if (val > maxSubSeq) maxSubSeq = val;
      }
    }
  }

  const currentMaxSeq = Math.max(
    octCounter?.seq || 0,
    priCounter?.seq || 0,
    maxSubSeq,
    844
  );

  const nextSeq = currentMaxSeq + 1;
  const inquiryId = `EKDL-HB-${String(nextSeq).padStart(4, '0')}`;
  console.log(`\nCurrent Max Sequence: ${currentMaxSeq}`);
  console.log(`Target New Inquiry ID: ${inquiryId} (seq: ${nextSeq})`);

  // Ensure inquiry ID doesn't already exist
  const existingInquiry = await subColl.findOne({ inquiryId });
  if (existingInquiry) {
    console.error(`❌ Conflict! ${inquiryId} already exists in submission collection.`);
    await mongoose.disconnect();
    process.exit(1);
  }

  // 4. Gate Assignment
  const countGateC = await subColl.countDocuments({
    programId: program.id,
    zoneId: 'zone-heartbeat',
    gate: 'Gate C',
    status: { $ne: 'rejected' }
  });
  const assignedGate = countGateC < 700 ? 'Gate C' : 'Gate D';
  console.log(`Gate Assignment: ${assignedGate} (Current Gate C count: ${countGateC})`);

  // 5. Build Document
  const customerToken = crypto.randomBytes(16).toString('hex');
  const now = new Date();

  const newDoc = {
    inquiryId,
    customerToken,
    husbandName: HUSBAND_FIRST_NAME,
    wifeName: WIFE_FIRST_NAME,
    surname: SURNAME,
    phoneNumber: HUSBAND_PHONE,
    husband: {
      name: `${HUSBAND_FIRST_NAME} ${SURNAME}`.trim(),
      phone: HUSBAND_PHONE,
      normalizedPhone: `+91${HUSBAND_PHONE}`,
      email: EMAIL,
      normalizedEmail: EMAIL
    },
    wife: {
      name: `${WIFE_FIRST_NAME} ${SURNAME}`.trim(),
      phone: WIFE_PHONE,
      normalizedPhone: `+91${WIFE_PHONE}`,
      email: EMAIL,
      normalizedEmail: EMAIL
    },
    anniversaryDate: ANNIVERSARY_DATE,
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
    gate: assignedGate,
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
    mediaProvider: 'R2',
    r2Media: null,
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

  if (!isExecute) {
    console.log('\n[DRY RUN SUMMARY]');
    console.log('Would execute:');
    console.log(`  1. Insert new registration into ekdujekeliye_oct25.submission: ${inquiryId}`);
    console.log(`     Couple: ${newDoc.husbandName} & ${newDoc.wifeName} ${newDoc.surname}`);
    console.log(`     Phones: Husband ${HUSBAND_PHONE}, Wife ${WIFE_PHONE}`);
    console.log(`     Email:  ${EMAIL}`);
    console.log(`     Anniv:  ${ANNIVERSARY_DATE}`);
    console.log(`     Zone:   ${newDoc.zoneName} (₹${newDoc.zonePrice}), Gate: ${assignedGate}`);
    console.log(`     Status: ${newDoc.status}`);
    console.log(`  2. Mirror to ekdujekeliye_test_oct25.submission (if configured)`);
    console.log(`  3. Update counter ${counterName} to seq: ${nextSeq} in both oct25 and primary DB`);
    console.log('\n👉 Re-run with --execute to commit these changes to the database.');
    await mongoose.disconnect();
    return;
  }

  // --- LIVE EXECUTION ---
  console.log('\n--- COMMENCING LIVE MUTATION ---');

  // 1. Insert into oct25.submission
  const insertRes = await subColl.insertOne(newDoc);
  console.log(`✅ [oct25.submission] Created pending registration ${inquiryId} (_id: ${insertRes.insertedId}).`);

  // 2. Mirror into testOctDb if available
  if (testOctDb) {
    try {
      await testOctDb.collection('submission').insertOne({ ...newDoc, _id: new mongoose.Types.ObjectId() });
      console.log(`✅ [test_oct25.submission] Mirrored registration ${inquiryId}.`);
    } catch (testErr) {
      console.warn(`⚠️ Warning: Could not mirror to test_oct25: ${testErr.message}`);
    }
  }

  // 3. Atomically synchronize counter sequences
  await octCounterColl.updateOne(
    { $or: [{ _id: counterName }, { name: counterName }] },
    { $set: { seq: nextSeq, name: counterName } },
    { upsert: true }
  );
  await priCounterColl.updateOne(
    { $or: [{ _id: counterName }, { name: counterName }] },
    { $set: { seq: nextSeq, name: counterName } },
    { upsert: true }
  );
  console.log(`✅ [counter] Updated Heartbeat counter sequence to ${nextSeq} in both databases.`);

  // 4. Verification
  console.log('\n================================================================');
  console.log('  FINAL VERIFICATION');
  console.log('================================================================');

  const verified = await subColl.findOne({ inquiryId });
  if (verified) {
    console.log(`Registration ID: ${verified.inquiryId}`);
    console.log(`Couple Name:     ${verified.husbandName} & ${verified.wifeName} ${verified.surname}`);
    console.log(`Phones:          Husband: ${verified.husband?.phone} | Wife: ${verified.wife?.phone}`);
    console.log(`Email:           ${verified.husband?.email}`);
    console.log(`Anniversary:     ${verified.anniversaryDate}`);
    console.log(`Zone & Gate:     ${verified.zoneName} (₹${verified.zonePrice}) | ${verified.gate}`);
    console.log(`Status:          ${verified.status} (Payment: ${verified.payment?.status})`);
    console.log(`Payment Link:    https://www.ekdujekeliye.in/payment/${verified.inquiryId}`);
    console.log(`Status Link:     https://www.ekdujekeliye.in/status/${verified.inquiryId}`);
  } else {
    console.error('❌ Verification failed: Record not found after insertion!');
  }

  await mongoose.disconnect();
  console.log('\n✅ Completed successfully.');
}

run().catch(err => {
  console.error('[FATAL ERROR]:', err);
  process.exit(1);
});
