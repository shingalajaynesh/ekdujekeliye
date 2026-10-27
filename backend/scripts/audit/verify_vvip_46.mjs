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

const octSub = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-VVIP-46' });
const priSub = await priDb.collection('submission').findOne({ inquiryId: 'EKDL-VVIP-46' });

console.log('octSub:', {
  inquiryId: octSub?.inquiryId,
  previousInquiryId: octSub?.previousInquiryId,
  husband: octSub?.husbandName,
  wife: octSub?.wifeName,
  phone: octSub?.phoneNumber,
  zone: octSub?.zoneName,
  gate: octSub?.gate,
  cardUrl: octSub?.invitationCardUrl,
  status: octSub?.status
});

console.log('priSub:', {
  inquiryId: priSub?.inquiryId,
  previousInquiryId: priSub?.previousInquiryId,
  husband: priSub?.husbandName,
  wife: priSub?.wifeName,
  phone: priSub?.phoneNumber,
  zone: priSub?.zoneName,
  gate: priSub?.gate,
  cardUrl: priSub?.invitationCardUrl,
  status: priSub?.status
});

// Sync cardUrl to octSub if priSub has the newer v4 card
if (priSub?.invitationCardUrl && octSub?.invitationCardUrl !== priSub.invitationCardUrl) {
  await octDb.collection('submission').updateOne(
    { inquiryId: 'EKDL-VVIP-46' },
    {
      $set: {
        invitationCardUrl: priSub.invitationCardUrl,
        invitationHash: priSub.invitationHash,
        invitationVersion: priSub.invitationVersion,
        invitationGeneratedAt: new Date()
      }
    }
  );
  console.log('Synchronized new cardUrl to octDb successfully!');
}

// Check pass
const pass = await priDb.collection('passes').findOne({ inquiryId: 'EKDL-VVIP-46' });
console.log('Pass in priDb:', {
  passId: pass?.passId,
  inquiryId: pass?.inquiryId,
  gate: pass?.gate,
  version: pass?.version,
  status: pass?.status
});

// Check free seat link in both DBs
const octLink = await octDb.collection('free_seat_links').findOne({ code: 'vvip' });
const priLink = await priDb.collection('free_seat_links').findOne({ code: 'vvip' });
console.log('octDb vvip link:', { maxSeats: octLink?.maxSeats, usedSeats: octLink?.usedSeats, status: octLink?.status });
console.log('priDb vvip link:', { maxSeats: priLink?.maxSeats, usedSeats: priLink?.usedSeats, status: priLink?.status });

// Check event zone in octDb program
const prog = await octDb.collection('program').findOne({ id: 'prog-25oct-mega-seminar-2026' });
const vvipZone = (prog.zones || prog.seatingZones || []).find(z => z.id === 'zone-vvip-guest');
console.log('Event vvipZone:', {
  capacity: vvipZone?.capacity,
  bookedCouples: vvipZone?.bookedCouples,
  isHousefull: vvipZone?.isHousefull,
  status: vvipZone?.status,
  includesVvip46: vvipZone?.bookedInquiryIds?.includes('EKDL-VVIP-46')
});

// Check total VVIPs count
const totalVvips = await octDb.collection('submission').countDocuments({
  $or: [{ inquiryId: /^EKDL-VVIP/i }, { zoneId: 'zone-vvip-guest' }],
  isDeleted: { $ne: true }
});
console.log(`Total VVIP registrations in ekdujekeliye_oct25: ${totalVvips}`);

await conn.close();
