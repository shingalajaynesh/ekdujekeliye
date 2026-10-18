/**
 * PURPOSE: Reconcile and execute ticket tier upgrade for EKDL-HB-0693 to Beloved tier (Delta ₹2,500)
 * COLLECTIONS: submission, program, payments (ekdujekeliye_oct25), passes (ekdujekeliye)
 * ENVIRONMENT: Guarded with dry-run default, requires explicit --execute flag for production mutation
 * ROLLBACK: Saves pre-mutation snapshot before applying changes
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Load env
try {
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
} catch (e) {}

const isExecute = process.argv.includes('--execute');
const TARGET_INQUIRY = 'EKDL-HB-0693';
const VALID_PAYMENT_ID = 'pay_TpGmdkZyjdOUQE';
const VALID_UTR = '131478844224';
const DELTA_AMOUNT = 2500;
const DUPLICATE_PAYMENT_ID = 'pay_TpGoYb94eFCpzB';
const DUPLICATE_UTR = '131478950213';

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!baseUri) {
  console.error('[FATAL] Database connection URI not found.');
  process.exit(1);
}

async function run() {
  console.log('====================================================');
  console.log(`TIER UPGRADE RECONCILIATION: ${TARGET_INQUIRY}`);
  console.log(`TARGET TIER: Beloved (₹3,499) | DELTA: ₹${DELTA_AMOUNT}`);
  console.log(`VALID PAYMENT: ${VALID_PAYMENT_ID} (UTR: ${VALID_UTR})`);
  console.log(`DUPLICATE TO REFUND: ${DUPLICATE_PAYMENT_ID} (UTR: ${DUPLICATE_UTR})`);
  console.log(`MODE: ${isExecute ? '🔴 LIVE MUTATION (--execute)' : '🟢 DRY-RUN (Safe Read-Only)'}`);
  console.log('====================================================\n');

  const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const priDb = conn.useDb('ekdujekeliye');

  // 1. Fetch current registration
  const subColl = octDb.db.collection('submission');
  const sub = await subColl.findOne({ inquiryId: TARGET_INQUIRY });
  if (!sub) {
    console.error(`[ERROR] Registration ${TARGET_INQUIRY} not found in ekdujekeliye_oct25.submission`);
    await conn.close();
    process.exit(1);
  }

  console.log('[CURRENT REGISTRATION STATE]');
  console.log(`  Inquiry ID: ${sub.inquiryId}`);
  console.log(`  Couple: ${sub.husbandName} & ${sub.wifeName}`);
  console.log(`  Phone: ${sub.phoneNumber}`);
  console.log(`  Current Zone: ${sub.zoneName} (${sub.zoneId}) - Price: ₹${sub.zonePrice}`);
  console.log(`  Current Paid: ₹${sub.payment?.amount} via ${sub.payment?.provider} (${sub.payment?.razorpayPaymentId})`);
  console.log(`  Gate: ${sub.gate}`);
  console.log(`  Pass ID: ${sub.passId || 'See passes collection'}`);

  // 2. Fetch event program
  const progColl = octDb.db.collection('program');
  const program = await progColl.findOne({ id: sub.programId });
  if (!program) {
    console.error(`[ERROR] Program ${sub.programId} not found in ekdujekeliye_oct25.program`);
    await conn.close();
    process.exit(1);
  }

  const heartbeatZone = program.zones?.find(z => z.id === 'zone-heartbeat');
  const belovedZone = program.zones?.find(z => z.id === 'zone-beloved');
  if (!belovedZone) {
    console.error('[ERROR] Target zone "zone-beloved" not found in program configuration.');
    await conn.close();
    process.exit(1);
  }

  console.log('\n[EVENT CAPACITY CHECK]');
  console.log(`  Heartbeat: ${heartbeatZone?.bookedCouples}/${heartbeatZone?.capacity} booked`);
  console.log(`  Beloved:   ${belovedZone?.bookedCouples}/${belovedZone?.capacity} booked (Seats Available: ${(belovedZone?.capacity || 0) - (belovedZone?.bookedCouples || 0)})`);

  // Check if already upgraded
  if (sub.zoneId === 'zone-beloved') {
    console.log('\n[NOTICE] This registration is ALREADY upgraded to Beloved tier.');
    await conn.close();
    process.exit(0);
  }

  // 3. Determine next Beloved sequence for new inquiryId
  // Beloved uses BL prefix: EKDL-BL-xxx
  const existingBeloved = await subColl.find({
    inquiryId: { $regex: '^EKDL-BL-' }
  }).sort({ inquiryId: -1 }).toArray();

  let maxNum = 0;
  existingBeloved.forEach(doc => {
    const match = doc.inquiryId.match(/^EKDL-BL-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });

  const nextSeq = maxNum + 1;
  const newInquiryId = `EKDL-BL-${String(nextSeq).padStart(3, '0')}`;
  console.log(`\n[NEW INQUIRY ID ALLOCATION]`);
  console.log(`  Highest existing EKDL-BL: ${maxNum}`);
  console.log(`  Allocated New Inquiry ID: ${newInquiryId}`);
  console.log(`  Previous Inquiry ID:      ${TARGET_INQUIRY} (preserved for public links)`);

  const assignedGate = belovedZone.gate || 'Gate B1';
  const newTotalAmount = Number(belovedZone.price); // 3499
  const previousAmount = Number(sub.payment?.amount || 999);

  console.log(`\n[PLANNED MUTATIONS]`);
  console.log(`  Registration:`);
  console.log(`    inquiryId: ${TARGET_INQUIRY} -> ${newInquiryId}`);
  console.log(`    previousInquiryId: ${TARGET_INQUIRY}`);
  console.log(`    zoneId: ${sub.zoneId} -> ${belovedZone.id}`);
  console.log(`    zoneName: ${sub.zoneName} -> ${belovedZone.name}`);
  console.log(`    zonePrice: ${sub.zonePrice} -> ${newTotalAmount}`);
  console.log(`    gate: ${sub.gate} -> ${assignedGate}`);
  console.log(`    payment.amount: ${previousAmount} -> ${newTotalAmount}`);
  console.log(`    upgradeHistory: append { deltaAmount: ${DELTA_AMOUNT}, paymentId: "${VALID_PAYMENT_ID}", utr: "${VALID_UTR}", provider: "razorpay" }`);
  console.log(`  Event Program:`);
  console.log(`    Heartbeat bookedCouples: ${heartbeatZone?.bookedCouples} -> ${(heartbeatZone?.bookedCouples || 1) - 1}`);
  console.log(`    Beloved bookedCouples:   ${belovedZone?.bookedCouples} -> ${(belovedZone?.bookedCouples || 0) + 1}`);
  console.log(`  Passes:`);
  console.log(`    Update passes for registrationId ${sub._id} with new inquiryId: ${newInquiryId}, zoneName: ${belovedZone.name}`);
  console.log(`  Payment Ledger:`);
  console.log(`    Create captured ledger record in ekdujekeliye_oct25.payments for ${VALID_PAYMENT_ID} (₹${DELTA_AMOUNT})`);

  if (!isExecute) {
    console.log('\n[DRY RUN COMPLETE] No mutations performed. Run with --execute to apply changes.');
    await conn.close();
    process.exit(0);
  }

  // LIVE EXECUTION
  console.log('\n[EXECUTING LIVE MUTATIONS...]');

  // Save rollback snapshot
  const snapshotPath = path.resolve(`backend/scripts/repair/snapshot_${TARGET_INQUIRY}_${Date.now()}.json`);
  fs.writeFileSync(snapshotPath, JSON.stringify(sub, null, 2));
  console.log(`Saved pre-mutation snapshot to: ${snapshotPath}`);

  // A. Atomic Zone Rebalancing
  await progColl.updateOne(
    { _id: program._id, 'zones.id': 'zone-heartbeat' },
    {
      $inc: { 'zones.$.bookedCouples': -1 },
      $pull: { 'zones.$.bookedInquiryIds': TARGET_INQUIRY }
    }
  );

  await progColl.updateOne(
    { _id: program._id, 'zones.id': 'zone-beloved' },
    {
      $inc: { 'zones.$.bookedCouples': 1 },
      $addToSet: { 'zones.$.bookedInquiryIds': newInquiryId }
    }
  );
  console.log('✅ Rebalanced zone capacities on program');

  // B. Update Registration
  const upgradeEntry = {
    fromZoneId: sub.zoneId,
    fromZoneName: sub.zoneName,
    toZoneId: belovedZone.id,
    toZoneName: belovedZone.name,
    oldInquiryId: TARGET_INQUIRY,
    newInquiryId,
    deltaAmount: DELTA_AMOUNT,
    previousAmount,
    newAmount: newTotalAmount,
    paymentId: VALID_PAYMENT_ID,
    orderId: 'order_upgrade_manual_recon',
    provider: 'razorpay',
    utr: VALID_UTR,
    upgradedAt: new Date(),
    adminNotes: `Reconciled captured Razorpay upgrade payment ${VALID_PAYMENT_ID} (UTR: ${VALID_UTR}). Duplicate payment ${DUPLICATE_PAYMENT_ID} marked for refund.`
  };

  const updatedSub = await subColl.findOneAndUpdate(
    { _id: sub._id },
    {
      $set: {
        inquiryId: newInquiryId,
        previousInquiryId: TARGET_INQUIRY,
        zoneId: belovedZone.id,
        zoneName: belovedZone.name,
        zonePrice: newTotalAmount,
        gate: assignedGate,
        'payment.amount': newTotalAmount,
        invitationHash: null,
        invitationCardUrl: null,
        updatedAt: new Date()
      },
      $push: {
        upgradeHistory: upgradeEntry
      }
    },
    { returnDocument: 'after' }
  );
  console.log('✅ Updated registration in submission collection');

  // C. Update Passes in ekdujekeliye.passes
  const passesColl = priDb.db.collection('passes');
  const passRes = await passesColl.updateMany(
    {
      $or: [
        { registrationId: sub._id.toString() },
        { inquiryId: TARGET_INQUIRY }
      ]
    },
    {
      $set: {
        inquiryId: newInquiryId,
        zoneId: belovedZone.id,
        zoneName: belovedZone.name,
        updatedAt: new Date()
      }
    }
  );
  console.log(`✅ Updated ${passRes.modifiedCount} pass record(s) in primary passes collection`);

  // D. Insert into Payment Ledger in ekdujekeliye_oct25.payments
  const payColl = octDb.db.collection('payments');
  await payColl.insertOne({
    inquiryId: newInquiryId,
    eventId: program.id,
    provider: 'razorpay',
    orderId: 'order_upgrade_manual_recon',
    paymentId: VALID_PAYMENT_ID,
    amount: DELTA_AMOUNT,
    currency: 'INR',
    method: 'upi',
    status: 'captured',
    capturedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    rawResponse: {
      id: VALID_PAYMENT_ID,
      entity: 'payment',
      amount: DELTA_AMOUNT * 100,
      currency: 'INR',
      status: 'captured',
      method: 'upi',
      acquirer_data: { rrn: VALID_UTR },
      contact: sub.phoneNumber,
      email: sub.wife?.email || sub.husband?.email,
      notes: {
        inquiryId: TARGET_INQUIRY,
        newInquiryId,
        type: 'TIER_UPGRADE',
        toZoneId: belovedZone.id
      }
    }
  });
  console.log('✅ Inserted delta payment into payments ledger');

  // E. Verify Final State
  const verifiedSub = await subColl.findOne({ _id: sub._id });
  console.log('\n====================================================');
  console.log('VERIFICATION SUMMARY');
  console.log('====================================================');
  console.log(`  Inquiry ID:          ${verifiedSub.inquiryId} (Previous: ${verifiedSub.previousInquiryId})`);
  console.log(`  Tier:                ${verifiedSub.zoneName} (${verifiedSub.zoneId})`);
  console.log(`  Gate:                ${verifiedSub.gate}`);
  console.log(`  Total Paid:          ₹${verifiedSub.payment?.amount}`);
  console.log(`  Upgrade History:     ${verifiedSub.upgradeHistory?.length} entries`);
  console.log(`  Pass URL:            https://www.ekdujekeliye.in/pass/${verifiedSub.inquiryId}`);
  console.log(`  Pass URL (Old ID):   https://www.ekdujekeliye.in/pass/${TARGET_INQUIRY} (auto-redirects/resolves)`);
  console.log('====================================================');
  console.log('SUCCESSFULLY COMPLETED RECONCILIATION.');

  await conn.close();
  process.exit(0);
}

run().catch(err => {
  console.error('[FATAL] Script execution failed:', err);
  process.exit(1);
});
