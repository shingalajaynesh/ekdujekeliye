/**
 * PURPOSE: Reconcile and execute ticket tier upgrade for Mansaravipul to Forever Love tier (₹4,999, Delta ₹1,500)
 * COLLECTIONS: submission, program, payments (ekdujekeliye_oct25), passes (ekdujekeliye)
 * ENVIRONMENT: Guarded with dry-run default, requires explicit --execute flag for production mutation
 * ROLLBACK: Saves pre-mutation snapshot before applying changes
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';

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
const CURRENT_INQUIRY = 'EKDL-BL-161';
const ROOT_INQUIRY = 'EKDL-HB-0693';
const PAYMENT_ID = 'pay_TpHu2MsVObNl8s';
const UTR = '131482572535';
const DELTA_AMOUNT = 1500;
const TARGET_ZONE_ID = 'zone-forever-love';

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!baseUri) {
  console.error('[FATAL] Database connection URI not found.');
  process.exit(1);
}

async function run() {
  console.log('====================================================');
  console.log(`TIER UPGRADE TO FOREVER LOVE (₹4,999)`);
  console.log(`REGISTRATION: ${CURRENT_INQUIRY} (Root: ${ROOT_INQUIRY})`);
  console.log(`PAYMENT: ${PAYMENT_ID} | UTR: ${UTR} | DELTA: ₹${DELTA_AMOUNT}`);
  console.log(`MODE: ${isExecute ? '🔴 LIVE MUTATION (--execute)' : '🟢 DRY-RUN (Safe Read-Only)'}`);
  console.log('====================================================\n');

  const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const priDb = conn.useDb('ekdujekeliye');

  // 1. Fetch registration
  const subColl = octDb.db.collection('submission');
  const sub = await subColl.findOne({
    $or: [
      { inquiryId: CURRENT_INQUIRY },
      { previousInquiryId: ROOT_INQUIRY }
    ]
  });

  if (!sub) {
    console.error(`[ERROR] Registration ${CURRENT_INQUIRY} / ${ROOT_INQUIRY} not found.`);
    await conn.close();
    process.exit(1);
  }

  console.log('[CURRENT REGISTRATION]');
  console.log(`  Inquiry ID: ${sub.inquiryId}`);
  console.log(`  Previous Inquiry ID: ${sub.previousInquiryId}`);
  console.log(`  Couple: ${sub.husbandName} & ${sub.wifeName}`);
  console.log(`  Current Zone: ${sub.zoneName} (${sub.zoneId}) - Price: ₹${sub.zonePrice}`);
  console.log(`  Current Paid: ₹${sub.payment?.amount}`);

  // 2. Fetch program
  const progColl = octDb.db.collection('program');
  const program = await progColl.findOne({ id: sub.programId });
  const belovedZone = program?.zones?.find(z => z.id === 'zone-beloved');
  const flZone = program?.zones?.find(z => z.id === TARGET_ZONE_ID);

  if (!flZone) {
    console.error(`[ERROR] Target zone "${TARGET_ZONE_ID}" not found.`);
    await conn.close();
    process.exit(1);
  }

  console.log('\n[CAPACITY CHECK]');
  console.log(`  Beloved:      ${belovedZone?.bookedCouples}/${belovedZone?.capacity}`);
  console.log(`  Forever Love: ${flZone?.bookedCouples}/${flZone?.capacity} (Available: ${(flZone?.capacity || 0) - (flZone?.bookedCouples || 0)})`);

  // Check if already in Forever Love
  if (sub.zoneId === TARGET_ZONE_ID) {
    console.log('\n[NOTICE] Registration is already in Forever Love tier.');
    await conn.close();
    process.exit(0);
  }

  // 3. Determine next Forever Love sequence (EKDL-FL-xxx)
  const existingFL = await subColl.find({
    inquiryId: { $regex: '^EKDL-FL-' }
  }).toArray();

  let maxNum = 0;
  existingFL.forEach(doc => {
    const match = doc.inquiryId.match(/^EKDL-FL-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });

  const nextSeq = maxNum + 1;
  const newInquiryId = `EKDL-FL-${String(nextSeq).padStart(3, '0')}`;
  console.log(`\n[NEW INQUIRY ID ALLOCATION]`);
  console.log(`  Highest existing EKDL-FL: ${maxNum}`);
  console.log(`  Allocated New Inquiry ID: ${newInquiryId}`);

  const assignedGate = flZone.gate || 'Gate B1';
  const newTotalAmount = Number(flZone.price); // 4999
  const previousAmount = Number(sub.payment?.amount || 3499);

  console.log(`\n[PLANNED MUTATIONS]`);
  console.log(`  Registration:`);
  console.log(`    inquiryId: ${sub.inquiryId} -> ${newInquiryId}`);
  console.log(`    previousInquiryId: ${sub.inquiryId} (root: ${ROOT_INQUIRY})`);
  console.log(`    zoneId: ${sub.zoneId} -> ${flZone.id}`);
  console.log(`    zoneName: ${sub.zoneName} -> ${flZone.name}`);
  console.log(`    zonePrice: ${sub.zonePrice} -> ${newTotalAmount}`);
  console.log(`    gate: ${sub.gate} -> ${assignedGate}`);
  console.log(`    payment.amount: ${previousAmount} -> ${newTotalAmount}`);
  console.log(`    upgradeHistory: append { deltaAmount: ${DELTA_AMOUNT}, paymentId: "${PAYMENT_ID}", utr: "${UTR}", newAmount: ${newTotalAmount} }`);
  console.log(`  Event Program:`);
  console.log(`    Beloved bookedCouples:      ${belovedZone?.bookedCouples} -> ${(belovedZone?.bookedCouples || 1) - 1}`);
  console.log(`    Forever Love bookedCouples: ${flZone?.bookedCouples} -> ${(flZone?.bookedCouples || 0) + 1}`);
  console.log(`  Passes:`);
  console.log(`    Update pass for registrationId ${sub._id} with inquiryId: ${newInquiryId}, zoneName: ${flZone.name}`);
  console.log(`  Payment Ledger:`);
  console.log(`    Record captured payment in payments ledger for ${PAYMENT_ID} (₹${DELTA_AMOUNT})`);

  if (!isExecute) {
    console.log('\n[DRY RUN COMPLETE] No mutations performed. Run with --execute to apply changes.');
    await conn.close();
    process.exit(0);
  }

  // LIVE MUTATION
  console.log('\n[EXECUTING LIVE MUTATIONS...]');

  // Save rollback snapshot
  const snapshotPath = path.resolve(`backend/scripts/repair/snapshot_${sub.inquiryId}_${Date.now()}.json`);
  fs.writeFileSync(snapshotPath, JSON.stringify(sub, null, 2));
  console.log(`Saved pre-mutation snapshot to: ${snapshotPath}`);

  // A. Rebalance capacity
  await progColl.updateOne(
    { _id: program._id, 'zones.id': 'zone-beloved' },
    {
      $inc: { 'zones.$.bookedCouples': -1 },
      $pull: { 'zones.$.bookedInquiryIds': sub.inquiryId }
    }
  );

  await progColl.updateOne(
    { _id: program._id, 'zones.id': TARGET_ZONE_ID },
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
    toZoneId: flZone.id,
    toZoneName: flZone.name,
    oldInquiryId: sub.inquiryId,
    newInquiryId,
    deltaAmount: DELTA_AMOUNT,
    previousAmount,
    newAmount: newTotalAmount,
    paymentId: PAYMENT_ID,
    orderId: 'order_upgrade_fl_recon',
    provider: 'razorpay',
    utr: UTR,
    upgradedAt: new Date(),
    adminNotes: `Reconciled captured Razorpay upgrade payment ${PAYMENT_ID} (UTR: ${UTR}) to Forever Love tier.`
  };

  // Keep previousInquiryIds array or preserve root
  const allPrevious = [ROOT_INQUIRY, sub.inquiryId, sub.previousInquiryId].filter(Boolean);
  const uniquePrevious = [...new Set(allPrevious)];

  await subColl.updateOne(
    { _id: sub._id },
    {
      $set: {
        inquiryId: newInquiryId,
        previousInquiryId: sub.inquiryId,
        legacyInquiryIds: uniquePrevious,
        zoneId: flZone.id,
        zoneName: flZone.name,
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
    }
  );
  console.log('✅ Updated registration in submission collection');

  // C. Update Pass
  const passesColl = priDb.db.collection('passes');
  const passRes = await passesColl.updateOne(
    {
      $or: [
        { registrationId: sub._id },
        { registrationId: sub._id.toString() },
        { inquiryId: sub.inquiryId },
        { inquiryId: ROOT_INQUIRY }
      ]
    },
    {
      $set: {
        inquiryId: newInquiryId,
        zoneId: flZone.id,
        zoneName: flZone.name,
        updatedAt: new Date()
      }
    }
  );
  console.log(`✅ Updated pass record in primary passes collection (matched: ${passRes.matchedCount})`);

  // D. Insert into Payments Ledger
  const payColl = octDb.db.collection('payments');
  await payColl.insertOne({
    inquiryId: newInquiryId,
    eventId: program.id,
    provider: 'razorpay',
    orderId: 'order_upgrade_fl_recon',
    paymentId: PAYMENT_ID,
    amount: DELTA_AMOUNT,
    currency: 'INR',
    method: 'upi',
    status: 'captured',
    capturedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    rawResponse: {
      id: PAYMENT_ID,
      entity: 'payment',
      amount: DELTA_AMOUNT * 100,
      currency: 'INR',
      status: 'captured',
      method: 'upi',
      acquirer_data: { rrn: UTR },
      contact: sub.phoneNumber,
      email: sub.wife?.email || sub.husband?.email,
      notes: {
        inquiryId: sub.inquiryId,
        newInquiryId,
        type: 'TIER_UPGRADE',
        toZoneId: flZone.id
      }
    }
  });
  console.log('✅ Inserted delta payment into payments ledger');

  // E. Final verification
  const finalSub = await subColl.findOne({ _id: sub._id });
  const finalPass = await passesColl.findOne({ registrationId: sub._id });

  console.log('\n====================================================');
  console.log('FINAL VERIFICATION SUMMARY');
  console.log('====================================================');
  console.log(`  Inquiry ID:          ${finalSub.inquiryId}`);
  console.log(`  Previous IDs:        ${finalSub.previousInquiryId} (Legacy: ${finalSub.legacyInquiryIds?.join(', ')})`);
  console.log(`  Tier:                ${finalSub.zoneName} (${finalSub.zoneId})`);
  console.log(`  Gate:                ${finalSub.gate}`);
  console.log(`  Total Paid:          ₹${finalSub.payment?.amount}`);
  console.log(`  Upgrade History:     ${finalSub.upgradeHistory?.length} total upgrades`);
  console.log(`  Pass ID:             ${finalPass?.passId} (Tier: ${finalPass?.zoneName})`);
  console.log(`  Pass URL (New):      https://www.ekdujekeliye.in/pass/${finalSub.inquiryId}`);
  console.log(`  Pass URL (BL ID):    https://www.ekdujekeliye.in/pass/${sub.inquiryId}`);
  console.log(`  Pass URL (Original): https://www.ekdujekeliye.in/pass/${ROOT_INQUIRY}`);
  console.log('====================================================');

  await conn.close();
  process.exit(0);
}

run().catch(err => {
  console.error('[FATAL] Upgrade to Forever Love failed:', err);
  process.exit(1);
});
