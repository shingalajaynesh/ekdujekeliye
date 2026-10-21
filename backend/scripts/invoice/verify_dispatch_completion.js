import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const TEAM100_EXCLUDED_INQUIRY_IDS = [
  'EKDL-HB-0512', 'EKDL-HB-0515', 'EKDL-HB-0517', 'EKDL-HB-0518',
  'EKDL-HB-0519', 'EKDL-HB-0524', 'EKDL-HB-0525', 'EKDL-HB-0528',
  'EKDL-HB-0530', 'EKDL-HB-0531', 'EKDL-HB-0532', 'EKDL-HB-0533',
  'EKDL-HB-0534', 'EKDL-HB-0535', 'EKDL-HB-0539', 'EKDL-HB-0576',
  'EKDL-HB-0786', 'EKDL-HB-0804', 'EKDL-HB-0821', 'EKDL-HB-0824',
  'EKDL-HB-0825'
];

async function verify() {
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  const totalDispatched = await octDb.collection('submission').countDocuments({
    status: 'approved',
    'invoice.whatsappDispatchedAt': { $exists: true }
  });

  const team100Dispatched = await octDb.collection('submission').countDocuments({
    inquiryId: { $in: TEAM100_EXCLUDED_INQUIRY_IDS },
    'invoice.whatsappDispatchedAt': { $exists: true }
  });

  const tierBreakdown = await octDb.collection('submission').aggregate([
    {
      $match: {
        status: 'approved',
        'invoice.whatsappDispatchedAt': { $exists: true }
      }
    },
    {
      $group: {
        _id: '$zoneName',
        count: { $sum: 1 }
      }
    },
    { $sort: { count: -1 } }
  ]).toArray();

  const remainingUndispatched = await octDb.collection('submission').countDocuments({
    status: 'approved',
    'invoice.url': { $exists: true, $ne: null },
    'invoice.whatsappDispatchedAt': { $exists: false },
    inquiryId: { $nin: TEAM100_EXCLUDED_INQUIRY_IDS }
  });

  console.log('====================================================');
  console.log('WHATSAPP INVOICE & PASS REMINDER DISPATCH AUDIT');
  console.log('====================================================');
  console.log(`Total Online Couples Dispatched : ${totalDispatched} / 1425`);
  console.log(`Remaining in Queue              : ${remainingUndispatched}`);
  console.log(`Team 100 Cash Couples Dispatched : ${team100Dispatched} (MUST BE 0)`);
  console.log('----------------------------------------------------');
  console.log('Breakdown by Tier:');
  tierBreakdown.forEach(t => {
    console.log(`  • ${t._id.padEnd(16)} : ${t.count} couples`);
  });
  console.log('====================================================');

  await mongoose.disconnect();
}

verify().catch(console.error);
