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
const vvips = await octDb.collection('submission').find({
  $or: [
    { inquiryId: /^EKDL-VVIP/i },
    { zoneId: 'zone-vvip-guest' },
    { freeSeatLinkCode: 'vvip' }
  ],
  isDeleted: { $ne: true }
}).toArray();

vvips.sort((a, b) => {
  const numA = parseInt((a.inquiryId || '').replace(/\D/g, '') || '0', 10);
  const numB = parseInt((b.inquiryId || '').replace(/\D/g, '') || '0', 10);
  return numA - numB;
});

vvips.forEach(v => {
  console.log(`${v.inquiryId} | ${v.husbandName} | ${v.wifeName} | ${v.phoneNumber} | Gate: ${v.gate || v.assignedGate} | Status: ${v.status}`);
});
console.log(`Total VVIPs count: ${vvips.length}`);

await conn.close();
