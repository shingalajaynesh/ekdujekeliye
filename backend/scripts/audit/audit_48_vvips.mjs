import mongoose from 'mongoose';
import fs from 'fs';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const conn = await mongoose.createConnection(env.PROD_MONGO_URI || env.MONGO_URI, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

console.log('================================================================');
console.log('AUDIT REPORT: ALL 48 VVIP REGISTRATIONS');
console.log('================================================================');

const allVvips = await octDb.collection('submission').find({
  $or: [{ inquiryId: /^EKDL-VVIP/i }, { zoneId: 'zone-vvip-guest' }],
  isDeleted: { $ne: true }
}).toArray();

allVvips.sort((a, b) => {
  const numA = parseInt((a.inquiryId || '').replace(/\D/g, '') || '0', 10);
  const numB = parseInt((b.inquiryId || '').replace(/\D/g, '') || '0', 10);
  return numA - numB;
});

allVvips.forEach((v, i) => {
  console.log(`${String(i + 1).padStart(2, ' ')}. [${v.inquiryId}] ${v.husbandName} & ${v.wifeName} (${v.phoneNumber}) | Gate: ${v.gate}`);
});

console.log(`\nTotal VVIP registrations in ekdujekeliye_oct25: ${allVvips.length}`);

for (const id of ['EKDL-VVIP-47', 'EKDL-VVIP-48']) {
  const sub = await octDb.collection('submission').findOne({ inquiryId: id });
  const pass = await priDb.collection('passes').findOne({ inquiryId: id });
  console.log(`\nDetails for ${id}:`);
  console.log('  Couple:     ', `${sub?.husbandName} & ${sub?.wifeName}`);
  console.log('  Phone:      ', sub?.phoneNumber);
  console.log('  Zone:       ', sub?.zoneName);
  console.log('  Gate:       ', sub?.gate);
  console.log('  Card URL:   ', sub?.invitationCardUrl);
  console.log('  Pass ID:    ', pass?.passId, `(Gate: ${pass?.gate}, Status: ${pass?.status})`);
}

const octLink = await octDb.collection('free_seat_links').findOne({ code: 'vvip' });
const priLink = await priDb.collection('free_seat_links').findOne({ code: 'vvip' });
console.log('\nFreeSeatLink status:');
console.log('  octDb vvip link:', { maxSeats: octLink?.maxSeats, usedSeats: octLink?.usedSeats, status: octLink?.status });
console.log('  priDb vvip link:', { maxSeats: priLink?.maxSeats, usedSeats: priLink?.usedSeats, status: priLink?.status });

const prog = await octDb.collection('program').findOne({ id: 'prog-25oct-mega-seminar-2026' });
const vvipZone = (prog.zones || prog.seatingZones || []).find(z => z.id === 'zone-vvip-guest');
console.log('\nProgram vvipZone status:');
console.log('  Capacity:     ', vvipZone?.capacity);
console.log('  BookedCouples:', vvipZone?.bookedCouples);
console.log('  BookedIds len:', vvipZone?.bookedInquiryIds?.length);
console.log('  isHousefull:  ', vvipZone?.isHousefull);
console.log('  Event Capacity:', prog?.capacity);

await conn.close();
