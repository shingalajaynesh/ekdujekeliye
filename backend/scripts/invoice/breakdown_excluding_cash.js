import fs from 'fs';
import mongoose from 'mongoose';

async function breakdownExcludingCash() {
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

  // Exact criteria for the 21 cash / offline records:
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

  const cashList = await octDb.collection('submission').find({
    status: 'approved',
    ...cashFilter
  }).toArray();

  console.log(`Verified Cash / Offline registrations count: ${cashList.length}`);
  const cashIds = new Set(cashList.map(c => c.inquiryId));

  // Breakdown of the 21 Cash registrations by Tier:
  const cashByTier = {};
  cashList.forEach(c => {
    cashByTier[c.zoneName] = (cashByTier[c.zoneName] || 0) + 1;
  });
  console.log('Cash / Team 100 registrations by Tier:', cashByTier);

  // Breakdown of Total (1445), Cash (21), and Pure Online (1424) by Tier:
  const allApproved = await octDb.collection('submission').find({
    status: 'approved',
    'payment.status': 'captured'
  }).toArray();

  const tierStats = {};
  allApproved.forEach(s => {
    const tier = s.zoneName || 'Unknown';
    if (!tierStats[tier]) {
      tierStats[tier] = { total: 0, cash: 0, online: 0, amounts: new Set() };
    }
    tierStats[tier].total++;
    tierStats[tier].amounts.add(s.payment?.amount);
    if (cashIds.has(s.inquiryId)) {
      tierStats[tier].cash++;
    } else {
      tierStats[tier].online++;
    }
  });

  console.log('\n--- FINAL RECONCILED TIER BREAKDOWN ---');
  let sumTotal = 0, sumCash = 0, sumOnline = 0;
  for (const [tier, data] of Object.entries(tierStats)) {
    console.log(`Tier: ${tier.padEnd(14)} | Total: ${String(data.total).padStart(4)} | Cash (Team100): ${String(data.cash).padStart(2)} | Online (To Send): ${String(data.online).padStart(4)} | Amounts: [${Array.from(data.amounts).join(', ')}]`);
    sumTotal += data.total;
    sumCash += data.cash;
    sumOnline += data.online;
  }
  console.log(`\nSUMMARY: Total Approved = ${sumTotal} | Cash/Team100 Excluded = ${sumCash} | Pure Online to Generate & Send = ${sumOnline}`);

  await mongoose.disconnect();
}

breakdownExcludingCash().catch(console.error);
