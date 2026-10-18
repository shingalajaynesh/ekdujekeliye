import fs from 'fs';
import mongoose from 'mongoose';

async function countNonPay() {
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

  // Let's count submissions where payment.paymentId does NOT start with 'pay_'
  const nonPay = await octDb.collection('submission').find({
    status: 'approved',
    $or: [
      { 'payment.paymentId': { $exists: false } },
      { 'payment.paymentId': null },
      { 'payment.paymentId': { $not: /^pay_/ } }
    ]
  }).toArray();

  console.log(`Approved submissions where paymentId does not start with 'pay_': ${nonPay.length}`);
  nonPay.forEach(s => console.log(s.inquiryId, s.zoneName, s.payment?.paymentId, s.payment?.amount, s.husbandName, s.createdAt));

  // What about payments where amount is 0 or undefined?
  const zeroOrMissing = await octDb.collection('submission').find({
    status: 'approved',
    $or: [
      { 'payment.amount': 0 },
      { 'payment.amount': { $exists: false } },
      { 'payment.amount': null }
    ]
  }).toArray();
  console.log(`Approved submissions with 0 or missing amount: ${zeroOrMissing.length}`);

  // What about recent registrations created or updated?
  // Let's check open document: 'd:\WEBSITE DEVELOPMENT\ekdujekeliye\backend\scripts\repair\reconcile_kuldip_gpay_tier_change.js'
  // and 'd:\WEBSITE DEVELOPMENT\ekdujekeliye\backend\scripts\invoice\audit_upgraded_pairs.js'

  await mongoose.disconnect();
}

countNonPay().catch(console.error);
