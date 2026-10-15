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
const priDb = conn.useDb('ekdujekeliye');

const passes = await priDb.collection('passes').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ],
  status: { $ne: 'CANCELLED' }
}).toArray();
const passInqs = new Set(passes.map(p => p.inquiryId));

const payments = await octDb.collection('payments').find({ status: 'captured' }).toArray();
const paymentInqs = new Set(payments.map(p => p.inquiryId).filter(Boolean));

console.log(`Unique inqs in passes: ${passInqs.size}`);
console.log(`Unique inqs in captured payments: ${paymentInqs.size}`);

const paymentsNotInPasses = [];
payments.forEach(p => {
  if (p.inquiryId && !passInqs.has(p.inquiryId)) {
    paymentsNotInPasses.push(p);
  }
});

console.log(`Payments with inquiryId NOT in passes: ${paymentsNotInPasses.length}`);
paymentsNotInPasses.forEach(p => {
  console.log(`  - ${p.inquiryId} | ₹${p.amount} | ID: ${p.paymentId} | Contact: ${p.contact || p.rawResponse?.contact}`);
});

await conn.close();
