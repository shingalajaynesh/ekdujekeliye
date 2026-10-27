import fs from 'fs';
import mongoose from 'mongoose';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const conn = await mongoose.createConnection(env.PROD_MONGO_URI || env.MONGO_URI, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

const phones = ['7046008303', '7046008301'];
for (const phone of phones) {
  console.log(`\n--- Checking Phone: ${phone} ---`);
  const octMatches = await octDb.collection('submission').find({
    $or: [
      { phoneNumber: new RegExp(phone) },
      { 'husband.phone': new RegExp(phone) },
      { 'wife.phone': new RegExp(phone) }
    ]
  }).toArray();
  console.log('octDb matches:', octMatches.map(m => ({
    inquiryId: m.inquiryId,
    husband: m.husbandName,
    wife: m.wifeName,
    surname: m.surname,
    phone: m.phoneNumber,
    zone: m.zoneName,
    zoneId: m.zoneId,
    status: m.status,
    freeSeatLinkCode: m.freeSeatLinkCode
  })));

  const priMatches = await priDb.collection('submission').find({
    $or: [
      { phoneNumber: new RegExp(phone) },
      { 'husband.phone': new RegExp(phone) },
      { 'wife.phone': new RegExp(phone) }
    ]
  }).toArray();
  console.log('priDb matches:', priMatches.map(m => ({
    inquiryId: m.inquiryId,
    husband: m.husbandName,
    wife: m.wifeName,
    surname: m.surname,
    phone: m.phoneNumber,
    zone: m.zoneName,
    zoneId: m.zoneId,
    status: m.status
  })));
}

// Check by name
console.log('\n--- Checking Name Chokshi/Choksi ---');
const chokshiMatches = await octDb.collection('submission').find({
  $or: [
    { husbandName: /choks/i },
    { wifeName: /choks/i },
    { surname: /choks/i },
    { husbandName: /deep/i },
    { husbandName: /dipak/i },
    { husbandName: /deepak/i }
  ]
}).toArray();
console.log('Name matches in octDb count:', chokshiMatches.length);
chokshiMatches.forEach(m => {
  console.log(`  [${m.inquiryId}] ${m.husbandName} & ${m.wifeName} ${m.surname || ''} | Phone: ${m.phoneNumber} | Zone: ${m.zoneName}`);
});

await conn.close();
