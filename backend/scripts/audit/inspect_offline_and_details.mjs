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

// Inspect all 17 offline registrations
const offlineSubs = await octDb.collection('submission').find({
  status: 'approved',
  'payment.provider': 'offline'
}).toArray();

console.log('=== ALL 17 OFFLINE REGISTRATIONS ===');
offlineSubs.forEach(s => {
  console.log(`Inquiry: ${s.inquiryId} | Zone: ${s.zoneName} (${s.zonePrice}) | Paid: ${s.payment?.amount} | UTR: ${s.payment?.utr} | PayId: ${s.payment?.paymentId} | Team100: ${s.team100MemberName || 'None'} | Couple: ${s.husbandName} & ${s.wifeName} | Phone: ${s.phoneNumber}`);
});

// Inspect the 1 card registration
const cardSubs = await octDb.collection('submission').find({
  status: 'approved',
  'payment.provider': 'card'
}).toArray();
console.log('\n=== CARD REGISTRATIONS ===');
cardSubs.forEach(s => {
  console.log(`Inquiry: ${s.inquiryId} | Zone: ${s.zoneName} (${s.zonePrice}) | Paid: ${s.payment?.amount} | UTR: ${s.payment?.utr} | PayId: ${s.payment?.paymentId} | Team100: ${s.team100MemberName || 'None'} | Couple: ${s.husbandName} & ${s.wifeName} | Phone: ${s.phoneNumber}`);
});

// Inspect all 4 cash registrations
const cashSubs = await octDb.collection('submission').find({
  status: 'approved',
  'payment.provider': 'cash'
}).toArray();
console.log('\n=== CASH REGISTRATIONS ===');
cashSubs.forEach(s => {
  console.log(`Inquiry: ${s.inquiryId} | Zone: ${s.zoneName} (${s.zonePrice}) | Paid: ${s.payment?.amount} | UTR: ${s.payment?.utr} | PayId: ${s.payment?.paymentId} | Team100: ${s.team100MemberName || 'None'} | Couple: ${s.husbandName} & ${s.wifeName} | Phone: ${s.phoneNumber}`);
});

// Inspect EKDL-FL-169 upgrades details
const fl169 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-FL-169' });
console.log('\n=== EKDL-FL-169 DETAILS ===');
console.log(JSON.stringify(fl169?.upgradeHistory, null, 2));

await conn.close();
