import fs from 'fs';
import mongoose from 'mongoose';

async function verifyAll() {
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

  // Count submissions with invoice.url
  const totalInvoiced = await octDb.collection('submission').countDocuments({
    status: 'approved',
    'invoice.url': { $exists: true, $ne: null }
  });
  console.log('Total Approved Submissions with Invoice URL in DB:', totalInvoiced);

  // Breakdown by Tier
  const tierInvoiced = await octDb.collection('submission').aggregate([
    { $match: { status: 'approved', 'invoice.url': { $exists: true, $ne: null } } },
    { $group: { _id: '$zoneName', count: { $sum: 1 }, totalGross: { $sum: '$invoice.grossAmount' }, totalTax: { $sum: '$invoice.totalTax' } } }
  ]).toArray();

  console.log('\n--- INVOICE GENERATION SUMMARY BY TIER ---');
  let sumCount = 0;
  let sumGross = 0;
  let sumTax = 0;
  for (const t of tierInvoiced) {
    console.log(`Tier: ${(t._id || 'Unknown').padEnd(14)} | Invoiced: ${String(t.count).padStart(4)} | Gross: ₹${t.totalGross.toLocaleString('en-IN')} | Tax: ₹${t.totalTax.toFixed(2)}`);
    sumCount += t.count;
    sumGross += t.totalGross;
    sumTax += t.totalTax;
  }
  console.log('----------------------------------------------------');
  console.log(`TOTAL INVOICED: ${sumCount} couples | Gross: ₹${sumGross.toLocaleString('en-IN')} | Total 18% GST: ₹${sumTax.toFixed(2)}`);

  // Verify Team 100 exclusions (must be 0 invoiced)
  const TEAM100_EXCLUDED_INQUIRY_IDS = [
    'EKDL-HB-0512', 'EKDL-HB-0515', 'EKDL-HB-0517', 'EKDL-HB-0518',
    'EKDL-HB-0519', 'EKDL-HB-0524', 'EKDL-HB-0525', 'EKDL-HB-0528',
    'EKDL-HB-0530', 'EKDL-HB-0531', 'EKDL-HB-0532', 'EKDL-HB-0533',
    'EKDL-HB-0534', 'EKDL-HB-0535', 'EKDL-HB-0539', 'EKDL-HB-0576',
    'EKDL-HB-0786', 'EKDL-HB-0804', 'EKDL-HB-0821', 'EKDL-HB-0824',
    'EKDL-HB-0825'
  ];

  const team100Invoiced = await octDb.collection('submission').countDocuments({
    inquiryId: { $in: TEAM100_EXCLUDED_INQUIRY_IDS },
    'invoice.url': { $exists: true, $ne: null }
  });
  console.log('\nTeam 100 Invoiced Count (Must be 0):', team100Invoiced);

  await mongoose.disconnect();
}

verifyAll().catch(console.error);
