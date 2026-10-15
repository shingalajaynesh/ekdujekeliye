import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Parse env
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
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

const pByPhone = await octDb.collection('payments').findOne({
  $or: [
    { 'rawResponse.contact': /9879687773/ },
    { contact: /9879687773/ }
  ]
});
console.log('Payment by phone 9879687773:', pByPhone);

// Check all payments in octDb that have no inquiryId or UNMATCHED
const unmatchedPayments = await octDb.collection('payments').find({
  $or: [
    { inquiryId: null },
    { inquiryId: '' },
    { inquiryId: 'UNMATCHED' },
    { inquiryId: { $exists: false } }
  ]
}).toArray();
console.log(`Unmatched payments in octDb: ${unmatchedPayments.length}`);
unmatchedPayments.forEach(u => {
  console.log(`  - PaymentId: ${u.paymentId} | Amount: ₹${u.amount} | Date: ${u.createdAt} | Contact: ${u.rawResponse?.contact || u.contact} | Email: ${u.rawResponse?.email || u.email}`);
});

await conn.close();
