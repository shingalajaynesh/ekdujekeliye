import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function listSampleCouples() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.useDb('ekdujekeliye_oct25');
  const col = db.collection('submission');

  for (const zone of ['zone-forever-love', 'zone-beloved', 'zone-pure-love']) {
    const list = await col.find({
      zoneId: zone,
      couplePhoto: /sample_couple/i,
      $or: [{ status: 'approved' }, { 'payment.status': 'captured' }]
    }).toArray();
    console.log(`\n--- ${zone} with placeholder sample_couple.png (${list.length}): ---`);
    list.forEach(r => console.log(`  ${r.inquiryId} | ${r.husbandName} & ${r.wifeName} | Phone: ${r.primaryMobile} | Status: ${r.frameExportStatus || 'NOT_EXPORTED'}`));
  }
  await mongoose.disconnect();
}

listSampleCouples().catch(console.error);
