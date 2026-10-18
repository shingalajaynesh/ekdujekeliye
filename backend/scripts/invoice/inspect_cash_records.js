import fs from 'fs';
import mongoose from 'mongoose';

async function inspectExactCashRecords() {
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

  // Let's find all records that matched our previous cash filter:
  const cashFilter = {
    $or: [
      { 'payment.provider': { $in: ['cash', 'offline'] } },
      { paymentMode: { $in: ['cash', 'offline'] } },
      { 'payment.method': { $in: ['cash', 'offline'] } },
      {
        team100MemberName: { $exists: true, $ne: null },
        'payment.provider': { $ne: 'razorpay' }
      }
    ]
  };

  const cashRecords = await octDb.collection('submission').find({
    status: 'approved',
    ...cashFilter
  }).toArray();

  console.log(`--- EXACT INSPECTION OF ALL ${cashRecords.length} CASH/OFFLINE RECORDS ---`);
  cashRecords.forEach((c, idx) => {
    console.log(`[#${idx + 1}] InquiryId: ${c.inquiryId}`);
    console.log(`     Couple: ${c.husbandName} & ${c.wifeName}`);
    console.log(`     Phone: ${c.phoneNumber}`);
    console.log(`     Tier (zoneName): ${c.zoneName} | zonePrice: ${c.zonePrice}`);
    console.log(`     Payment Amount: ${c.payment?.amount}`);
    console.log(`     Payment Provider: ${c.payment?.provider} | Payment Method: ${c.payment?.method || c.paymentMode}`);
    console.log(`     Payment ID: ${c.payment?.paymentId} | UTR: ${c.payment?.utr}`);
    console.log(`     Team 100: ${c.team100MemberName} (${c.team100ReferralCode})`);
    console.log(`     Admin Notes / Remarks: ${c.adminNotes || c.remarks || 'None'}`);
    console.log('----------------------------------------------------');
  });

  // Also check if there are other records with amount 999 that might be cash:
  const all999 = await octDb.collection('submission').find({
    status: 'approved',
    $or: [
      { 'payment.amount': 999 },
      { zonePrice: 999 },
      { zoneName: 'Heartbeat' }
    ]
  }).toArray();

  console.log(`Total Heartbeat / 999 approved submissions: ${all999.length}`);
  
  // Breakdown of providers for 999/Heartbeat:
  const hbProviders = {};
  all999.forEach(s => {
    const prov = s.payment?.provider || s.paymentMode || 'UNKNOWN';
    hbProviders[prov] = (hbProviders[prov] || 0) + 1;
  });
  console.log('Heartbeat (999) payment provider breakdown:', hbProviders);

  await mongoose.disconnect();
}

inspectExactCashRecords().catch(console.error);
