import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function testBackendPhotoUploadedQuery() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.useDb('ekdujekeliye_oct25');
  const col = db.collection('submission');

  // Exact query from admin-registration.controller.js when photo='uploaded'
  const filter = {
    couplePhoto: {
      $exists: true,
      $ne: null,
      $nin: ['', '/sample_couple.png'],
      $not: /sample_couple/i
    }
  };

  const results = await col.find(filter).toArray();
  console.log(`Total returned by photo='uploaded' across oct25 DB: ${results.length}`);

  const tiers = [
    { key: 'zone-forever-love', label: 'Forever Love', zipCount: 89 },
    { key: 'zone-beloved', label: 'Beloved', zipCount: 99 },
    { key: 'zone-pure-love', label: 'Pure Love', zipCount: 114 }
  ];

  for (const t of tiers) {
    const inTier = results.filter(r => r.zoneId === t.key);
    const paid = inTier.filter(r => r.status === 'approved' || r?.payment?.status === 'captured');
    const exported = paid.filter(r => r.frameExportStatus === 'EXPORTED');
    const modified = paid.filter(r => r.frameExportStatus === 'MODIFIED');
    const unprinted = paid.filter(r => !r.frameExportStatus || r.frameExportStatus === 'NOT_EXPORTED');

    console.log(`\n--- ${t.label} (ZIP had: ${t.zipCount}) ---`);
    console.log(`  Total returned by API: ${inTier.length} (Paid: ${paid.length})`);
    console.log(`  Already Printed (EXPORTED): ${exported.length}`);
    console.log(`  Adjusted (MODIFIED):        ${modified.length}`);
    console.log(`  New / Unprinted:            ${unprinted.length}`);
    console.log(`  Sum: ${exported.length + modified.length + unprinted.length}`);
    console.log(`  Exported + Modified:        ${exported.length + modified.length}`);
  }

  await mongoose.disconnect();
}

testBackendPhotoUploadedQuery().catch(console.error);
