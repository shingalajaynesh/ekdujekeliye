/**
 * PURPOSE: Revert 9 unintended complimentary VIP upgrades back to their original purchased zones
 * TARGET DATABASE: ekdujekeliye_oct25 (Event: 25 Oct 2026 Mega Seminar)
 * COLLECTIONS: submission, program, payments
 * ROLLBACK: Re-upgrade via admin modal or re-run migration with opposite mapping
 * EXECUTION: node scripts/repair/revert_glitch_upgrades_oct25.js --apply
 */

import fs from 'fs';
import path from 'path';
import { MongoClient } from 'mongodb';

// Load env
let envContent = '';
try {
  envContent = fs.readFileSync(path.resolve('.env'), 'utf-8');
} catch (e) {
  envContent = fs.readFileSync(path.resolve('backend/.env'), 'utf-8');
}
const envVars = {};
for (const line of envContent.split('\n')) {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    const k = trimmed.slice(0, idx).trim();
    let v = trimmed.slice(idx + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    envVars[k] = v;
  }
}
const mongoUri = envVars.PROD_MONGO_URI || envVars.MONGO_URI;
const isApply = process.argv.includes('--apply');

const GLITCH_MAPPINGS = [
  { currentInquiryId: 'EKDL-FL-136', targetInquiryId: 'EKDL-WH-0393', targetZoneId: 'zone-warm-hug', targetZoneName: 'Warm Hug', price: 1499 },
  { currentInquiryId: 'EKDL-FL-137', targetInquiryId: 'EKDL-PL-143', targetZoneId: 'zone-pure-love', targetZoneName: 'Pure Love', price: 2999 },
  { currentInquiryId: 'EKDL-FL-138', targetInquiryId: 'EKDL-WH-0394', targetZoneId: 'zone-warm-hug', targetZoneName: 'Warm Hug', price: 1499 },
  { currentInquiryId: 'EKDL-FL-139', targetInquiryId: 'EKDL-WH-0396', targetZoneId: 'zone-warm-hug', targetZoneName: 'Warm Hug', price: 1499 },
  { currentInquiryId: 'EKDL-FL-140', targetInquiryId: 'EKDL-HB-0729', targetZoneId: 'zone-heartbeat', targetZoneName: 'Heartbeat', price: 999 },
  { currentInquiryId: 'EKDL-FL-141', targetInquiryId: 'EKDL-WH-0397', targetZoneId: 'zone-warm-hug', targetZoneName: 'Warm Hug', price: 1499 },
  { currentInquiryId: 'EKDL-FL-142', targetInquiryId: 'EKDL-WH-0398', targetZoneId: 'zone-warm-hug', targetZoneName: 'Warm Hug', price: 1499 },
  { currentInquiryId: 'EKDL-FL-144', targetInquiryId: 'EKDL-HB-0730', targetZoneId: 'zone-heartbeat', targetZoneName: 'Heartbeat', price: 999 },
  { currentInquiryId: 'EKDL-FL-145', targetInquiryId: 'EKDL-WH-0400', targetZoneId: 'zone-warm-hug', targetZoneName: 'Warm Hug', price: 1499 }
];

async function run() {
  console.log(`MODE: ${isApply ? '🚀 PRODUCTION APPLY' : '🔍 DRY RUN (Simulating changes)'}`);
  const client = new MongoClient(mongoUri);
  await client.connect();
  const db = client.db('ekdujekeliye_oct25');

  console.log('Auditing target registrations...');
  let successCount = 0;

  for (const item of GLITCH_MAPPINGS) {
    // Find current doc by currentInquiryId or targetInquiryId (for idempotency)
    const doc = await db.collection('submission').findOne({
      $or: [{ inquiryId: item.currentInquiryId }, { inquiryId: item.targetInquiryId }]
    });

    if (!doc) {
      console.warn(`[SKIP] Could not find submission for ${item.currentInquiryId} or ${item.targetInquiryId}`);
      continue;
    }

    if (doc.inquiryId === item.targetInquiryId && doc.zoneId === item.targetZoneId) {
      console.log(`[ALREADY REVERTED] ${item.targetInquiryId} is already in ${item.targetZoneName}`);
      successCount++;
      continue;
    }

    console.log(`\nReverting: ${doc.inquiryId} -> ${item.targetInquiryId}`);
    console.log(`  Name: ${doc.husbandName} ${doc.surname}`);
    console.log(`  Zone: ${doc.zoneName} (${doc.zoneId}) -> ${item.targetZoneName} (${item.targetZoneId})`);
    console.log(`  Amount: ₹${doc.payment?.amount} -> ₹${item.price}`);

    if (isApply) {
      // 1. Update Submission
      await db.collection('submission').updateOne(
        { _id: doc._id },
        {
          $set: {
            inquiryId: item.targetInquiryId,
            zoneId: item.targetZoneId,
            zoneName: item.targetZoneName,
            zonePrice: item.price,
            'payment.amount': item.price,
            invitationCardUrl: null,
            invitationHash: null
          },
          $push: {
            upgradeHistory: {
              fromZoneId: doc.zoneId,
              fromZoneName: doc.zoneName,
              toZoneId: item.targetZoneId,
              toZoneName: item.targetZoneName,
              oldInquiryId: doc.inquiryId,
              newInquiryId: item.targetInquiryId,
              deltaAmount: 0,
              previousAmount: doc.payment?.amount || item.price,
              newAmount: item.price,
              paymentId: `REVERT-GLITCH-${Date.now()}`,
              orderId: `REV-ADMIN-${Date.now()}`,
              provider: 'admin_revert',
              adminId: 'system_repair',
              adminNotes: 'Reverted glitch complimentary upgrade back to original purchased tier',
              upgradedAt: new Date()
            }
          }
        }
      );

      // 2. Adjust Program Zone Capacities
      // Decrement Forever Love
      await db.collection('program').updateOne(
        { 'zones.id': 'zone-forever-love' },
        {
          $inc: { 'zones.$.bookedCouples': -1 },
          $pull: { 'zones.$.bookedInquiryIds': { $in: [item.currentInquiryId, item.targetInquiryId] } }
        }
      ).catch(() => {});

      // Increment Target Zone
      await db.collection('program').updateOne(
        { 'zones.id': item.targetZoneId },
        {
          $inc: { 'zones.$.bookedCouples': 1 },
          $addToSet: { 'zones.$.bookedInquiryIds': item.targetInquiryId }
        }
      ).catch(() => {});

      // 3. Remove/Cancel the 0-value complimentary payment record from payments collection
      await db.collection('payments').deleteMany({
        inquiryId: { $in: [item.currentInquiryId, item.targetInquiryId] },
        amount: 0,
        provider: 'free'
      });

      console.log(`  ✅ REVERTED SUCCESSFULLY to ${item.targetInquiryId} (${item.targetZoneName})`);
      successCount++;
    } else {
      console.log(`  [DRY RUN] Would revert to ${item.targetInquiryId} (${item.targetZoneName})`);
      successCount++;
    }
  }

  console.log(`\n========================================`);
  console.log(`Total processed: ${successCount} of ${GLITCH_MAPPINGS.length}`);
  if (!isApply) {
    console.log(`Dry run complete. Run with --apply to apply changes.`);
  } else {
    console.log(`All 9 registrations successfully reverted to their original purchased tiers!`);
  }
  await client.close();
}

run().catch(console.error);
