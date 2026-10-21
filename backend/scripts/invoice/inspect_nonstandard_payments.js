import mongoose from 'mongoose';
import fs from 'fs';

async function inspect() {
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

  const distinctAmounts = await octDb.collection('submission').distinct('payment.amount', { status: 'approved' });
  console.log('Distinct payment.amount in approved submissions:', distinctAmounts);

  const nonStandard = await octDb.collection('submission').find({
    status: 'approved',
    'payment.amount': { $nin: [999, 1499, 2499, 3999, 5999] }
  }).project({
    inquiryId: 1,
    zoneName: 1,
    zonePrice: 1,
    payment: 1,
    upgradedFrom: 1,
    upgradeHistory: 1,
    originalTier: 1,
    upgradeAmount: 1,
    paymentHistory: 1,
    payments: 1
  }).toArray();

  console.log('Total non-standard payment.amount records:', nonStandard.length);
  console.log('All non-standard records:');
  nonStandard.forEach((r, idx) => {
    console.log(`${idx + 1}. ${r.inquiryId} | Tier: ${r.zoneName} (Standard: ₹${r.zonePrice}) | Paid Amount: ₹${r.payment?.amount} | PaidAt: ${r.payment?.paidAt || r.payment?.createdAt}`);
  });

  // Check specifically for amount 500 or 200 or any other
  const amt500 = nonStandard.filter(r => r.payment?.amount === 500);
  const amt200 = nonStandard.filter(r => r.payment?.amount === 200);
  console.log(`\nCount with payment.amount = 500: ${amt500.length}`);
  console.log(`Count with payment.amount = 200: ${amt200.length}`);

  if (amt500.length > 0) {
    console.log('\nDetails of amount 500 records:');
    console.log(JSON.stringify(amt500, null, 2));
  }

  if (amt200.length > 0) {
    console.log('\nDetails of amount 200 records:');
    console.log(JSON.stringify(amt200, null, 2));
  }

  // Also check if there are upgraded records in general
  const upgraded = await octDb.collection('submission').find({
    status: 'approved',
    $or: [
      { upgradedFrom: { $exists: true } },
      { upgradeHistory: { $exists: true, $ne: [] } },
      { 'payment.notes': { $regex: /upgrade/i } },
      { upgradeAmount: { $exists: true } }
    ]
  }).project({
    inquiryId: 1,
    zoneName: 1,
    zonePrice: 1,
    payment: 1,
    upgradedFrom: 1,
    upgradeHistory: 1,
    upgradeAmount: 1
  }).toArray();

  console.log(`\nTotal records with upgrade metadata: ${upgraded.length}`);
  if (upgraded.length > 0) {
    console.log('Sample upgraded records:', JSON.stringify(upgraded.slice(0, 5), null, 2));
  }

  // Let's check audit_upgrades_report.json or other audit scripts already in the folder
  await mongoose.disconnect();
}

inspect().catch(console.error);
