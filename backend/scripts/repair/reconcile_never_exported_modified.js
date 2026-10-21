/**
 * PURPOSE: Reconcile registrations in dedicated ekdujekeliye_oct25 database that were
 * erroneously flagged with frameExportStatus: 'MODIFIED' despite having NEVER been exported/printed
 * (frameExportedAt is null/missing). Restores them to frameExportStatus: 'NOT_EXPORTED' so they
 * correctly appear as new unprinted orders for the print shop.
 *
 * COLLECTIONS: submission (in ekdujekeliye_oct25)
 * ENVIRONMENT: ekdujekeliye_oct25
 * ROLLBACK: Can re-flag matching inquiryIds with frameExportStatus: 'MODIFIED' if needed.
 * USAGE:
 *   Dry-run: node scripts/repair/reconcile_never_exported_modified.js
 *   Execute: node scripts/repair/reconcile_never_exported_modified.js --execute
 */

import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function reconcile() {
  const isExecute = process.argv.includes('--execute');
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  if (!uri) throw new Error('No Mongo URI configured');

  console.log('====================================================');
  console.log(`MODE: ${isExecute ? 'EXECUTE (Production Mutating)' : 'DRY-RUN (No changes will be written)'}`);
  console.log(`TARGET DATABASE: ekdujekeliye_oct25`);
  console.log('====================================================');

  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.useDb('ekdujekeliye_oct25');
  const col = db.collection('submission');

  const filter = {
    frameExportStatus: 'MODIFIED',
    $or: [{ frameExportedAt: null }, { frameExportedAt: { $exists: false } }]
  };

  const countBefore = await col.countDocuments(filter);
  console.log(`Found ${countBefore} records with frameExportStatus='MODIFIED' but frameExportedAt=null.`);

  if (countBefore === 0) {
    console.log('No records require reconciliation. System is already clean.');
    await mongoose.disconnect();
    return;
  }

  const samples = await col.find(filter).limit(5).toArray();
  console.log('Samples:');
  samples.forEach(s => console.log(`  - ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | zone: ${s.zoneId}`));

  if (!isExecute) {
    console.log('\n[DRY-RUN COMPLETE] To apply this fix, re-run with --execute');
    await mongoose.disconnect();
    return;
  }

  const result = await col.updateMany(filter, {
    $set: { frameExportStatus: 'NOT_EXPORTED' }
  });

  console.log(`\nUpdated ${result.modifiedCount} records to frameExportStatus: 'NOT_EXPORTED'.`);

  const countAfter = await col.countDocuments(filter);
  console.log(`Remaining un-reconciled count: ${countAfter} (should be 0).`);

  await mongoose.disconnect();
}

reconcile().catch(console.error);
