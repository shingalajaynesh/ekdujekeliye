import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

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

const subWithComp = await octDb.collection('submission').findOne({
  $or: [
    { 'upgradeHistory.paymentId': 'ADMIN-COMPLIMENTARY-1792005103396' },
    { 'upgradeHistory.newInquiryId': 'EKDL-FL-131' },
    { 'upgradeHistory.oldInquiryId': 'EKDL-FL-131' }
  ]
});

console.log('Sub that had EKDL-FL-131 upgrade:');
if (subWithComp) {
  console.log(`Inquiry: ${subWithComp.inquiryId} | Couple: ${subWithComp.husbandName} & ${subWithComp.wifeName} | Zone: ${subWithComp.zoneName} (${subWithComp.zonePrice}) | Paid: ${subWithComp.payment?.amount}`);
  console.log('Upgrades:', subWithComp.upgradeHistory);
} else {
  console.log('None found in submission.');
}

await conn.close();
