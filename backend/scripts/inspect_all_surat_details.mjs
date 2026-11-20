import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function main() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');
  const Sub = db.collection('submission');

  console.log('=== DEC 6 (prog-2026-12-06) SUBMISSIONS ===');
  const dec6 = await Sub.find({
    $or: [{ programId: 'prog-2026-12-06' }, { programDate: '2026-12-06' }]
  }).sort({ createdAt: 1 }).toArray();

  for (const s of dec6) {
    console.log(`- ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} ${s.surname} | phone: ${s.phoneNumber} | zone: ${s.zoneId} (${s.zoneName}) ₹${s.zonePrice || s.payment?.amount} | status: ${s.status} | payStatus: ${s.payment?.status} | createdAt: ${s.createdAt}`);
  }

  console.log('\n=== DEC 13 (prog-2026-12-13) SUBMISSIONS ===');
  const dec13 = await Sub.find({
    $or: [{ programId: 'prog-2026-12-13' }, { programDate: '2026-12-13' }]
  }).sort({ createdAt: 1 }).toArray();

  for (const s of dec13) {
    console.log(`- ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} ${s.surname} | phone: ${s.phoneNumber} | zone: ${s.zoneId} (${s.zoneName}) ₹${s.zonePrice || s.payment?.amount} | status: ${s.status} | payStatus: ${s.payment?.status} | createdAt: ${s.createdAt}`);
  }

  // Also check passes collection to see if any passes exist for these inquiryIds
  const allInquiryIds = [...dec6.map(s => s.inquiryId), ...dec13.map(s => s.inquiryId)];
  const passes = await db.collection('passes').find({
    $or: [
      { inquiryId: { $in: allInquiryIds } },
      { registrationId: { $in: allInquiryIds } }
    ]
  }).toArray();
  console.log(`\nPasses found for Surat events: ${passes.length}`);
  for (const p of passes) {
    console.log(`  - Pass ID: ${p.passId || p.id}, inquiryId: ${p.inquiryId}, regId: ${p.registrationId}`);
  }

  await conn.close();
}

main().catch(console.error);
