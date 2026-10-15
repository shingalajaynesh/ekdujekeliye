/**
 * Repair Script: Restore EKDL-HB-0721 in ekdujekeliye_oct25.submission
 *
 * Purpose:
 *   Restores the confirmed, paid registration for EKDL-HB-0721 (Kaushal Vaghani & Beena Vaghani)
 *   in `ekdujekeliye_oct25.submission` with its exact original ObjectId `6acfadb064dec8b37316ac16`.
 *   This reconnects the registration to:
 *     - Gate pass EDKL-P-3A7ABB920E5302 in `ekdujekeliye.passes`
 *     - Confirmed Razorpay payment pay_Tnr53h5IVumJji (UTR 003978833348) in `ekdujekeliye_oct25.payments`
 *     - Reserved seat in `ekdujekeliye_oct25.program` (Heartbeat Zone)
 *     - WhatsApp communication conversation in `ekdujekeliye.whatsapp_conversations`
 *
 * Collections:
 *   - ekdujekeliye_oct25.submission (Target mutation: upsert single document)
 *   - ekdujekeliye_oct25.program (Verification read)
 *   - ekdujekeliye_oct25.payments (Verification read)
 *   - ekdujekeliye.passes (Verification read)
 *
 * Environment:
 *   - Production / Stage (resolved from PROD_MONGO_URI / MONGO_URI)
 *
 * Rollback:
 *   - In case of rollback: `db.collection('submission').deleteOne({ inquiryId: 'EKDL-HB-0721' });`
 *
 * Safety & Guardrails:
 *   - Defaults to DRY-RUN mode. Requires `--execute` CLI flag to apply mutation.
 *   - Strict single-inquiryId filter: `inquiryId === 'EKDL-HB-0721'`. Refuses broad filters.
 *   - Idempotent: safe to run multiple times without duplicate creation.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// 1. Load environment variables
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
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
  console.error('[FATAL] Neither PROD_MONGO_URI nor MONGO_URI is set.');
  process.exit(1);
}

const TARGET_INQUIRY_ID = 'EKDL-HB-0721';
const TARGET_OBJ_ID = new mongoose.Types.ObjectId('6acfadb064dec8b37316ac16');

// Masked URI for safe operational logging
const maskedUri = baseUri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');

async function run() {
  console.log('========================================================================');
  console.log(`[REPAIR] Mode:        ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY-RUN (Safe Read-Only)'}`);
  console.log(`[REPAIR] Target:      ${TARGET_INQUIRY_ID}`);
  console.log(`[REPAIR] Target URI:  ${maskedUri}`);
  console.log('========================================================================\n');

  const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const mainDb = conn.useDb('ekdujekeliye');

  const subCol = octDb.db.collection('submission');
  const payCol = octDb.db.collection('payments');
  const passCol = mainDb.db.collection('passes');
  const progCol = octDb.db.collection('program');

  // Step 1: Pre-flight audit & verification of existing linkages
  console.log('[Step 1] Auditing linkages across collections...');
  const existingSub = await subCol.findOne({ inquiryId: TARGET_INQUIRY_ID });
  const paymentRecord = await payCol.findOne({ inquiryId: TARGET_INQUIRY_ID });
  const passRecord = await passCol.findOne({ inquiryId: TARGET_INQUIRY_ID });
  const programDoc = await progCol.findOne({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }]
  });
  const hbZone = (programDoc?.zones || []).find(z => z.id === 'zone-heartbeat');
  const isSeatBooked = (hbZone?.bookedInquiryIds || []).includes(TARGET_INQUIRY_ID);

  console.log(`  - submission exists:     ${Boolean(existingSub)}`);
  console.log(`  - payment record:        ${paymentRecord ? `Found (ID: ${paymentRecord.paymentId}, ₹${paymentRecord.amount}, Status: ${paymentRecord.status})` : 'MISSING'}`);
  console.log(`  - pass record:           ${passRecord ? `Found (PassId: ${passRecord.passId}, Status: ${passRecord.status}, RegId: ${passRecord.registrationId})` : 'MISSING'}`);
  console.log(`  - seat booked in zone:   ${isSeatBooked} (Heartbeat bookedCouples: ${hbZone?.bookedCouples})`);

  if (!paymentRecord) {
    console.error('❌ Aborting: Payment record not found in payments collection.');
    await conn.close();
    process.exit(1);
  }

  if (!passRecord) {
    console.error('❌ Aborting: Gate pass record not found in passes collection.');
    await conn.close();
    process.exit(1);
  }

  // Step 2: Define authoritative registration document payload
  const registrationPayload = {
    _id: TARGET_OBJ_ID,
    inquiryId: TARGET_INQUIRY_ID,
    husbandName: 'Kaushal Vaghani',
    wifeName: 'Beena Vaghani',
    surname: 'Vaghani',
    phoneNumber: '9726957929',
    husband: {
      name: 'Kaushal Vaghani',
      phone: '9726957929',
      normalizedPhone: '+919726957929',
      email: 'beenabh360@gmail.com',
      normalizedEmail: 'beenabh360@gmail.com'
    },
    wife: {
      name: 'Beena Vaghani',
      phone: '9726957929',
      normalizedPhone: '+919726957929',
      email: 'beenabh360@gmail.com',
      normalizedEmail: 'beenabh360@gmail.com'
    },
    anniversaryDate: null,
    primaryContact: 'husband',
    whatsappOptIn: true,
    whatsappOptInAt: new Date('2026-10-14T16:28:32.660Z'),
    whatsappConsentSource: 'registration_form',
    whatsappMarketingOptIn: false,
    whatsappOptOutAt: null,
    whatsappOptOutReason: '',
    programId: 'prog-25oct-mega-seminar-2026',
    programName: programDoc?.name || 'Ek Duje Ke Liye - World Record Couple Seminar',
    programDate: programDoc?.date || '2026-10-25',
    programTime: programDoc?.time || '1:30 PM',
    couplePhoto: '/sample_couple.png',
    paymentScreenshot: null,
    status: 'approved',
    isVip: false,
    payment: {
      provider: 'razorpay',
      status: 'captured',
      amount: paymentRecord.amount || 999,
      currency: paymentRecord.currency || 'INR',
      paidAt: paymentRecord.capturedAt || new Date('2026-10-14T16:32:07.832Z'),
      createdAt: paymentRecord.createdAt || new Date('2026-10-14T16:28:32.660Z'),
      razorpayOrderId: paymentRecord.orderId || 'order_Tnr1dCOEowdXKF',
      paymentId: paymentRecord.paymentId || 'pay_Tnr53h5IVumJji',
      razorpayPaymentId: paymentRecord.paymentId || 'pay_Tnr53h5IVumJji',
      utr: paymentRecord.rawResponse?.acquirer_data?.rrn || '003978833348',
      attempts: 1
    },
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
      state: 'COMPLETE',
      capacityState: 'COMPLETE',
      capacityIncremented: true,
      ledgerState: 'COMPLETE',
      ledgerRecorded: true,
      passState: 'COMPLETE',
      passIssued: true,
      notificationState: 'COMPLETE',
      notificationQueued: true,
      remindersState: 'COMPLETE',
      remindersCancelled: true,
      lifecycleState: 'COMPLETE',
      lifecycleScheduled: true,
      attempts: 0,
      lastError: null,
      nextRetryAt: null,
      completedAt: new Date('2026-10-14T16:32:08.441Z')
    },
    createdAt: new Date('2026-10-14T16:28:32.661Z'),
    updatedAt: new Date('2026-10-14T16:32:08.441Z')
  };

  console.log('\n[Step 2] Registration Document Plan:');
  console.log({
    _id: registrationPayload._id.toString(),
    inquiryId: registrationPayload.inquiryId,
    names: `${registrationPayload.husbandName} & ${registrationPayload.wifeName}`,
    phone: registrationPayload.phoneNumber,
    zone: `${registrationPayload.zoneName} (₹${registrationPayload.zonePrice})`,
    status: registrationPayload.status,
    paymentStatus: registrationPayload.payment.status,
    utr: registrationPayload.payment.utr,
    razorpayPaymentId: registrationPayload.payment.razorpayPaymentId
  });

  // Step 3: Perform Mutation
  console.log('\n[Step 3] Applying mutation...');
  if (isExecute) {
    const upsertRes = await subCol.replaceOne(
      { inquiryId: TARGET_INQUIRY_ID },
      registrationPayload,
      { upsert: true }
    );
    console.log(`  ✓ Successfully upserted ${TARGET_INQUIRY_ID} into ekdujekeliye_oct25.submission!`);
    console.log(`    matchedCount:  ${upsertRes.matchedCount}`);
    console.log(`    modifiedCount: ${upsertRes.modifiedCount}`);
    console.log(`    upsertedCount: ${upsertRes.upsertedCount}`);
    console.log(`    upsertedId:    ${upsertRes.upsertedId || 'Existing _id preserved'}`);
  } else {
    console.log(`  [DRY-RUN] Skipped write. Use --execute to apply mutation.`);
  }

  // Step 4: Verification query
  console.log('\n[Step 4] Running verification query...');
  const verifyDoc = await subCol.findOne({ inquiryId: TARGET_INQUIRY_ID });
  if (verifyDoc) {
    console.log(`  ✓ VERIFIED in ekdujekeliye_oct25.submission:`);
    console.log(`    _id:        ${verifyDoc._id}`);
    console.log(`    inquiryId:  ${verifyDoc.inquiryId}`);
    console.log(`    Names:      ${verifyDoc.husbandName} & ${verifyDoc.wifeName}`);
    console.log(`    Phone:      ${verifyDoc.phoneNumber}`);
    console.log(`    Status:     ${verifyDoc.status}`);
    console.log(`    Payment:    ${verifyDoc.payment?.status} (₹${verifyDoc.payment?.amount})`);
    console.log(`    Matches Pass RegistrationId: ${verifyDoc._id.toString() === passRecord.registrationId.toString()}`);
  } else {
    console.log(`  [DRY-RUN] Document not in database yet.`);
  }

  await conn.close();
  console.log('\n========================================================================');
  console.log(`[REPAIR] Operation completed ${isExecute ? 'SUCCESSFULLY' : '(DRY-RUN ONLY)'}.`);
  console.log('========================================================================');
}

run().catch((err) => {
  console.error('[FATAL ERROR]:', err);
  process.exit(1);
});
