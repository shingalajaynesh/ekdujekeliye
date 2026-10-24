import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function testUnprinted() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.useDb('ekdujekeliye_oct25');
  const col = db.collection('submission');

  const tiers = [
    { key: 'zone-forever-love', label: 'Forever Love', zipCount: 89 },
    { key: 'zone-beloved', label: 'Beloved', zipCount: 99 },
    { key: 'zone-pure-love', label: 'Pure Love', zipCount: 114 },
    { key: 'zone-vvip-guest', label: 'Special VVIP Guest', zipCount: 1 }
  ];

  for (const tier of tiers) {
    console.log(`\n======================================================`);
    console.log(`TIER: ${tier.label} (${tier.key})`);
    console.log(`ZIP Manifest Count: ${tier.zipCount}`);
    console.log(`======================================================`);

    const allRecords = await col.find({ zoneId: tier.key }).toArray();
    const paidRecords = allRecords.filter(r => r.status === 'approved' || r?.payment?.status === 'captured');
    const pendingRecords = allRecords.filter(r => r.status !== 'approved' && r?.payment?.status !== 'captured');

    const exported = paidRecords.filter(r => r.frameExportStatus === 'EXPORTED');
    const modified = paidRecords.filter(r => r.frameExportStatus === 'MODIFIED');
    const unprinted = paidRecords.filter(r => !r.frameExportStatus || r.frameExportStatus === 'NOT_EXPORTED');

    console.log(`Total in DB: ${allRecords.length} (Paid: ${paidRecords.length}, Pending: ${pendingRecords.length})`);
    console.log(`Paid Breakdown:`);
    console.log(`  - Already Printed (EXPORTED): ${exported.length}`);
    console.log(`  - Adjusted (MODIFIED):        ${modified.length}`);
    console.log(`  - New / Unprinted (NOT_EXP):  ${unprinted.length}`);
    console.log(`  - Sum (Exported+Mod+Unprint): ${exported.length + modified.length + unprinted.length}`);

    // Check how many of the exported were in the zip
    const previouslyExportedInZip = paidRecords.filter(r => r.frameExportedAt);
    console.log(`\n  Records with frameExportedAt set in DB: ${previouslyExportedInZip.length} (Matches ZIP Count: ${previouslyExportedInZip.length === tier.zipCount ? 'YES EXACT MATCH!' : 'NO'})`);

    console.log(`\n  Unprinted items (${unprinted.length}):`);
    unprinted.forEach((u, i) => {
      console.log(`    ${i+1}. ${u.inquiryId} | ${u.husbandName} & ${u.wifeName} | RegDate: ${u.createdAt ? new Date(u.createdAt).toISOString().slice(0, 10) : 'N/A'}`);
    });

    console.log(`\n  Adjusted items (${modified.length}):`);
    modified.forEach((m, i) => {
      console.log(`    ${i+1}. ${m.inquiryId} | ${m.husbandName} & ${m.wifeName} | ExportedAt: ${m.frameExportedAt ? new Date(m.frameExportedAt).toISOString().slice(0, 16) : 'NEVER'} | AdjustedAt: ${m.updatedAt ? new Date(m.updatedAt).toISOString().slice(0, 16) : 'N/A'}`);
    });
  }

  await mongoose.disconnect();
}

testUnprinted().catch(console.error);
