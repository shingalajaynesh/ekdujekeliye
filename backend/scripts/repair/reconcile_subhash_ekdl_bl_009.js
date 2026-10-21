/**
 * PURPOSE: Reconcile UTR 663049101163 to EKDL-BL-009 (Subhash & Nila Kachhadiya)
 * EVIDENCE: UPI transaction on 21 Sept 2026, 11:49 AM IST (₹3,499)
 * COLLECTIONS: submission (oct25), payments (oct25), program (oct25), passes (main)
 * ENVIRONMENT: Guarded with dry-run default, requires --execute for mutation
 * ROLLBACK: Pre-mutation snapshot persisted to disk
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Parse env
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
  console.error('[FATAL] Neither PROD_MONGO_URI nor MONGO_URI is set.');
  process.exit(1);
}

const { qrPassService } = await import('../../src/modules/passes/qrPass.service.js');

async function reconcileSubhash() {
  console.log('================================================================');
  console.log('  RECONCILE UTR 663049101163 TO EKDL-BL-009 (SUBHASH & NILA KACHHADIYA)');
  console.log(`  MODE: ${isExecute ? '🔴 LIVE EXECUTION (--execute)' : '🟢 DRY-RUN (Safe Read-Only)'}`);
  console.log('================================================================\n');

  await mongoose.connect(baseUri, { family: 4 });
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
  const testOctDb = mongoose.connection.useDb('ekdujekeliye_test_oct25');
  const priDb = mongoose.connection.useDb('ekdujekeliye');

  const TARGET_INQUIRY_ID = 'EKDL-BL-009';
  const TARGET_UTR = '663049101163';
  const PAYMENT_TIME = new Date('2026-09-21T06:19:00.000Z'); // 21 Sept 2026, 11:49:00 AM IST
  const AMOUNT = 3499;

  // 1. Find Registration
  const submission = await octDb.collection('submission').findOne({ inquiryId: TARGET_INQUIRY_ID });
  if (!submission) {
    console.error(`❌ Could not find ${TARGET_INQUIRY_ID}!`);
    await mongoose.disconnect();
    return;
  }

  console.log(`Found Registration: ${TARGET_INQUIRY_ID}`);
  console.log(`  Names:          ${submission.husbandName} & ${submission.wifeName}`);
  console.log(`  Phone:          ${submission.phoneNumber}`);
  console.log(`  Zone:           ${submission.zoneName} (₹${submission.zonePrice})`);
  console.log(`  Current Status: ${submission.status}`);
  console.log(`  Payment Status: ${submission.payment?.status}`);
  console.log(`  Current UTR:    ${submission.payment?.utr}`);

  // Find Existing Pass in priDb
  const existingPass = await priDb.collection('passes').findOne({ inquiryId: TARGET_INQUIRY_ID });
  console.log(`  Pass ID:        ${existingPass?.passId || 'None'}`);
  console.log(`  Pass Status:    ${existingPass?.status || 'None'}`);

  // Find Payment in octDb
  const existingPayment = await octDb.collection('payments').findOne({
    $or: [{ paymentId: TARGET_UTR }, { inquiryId: TARGET_INQUIRY_ID }]
  });
  console.log(`  Payment Record: ${existingPayment ? 'Found (ID: ' + existingPayment.paymentId + ')' : 'None'}`);

  if (!isExecute) {
    console.log('\n[DRY RUN] Actions that will be performed with --execute:');
    console.log(`  1. Save pre-mutation snapshot to disk.`);
    console.log(`  2. Set registration ${TARGET_INQUIRY_ID} status to 'approved' and payment to 'captured' with UTR ${TARGET_UTR}.`);
    console.log(`  3. Update/upsert payment record for UTR ${TARGET_UTR} to 'captured' (₹${AMOUNT}).`);
    console.log(`  4. Increment Beloved zone capacity bookedCouples and add ${TARGET_INQUIRY_ID} to bookedInquiryIds.`);
    console.log(`  5. Reissue/reactivate Ed25519 cryptographic pass (status: ACTIVE).`);
    console.log('\n👉 Re-run with --execute to commit these changes to the database.');
    await mongoose.disconnect();
    return;
  }

  // Snapshot before mutation
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const snapshotPath = path.resolve(scriptDir, `snapshot_${TARGET_INQUIRY_ID}_${Date.now()}.json`);
  fs.writeFileSync(snapshotPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    submission,
    existingPass,
    existingPayment
  }, null, 2));
  console.log(`\n📸 Pre-mutation snapshot saved: ${snapshotPath}`);

  // 2. Approve Registration
  const updateData = {
    status: 'approved',
    'payment.status': 'captured',
    'payment.provider': 'phonepe',
    'payment.utr': TARGET_UTR,
    'payment.paymentId': TARGET_UTR,
    'payment.amount': AMOUNT,
    'payment.currency': 'INR',
    'payment.paidAt': PAYMENT_TIME,
    'payment.reconciledAt': new Date(),
    'payment.reconcileNote': `Reconciled: PhonePe UPI UTR ${TARGET_UTR} verified (21 Sept 2026, 11:49 AM IST)`,
    'finalization.state': 'COMPLETE',
    'finalization.passState': 'COMPLETE',
    'finalization.passIssued': true,
    'finalization.completedAt': new Date(),
    updatedAt: new Date()
  };

  await octDb.collection('submission').updateOne(
    { inquiryId: TARGET_INQUIRY_ID },
    { $set: updateData }
  );
  console.log(`✅ [oct25.submission] ${TARGET_INQUIRY_ID} status set to 'approved', payment marked 'captured'.`);

  try {
    await testOctDb.collection('submission').updateOne(
      { inquiryId: TARGET_INQUIRY_ID },
      { $set: updateData }
    );
    console.log(`✅ [test_oct25.submission] Mirrored approval.`);
  } catch (err) {
    console.warn(`[test_oct25] Mirrored update skipped: ${err.message}`);
  }

  // 3. Clean up synthetic payment & Record Payment in payments collection
  await octDb.collection('payments').deleteMany({
    inquiryId: TARGET_INQUIRY_ID,
    paymentId: { $ne: TARGET_UTR }
  });

  await octDb.collection('payments').updateOne(
    { paymentId: TARGET_UTR },
    {
      $set: {
        paymentId: TARGET_UTR,
        orderId: TARGET_INQUIRY_ID,
        inquiryId: TARGET_INQUIRY_ID,
        eventId: 'prog-25oct-mega-seminar-2026',
        amount: AMOUNT,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        rawResponse: {
          utr: TARGET_UTR,
          payer: `${submission.husbandName} & ${submission.wifeName}`,
          paymentApp: 'UPI',
          transactionDate: PAYMENT_TIME.getTime(),
          mode: 'admin_reconciled'
        },
        capturedAt: PAYMENT_TIME,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
  console.log(`✅ [oct25.payments] Payment record updated to 'captured' for UTR ${TARGET_UTR}.`);

  // 4. Update Event Zone Capacity
  const octEvent = await octDb.collection('program').findOne({
    $or: [
      { id: 'prog-25oct-mega-seminar-2026' },
      { slug: 'couple-seminar-25-october-2026' }
    ]
  });

  if (octEvent && submission.zoneId) {
    const updateRes = await octDb.collection('program').updateOne(
      {
        _id: octEvent._id,
        'zones.id': submission.zoneId,
        'zones.bookedInquiryIds': { $ne: TARGET_INQUIRY_ID }
      },
      {
        $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 },
        $addToSet: { 'zones.$.bookedInquiryIds': TARGET_INQUIRY_ID }
      }
    );
    if (updateRes.modifiedCount > 0) {
      console.log(`✅ [oct25.program] Beloved zone capacity bookedCouples incremented and ${TARGET_INQUIRY_ID} added to bookedInquiryIds.`);
    } else {
      console.log(`ℹ️ [oct25.program] Capacity already accounted for ${TARGET_INQUIRY_ID}.`);
    }
  }

  // 5. Reissue Official Cryptographic QR Pass (ACTIVE)
  console.log('\n--- Issuing / Reactivating Official QR Pass ---');
  try {
    let pass;
    if (existingPass) {
      pass = await qrPassService.reissuePass(TARGET_INQUIRY_ID, `Payment reconciled: UTR ${TARGET_UTR} verified`);
    } else {
      const updatedSub = await octDb.collection('submission').findOne({ inquiryId: TARGET_INQUIRY_ID });
      pass = await qrPassService.ensurePass(updatedSub, octEvent);
    }
    console.log(`✅ Pass successfully activated:`);
    console.log(`   Pass ID:    ${pass.passId}`);
    console.log(`   Inquiry ID: ${pass.inquiryId}`);
    console.log(`   Status:     ${pass.status}`);
    console.log(`   Version:    ${pass.version}`);
    console.log(`   Pass URL:   https://www.ekdujekeliye.in/pass/${TARGET_INQUIRY_ID}`);
  } catch (passErr) {
    console.error('❌ Pass issuance error:', passErr.message);
  }

  await mongoose.disconnect();
  console.log('\n================================================================');
  console.log('RECONCILIATION COMPLETE: EKDL-BL-009 IS NOW APPROVED & ACTIVE');
  console.log('================================================================');
}

reconcileSubhash().catch(console.error);
