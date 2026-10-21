import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function checkFalseModified() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.useDb('ekdujekeliye_oct25');
  const col = db.collection('submission');

  const records = await col.find({
    frameExportStatus: 'MODIFIED',
    $or: [{ frameExportedAt: null }, { frameExportedAt: { $exists: false } }]
  }).toArray();

  console.log(`\nRecords with frameExportStatus === 'MODIFIED' but frameExportedAt === null (Never Printed): ${records.length}`);
  const byTier = {};
  records.forEach(r => {
    byTier[r.zoneId] = (byTier[r.zoneId] || 0) + 1;
  });
  console.log('Breakdown by tier:', byTier);

  console.log('\nSample records:');
  records.slice(0, 10).forEach(r => {
    console.log(`- ${r.inquiryId} (${r.zoneId}) | ${r.husbandName} & ${r.wifeName} | UpdatedAt: ${r.updatedAt ? new Date(r.updatedAt).toISOString() : 'N/A'}`);
  });

  await mongoose.disconnect();
}

checkFalseModified().catch(console.error);
