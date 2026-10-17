import fs from 'fs';
import mongoose from 'mongoose';

const envLines = fs.readFileSync('.env', 'utf-8').split('\n');
const env = {};
for (const line of envLines) {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
}

const mongoUri = env.PROD_MONGO_URI || env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();

const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

console.log('=== EK01 in ekdujekeliye_oct25 ===');
const octEk01 = await octDb.collection('submission').find({ inquiryId: /EK01/i }).toArray();
console.log('Count in oct25:', octEk01.length);
octEk01.forEach(s => {
  console.log(JSON.stringify({
    inquiryId: s.inquiryId,
    husbandName: s.husbandName,
    wifeName: s.wifeName,
    phoneNumber: s.phoneNumber,
    husbandPhone: s.husband?.phone,
    wifePhone: s.wife?.phone,
    programId: s.programId,
    programName: s.programName,
    programDate: s.programDate,
    zoneName: s.zoneName,
    zonePrice: s.zonePrice,
    status: s.status,
    createdAt: s.createdAt,
    payment: s.payment
  }, null, 2));
});

console.log('\n=== EK01 in ekdujekeliye (priDb) ===');
const priEk01 = await priDb.collection('submission').find({ inquiryId: /EK01/i }).toArray();
console.log('Count in priDb:', priEk01.length);
priEk01.forEach(s => {
  console.log(JSON.stringify({
    inquiryId: s.inquiryId,
    husbandName: s.husbandName,
    wifeName: s.wifeName,
    phoneNumber: s.phoneNumber,
    programId: s.programId,
    programName: s.programName,
    programDate: s.programDate,
    status: s.status,
    createdAt: s.createdAt,
    payment: s.payment
  }, null, 2));
});

// Check payments collection for EK01
console.log('\n=== EK01 in payments collection ===');
const pEk01Oct = await octDb.collection('payments').find({ inquiryId: /EK01/i }).toArray();
const pEk01Pri = await priDb.collection('payments').find({ inquiryId: /EK01/i }).toArray();
console.log('Payments in oct25 with EK01:', pEk01Oct.length);
pEk01Oct.forEach(p => console.log('oct pmt:', p.paymentId, p.amount, p.provider, p.status, p.capturedAt));
console.log('Payments in priDb with EK01:', pEk01Pri.length);
pEk01Pri.forEach(p => console.log('pri pmt:', p.paymentId, p.amount, p.provider, p.status, p.capturedAt));

// Check phone 9023667079 across payments
console.log('\n=== Payments for phone 9023667079 ===');
const pPhone = await octDb.collection('payments').find({
  $or: [
    { 'rawResponse.contact': /9023667079/ },
    { 'rawResponse.customerDetails.phoneNumber': /9023667079/ },
    { phoneNumber: /9023667079/ }
  ]
}).toArray();
console.log('Payments matching 9023667079:', pPhone.length);
pPhone.forEach(p => console.log('phone 9023667079 pmt:', p.paymentId, p.inquiryId, p.amount, p.provider, p.status, p.capturedAt));

// Check why inquiryId was EK01 instead of EKDL
console.log('\n=== Check Counter collection for inquiryNumber prefixes ===');
const octCounters = await octDb.collection('counter').find({}).toArray();
console.log('oct25 counters:', octCounters);
const priCounters = await priDb.collection('counter').find({ _id: /inquiry/i }).toArray();
console.log('pri counters:', priCounters);

await conn.close();
