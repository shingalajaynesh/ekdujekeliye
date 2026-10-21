import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function checkPhotoUrls() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.useDb('ekdujekeliye_oct25');
  const col = db.collection('submission');

  const tiers = ['zone-forever-love', 'zone-beloved', 'zone-pure-love'];

  for (const tier of tiers) {
    const records = await col.find({
      zoneId: tier,
      $or: [{ status: 'approved' }, { 'payment.status': 'captured' }]
    }).toArray();

    const unprinted = records.filter(r => !r.frameExportStatus || r.frameExportStatus === 'NOT_EXPORTED');
    const modified = records.filter(r => r.frameExportStatus === 'MODIFIED');

    const toCheck = [...unprinted, ...modified];
    console.log(`\nChecking ${toCheck.length} unprinted + modified photo URLs in ${tier}...`);

    let missing = 0;
    let validR2 = 0;
    let localApi = 0;
    let other = 0;

    for (const s of toCheck) {
      const p = s.couplePhoto;
      if (!p) {
        console.log(`  [MISSING PHOTO] ${s.inquiryId} has no couplePhoto!`);
        missing++;
      } else if (p.includes('r2.dev') || p.includes('media.ekdujekeliye.in')) {
        validR2++;
      } else if (p.startsWith('/api/') || p.startsWith('api/')) {
        localApi++;
      } else {
        other++;
        console.log(`  [OTHER URL] ${s.inquiryId}: ${p.slice(0, 60)}...`);
      }
    }

    console.log(`Results for ${tier}: Total=${toCheck.length}, Missing=${missing}, R2=${validR2}, LocalApi=${localApi}, Other=${other}`);
  }

  await mongoose.disconnect();
}

checkPhotoUrls().catch(console.error);
