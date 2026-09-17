/**
 * Operational Repair Script: Reset Bhavnagar 77 Failed Export Batch to NOT_EXPORTED
 * 
 * Purpose: Reset the 77 Bhavnagar registrations whose zip download failed on Sept 17, 2026
 * Collection: submission (Registration)
 * Environment: Production (requires --prod and --execute)
 * Rollback: Re-mark with markFramesExported(ids, undefined, 'EXPORTED')
 */

import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Load .env
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const k = trimmed.slice(0, idx).trim();
      const v = trimmed.slice(idx + 1).trim();
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

const isProd = process.argv.includes('--prod');
const isExecute = process.argv.includes('--execute');

const targetUri = isProd ? process.env.PROD_MONGO_URI : process.env.MONGO_URI;

if (!targetUri) {
  console.error('[Error] No database URI resolved.');
  process.exit(1);
}

const masked = targetUri.replace(/:\/\/.*@/, '://***:***@');
console.log(`====================================================`);
console.log(`Target Environment: ${isProd ? 'PRODUCTION' : 'TEST'}`);
console.log(`Execution Mode    : ${isExecute ? 'LIVE MUTATION (--execute)' : 'DRY RUN (Read Only)'}`);
console.log(`Target Database   : ${masked}`);
console.log(`====================================================\n`);

async function resetBhavnagarBatch() {
  await mongoose.connect(targetUri, { family: 4 });
  const db = mongoose.connection.db;

  const progId = 'prog-2026-09-19';

  // Target the exact 77 records exported at 17:53:47 IST (around 12:20 - 12:30 UTC)
  const targetFilter = {
    programId: progId,
    frameExportStatus: 'EXPORTED',
    frameExportedAt: {
      $gte: new Date('2026-09-17T12:20:00Z'),
      $lte: new Date('2026-09-17T12:30:00Z')
    }
  };

  const candidateDocs = await db.collection('submission').find(targetFilter).toArray();
  const targetIds = candidateDocs.map(d => d.inquiryId);

  console.log(`Found ${candidateDocs.length} records matching the 17:53:47 export batch.`);
  if (candidateDocs.length === 0) {
    console.log('No matching records found to reset.');
    await mongoose.disconnect();
    process.exit(0);
  }

  console.log(`First 5 IDs:`, targetIds.slice(0, 5).join(', '));
  console.log(`Last 5 IDs :`, targetIds.slice(-5).join(', '));

  if (!isExecute) {
    console.log('\n[DRY RUN COMPLETE] To apply this reset in production, run with: --prod --execute');
    await mongoose.disconnect();
    process.exit(0);
  }

  console.log(`\nApplying update: resetting ${targetIds.length} records to frameExportStatus='NOT_EXPORTED' and frameExportedAt=null...`);

  const updateResult = await db.collection('submission').updateMany(
    { inquiryId: { $in: targetIds } },
    {
      $set: {
        frameExportStatus: 'NOT_EXPORTED',
        frameExportedAt: null
      }
    }
  );

  console.log(`Updated successfully. Modified count: ${updateResult.modifiedCount}`);

  // Recalculate and print current cohort status for Bhavnagar
  const paidDocs = await db.collection('submission').find({
    programId: progId,
    $or: [{ status: 'approved' }, { 'payment.status': 'captured' }]
  }).toArray();

  const exportedCount = paidDocs.filter(s => s.frameExportStatus === 'EXPORTED').length;
  const unprintedCount = paidDocs.filter(s => !s.frameExportStatus || s.frameExportStatus === 'NOT_EXPORTED').length;
  const modifiedCount = paidDocs.filter(s => s.frameExportStatus === 'MODIFIED').length;

  console.log('\n=================== VERIFIED BHAVNAGAR COUNTS (PAID COHORT) ===================');
  console.log(`Total Paid Registrations: ${paidDocs.length}`);
  console.log(`Already Printed (EXPORTED): ${exportedCount}`);
  console.log(`New / Unprinted (NOT_EXPORTED): ${unprintedCount}`);
  console.log(`Modified: ${modifiedCount}`);
  console.log('================================================================================');

  await mongoose.disconnect();
  process.exit(0);
}

resetBhavnagarBatch().catch((err) => {
  console.error('Reset failed:', err);
  process.exit(1);
});
