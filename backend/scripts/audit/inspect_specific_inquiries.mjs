import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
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

const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

console.log('--- 1. Checking Payment Ledger for EKDL-BL-016 ---');
const octPmt = await octDb.collection('payments').findOne({ inquiryId: 'EKDL-BL-016' });
const priPmt = await priDb.collection('payments').findOne({ inquiryId: 'EKDL-BL-016' });
console.log('oct25 payment:', JSON.stringify(octPmt));
console.log('primary payment:', JSON.stringify(priPmt));

console.log('\n--- 2. Checking if sagar/Aarti Dhaduk (9723334443 / 9429508808) paid anywhere ---');
const phones = ['9723334443', '9429508808'];
const pmtsByPhone = await octDb.collection('payments').find({
  $or: [
    { 'rawResponse.contact': { $in: phones } },
    { 'rawResponse.customerDetails.phoneNumber': { $in: phones } },
    { paymentId: { $in: phones } }
  ]
}).toArray();
console.log('Payments matching Dhaduk phones:', JSON.stringify(pmtsByPhone));

console.log('\n--- 3. Searching for Shruti Joshi (shrutijosh / 663095044641) in both databases ---');
const shrutiMatches = await octDb.collection('submission').find({
  $or: [
    { wifeName: { $regex: /shruti/i } },
    { husbandName: { $regex: /shruti/i } },
    { surname: { $regex: /joshi/i } }
  ]
}).toArray();
console.log(`Found ${shrutiMatches.length} Shruti/Joshi matches in oct25:`);
for (const s of shrutiMatches) {
  console.log(`  ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} ${s.surname} | Phone: ${s.phoneNumber} | Status: ${s.status} | Tier: ${s.zoneName} (₹${s.zonePrice})`);
}

console.log('\n--- 4. Searching for Patel Me / Megh (megh94001 / 626433716840 / ₹3499) in both databases ---');
const meghMatches = await octDb.collection('submission').find({
  $or: [
    { husbandName: { $regex: /megh/i } },
    { wifeName: { $regex: /megh/i } },
    { phoneNumber: { $regex: /94001/ } },
    { 'husband.phone': { $regex: /94001/ } },
    { 'wife.phone': { $regex: /94001/ } }
  ]
}).toArray();
console.log(`Found ${meghMatches.length} Megh matches in oct25:`);
for (const s of meghMatches) {
  console.log(`  ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} ${s.surname} | Phone: ${s.phoneNumber} | Status: ${s.status} | Tier: ${s.zoneName} (₹${s.zonePrice})`);
}

console.log('\n--- 5. Checking EKDL-WH-0029 (Meet Kaklotar) full details ---');
const wh029 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-WH-0029' });
console.log(JSON.stringify({
  inquiryId: wh029?.inquiryId,
  names: `${wh029?.husbandName} & ${wh029?.wifeName} ${wh029?.surname}`,
  phones: [wh029?.phoneNumber, wh029?.husband?.phone, wh029?.wife?.phone],
  zone: wh029?.zoneName,
  zonePrice: wh029?.zonePrice,
  status: wh029?.status,
  payment: wh029?.payment,
  createdAt: wh029?.createdAt
}, null, 2));

console.log('\n--- 6. Checking EKDL-FL-008 (Hemal Patel - ₹4999 / Lalubhai 129594872798) ---');
const fl008 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-FL-008' });
console.log(JSON.stringify({
  inquiryId: fl008?.inquiryId,
  names: `${fl008?.husbandName} & ${fl008?.wifeName} ${fl008?.surname}`,
  phones: [fl008?.phoneNumber, fl008?.husband?.phone, fl008?.wife?.phone],
  zone: fl008?.zoneName,
  zonePrice: fl008?.zonePrice,
  status: fl008?.status,
  createdAt: fl008?.createdAt
}, null, 2));

await conn.close();
