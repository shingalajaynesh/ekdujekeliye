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

// Check 824 and 825
const r824 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-HB-0824' });
const r825 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-HB-0825' });

console.log('=== EKDL-HB-0824 ===');
console.log('Payment:', r824?.payment);
console.log('Created:', r824?.createdAt);

console.log('\n=== EKDL-HB-0825 ===');
console.log('Payment:', r825?.payment);
console.log('Created:', r825?.createdAt);

// Check payment records for 824 and 825 in payments collection
const p824 = await octDb.collection('payments').find({ inquiryId: 'EKDL-HB-0824' }).toArray();
const p825 = await octDb.collection('payments').find({ inquiryId: 'EKDL-HB-0825' }).toArray();

console.log('\nPayments collection for 824:', p824);
console.log('Payments collection for 825:', p825);

// Check Team100 cash & offline collection details
const hardikSubs = await octDb.collection('submission').find({
  $or: [
    { team100MemberName: /hardik/i },
    { 'payment.provider': 'cash' },
    { 'payment.provider': 'offline' }
  ],
  status: 'approved'
}).toArray();

console.log(`\n=== HARDIK GOTI / CASH / OFFLINE SUBS (Total: ${hardikSubs.length}) ===`);
hardikSubs.forEach(s => {
  console.log(`${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | Zone: ${s.zoneName} (${s.zonePrice}) | Paid: ${s.payment?.amount} | Provider: ${s.payment?.provider} | UTR: ${s.payment?.utr || s.payment?.paymentId} | Team100: ${s.team100MemberName || 'None'}`);
});

await conn.close();
