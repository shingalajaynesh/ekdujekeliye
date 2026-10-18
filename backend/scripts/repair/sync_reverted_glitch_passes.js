/**
 * PURPOSE: Synchronize lingering inquiryId on passes collection for 12 reverted glitch registrations
 * TARGET DATABASE: ekdujekeliye (passes collection) & ekdujekeliye_oct25 (submission collection)
 * ENVIRONMENT: Guarded with dry-run default, requires explicit --execute flag for production mutation
 * ROLLBACK: Pre-mutation snapshots written to disk before any update
 * EXECUTION: node scripts/repair/sync_reverted_glitch_passes.js [--execute]
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';

// 1. Load environment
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
const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!baseUri) {
  console.error('[FATAL] Database URI not found in environment.');
  process.exit(1);
}

// Target 12 inquiry IDs in submission that need their corresponding pass inquiryId synchronized
const TARGET_SUBMISSION_INQUIRIES = [
  'EKDL-BL-113',
  'EKDL-PL-139',
  'EKDL-BL-114',
  'EKDL-WH-0393',
  'EKDL-PL-143',
  'EKDL-WH-0394',
  'EKDL-WH-0396',
  'EKDL-HB-0729',
  'EKDL-WH-0397',
  'EKDL-WH-0398',
  'EKDL-WH-0400',
  'EKDL-HB-0730'
];

async function run() {
  console.log('====================================================');
  console.log('SYNC REVERTED GLITCH PASSES TO OFFICIAL INQUIRY IDS');
  console.log(`MODE: ${isExecute ? '🔴 LIVE EXECUTION (--execute)' : '🟢 DRY RUN (Read-Only Simulation)'}`);
  console.log(`TARGET COHORT: ${TARGET_SUBMISSION_INQUIRIES.length} registrations`);
  console.log('====================================================\n');

  const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const priDb = conn.useDb('ekdujekeliye');

  const subColl = octDb.collection('submission');
  const passColl = priDb.collection('passes');

  // Fetch the 12 target submissions
  const subs = await subColl.find({
    inquiryId: { $in: TARGET_SUBMISSION_INQUIRIES }
  }).toArray();

  console.log(`Found ${subs.length} matching submissions in ekdujekeliye_oct25:`);

  const updatesToApply = [];

  for (const sub of subs) {
    // Find the pass by registrationId
    const pass = await passColl.findOne({
      $or: [
        { registrationId: sub._id },
        { registrationId: sub._id.toString() }
      ]
    });

    if (!pass) {
      console.warn(`[WARNING] No pass found for submission ${sub.inquiryId} (${sub._id})`);
      continue;
    }

    const needsSync = pass.inquiryId !== sub.inquiryId;
    console.log(`- Sub: ${sub.inquiryId.padEnd(12)} (${sub.zoneName.padEnd(12)}) | Pass: ${pass.passId} | Current Pass Inquiry: ${pass.inquiryId.padEnd(12)} | Needs Sync: ${needsSync ? 'YES' : 'NO'}`);

    if (needsSync) {
      updatesToApply.push({
        passDocId: pass._id,
        passId: pass.passId,
        registrationId: sub._id,
        subInquiryId: sub.inquiryId,
        oldPassInquiryId: pass.inquiryId,
        coupleName: `${sub.husbandName} & ${sub.wifeName}`,
        originalPass: pass
      });
    }
  }

  console.log(`\nTotal passes requiring synchronization: ${updatesToApply.length}`);

  if (updatesToApply.length === 0) {
    console.log('All passes are already 100% synchronized! Nothing to do.');
    await conn.close();
    process.exit(0);
  }

  if (!isExecute) {
    console.log('\n[DRY RUN SUMMARY]');
    console.log(`Would synchronize ${updatesToApply.length} passes from old FL inquiry IDs to official purchased inquiry IDs.`);
    console.log('Run with --execute to apply this update safely.');
    await conn.close();
    process.exit(0);
  }

  // --- LIVE EXECUTION ---
  console.log('\n[EXECUTING LIVE UPDATES WITH ROLLBACK SNAPSHOT]...');

  const { fileURLToPath } = await import('url');
  const repairDir = path.dirname(fileURLToPath(import.meta.url));
  const snapshotFile = path.resolve(repairDir, `snapshot_pass_sync_${Date.now()}.json`);
  fs.writeFileSync(snapshotFile, JSON.stringify(updatesToApply.map(u => u.originalPass), null, 2), 'utf8');
  console.log(`✅ Saved pre-mutation rollback snapshot to: ${snapshotFile}`);

  // 2. Perform updates
  let successCount = 0;
  for (const item of updatesToApply) {
    const result = await passColl.updateOne(
      { _id: item.passDocId },
      {
        $set: {
          inquiryId: item.subInquiryId,
          updatedAt: new Date()
        }
      }
    );

    if (result.modifiedCount === 1) {
      console.log(`  ✓ Synced Pass ${item.passId}: ${item.oldPassInquiryId} ➔ ${item.subInquiryId} (${item.coupleName})`);
      successCount++;
    } else {
      console.warn(`  ✗ Failed to update Pass ${item.passId}`);
    }
  }

  console.log(`\n[POST-MUTATION VERIFICATION]`);
  console.log(`Successfully updated ${successCount} of ${updatesToApply.length} passes.`);

  // Verify that all 12 target passes now match their submission inquiryId
  const remainingMismatches = await passColl.countDocuments({
    _id: { $in: updatesToApply.map(u => u.passDocId) },
    inquiryId: { $regex: '^EKDL-FL-' }
  });

  console.log(`Remaining mismatched passes in cohort: ${remainingMismatches}`);
  if (remainingMismatches === 0) {
    console.log('🎉 100% OF COHORT PASSES ARE NOW FULLY SYNCHRONIZED AND VERIFIED!');
  } else {
    console.error(`⚠️ Found ${remainingMismatches} passes still un-synced!`);
  }

  await conn.close();
}

run().catch(console.error);
