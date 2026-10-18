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
const priDb = conn.useDb('ekdujekeliye');

console.log('=== octDb manual, free, created payments ===');
const oddPayments = await octDb.collection('payments').find({
  $or: [
    { provider: { $in: ['free', 'manual_upi', 'manual'] } },
    { status: 'created' }
  ]
}).toArray();

oddPayments.forEach(p => {
  console.log(`Payment: ${p.paymentId} | Provider: ${p.provider} | Status: ${p.status} | Amount: ${p.amount} | Inquiry: ${p.inquiryId} | UTR: ${p.utr} | Created: ${p.createdAt}`);
});

console.log('\n=== priDb Oct 25 payments ===');
const priPmts = await priDb.collection('payments').find({
  $or: [{ eventId: 'prog-25oct-mega-seminar-2026' }, { eventId: 'couple-seminar-25-october-2026' }]
}).toArray();
priPmts.forEach(p => {
  console.log(`Payment: ${p.paymentId} | Provider: ${p.provider} | Status: ${p.status} | Amount: ${p.amount} | Inquiry: ${p.inquiryId} | UTR: ${p.utr} | Created: ${p.createdAt}`);
});

// Also check the submissions associated with these inquiryIds
const inqs = [...oddPayments, ...priPmts].map(p => p.inquiryId).filter(Boolean);
const relatedSubs = await octDb.collection('submission').find({ inquiryId: { $in: inqs } }).toArray();
const relatedPriSubs = await priDb.collection('submission').find({ inquiryId: { $in: inqs } }).toArray();

console.log(`\n=== Submissions for these inquiryIds ===`);
[...relatedSubs, ...relatedPriSubs].forEach(s => {
  console.log(`Inquiry: ${s.inquiryId} | Status: ${s.status} | Zone: ${s.zoneName} (${s.zonePrice}) | Paid: ${s.payment?.amount} | Provider: ${s.payment?.provider} | Couple: ${s.husbandName} & ${s.wifeName} | Phone: ${s.phoneNumber}`);
});

await conn.close();
