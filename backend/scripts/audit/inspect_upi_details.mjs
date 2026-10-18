import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Load .env
const candidatePaths = [path.resolve('.env'), path.resolve('backend', '.env')];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');

const upiSubs = await octDb.collection('submission').find({
  status: 'approved',
  'payment.provider': 'upi'
}).limit(10).toArray();

console.log('Sample 10 UPI Submissions:');
upiSubs.forEach(s => {
  console.log({
    inquiryId: s.inquiryId,
    amount: s.payment?.amount,
    utr: s.payment?.utr,
    paymentId: s.payment?.paymentId,
    razorpayOrderId: s.payment?.razorpayOrderId,
    razorpayPaymentId: s.payment?.razorpayPaymentId,
    method: s.payment?.method,
    paidAt: s.payment?.paidAt,
    zonePrice: s.zonePrice
  });
});

// Check payment collection in octDb
const paymentsCount = await octDb.collection('payments').countDocuments();
console.log('\nTotal payments in octDb.payments collection:', paymentsCount);
const paymentsSample = await octDb.collection('payments').find({}).limit(5).toArray();
console.log('Sample payments in octDb.payments:');
console.log(paymentsSample);

await conn.close();
