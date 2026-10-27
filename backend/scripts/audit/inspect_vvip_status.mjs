import fs from 'fs';
import mongoose from 'mongoose';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const uri = env.PROD_MONGO_URI || env.MONGO_URI;

async function check() {
  const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
  console.log('Connected to DB');

  const dbs = ['ekdujekeliye_oct25', 'ekdujekeliye'];
  for (const dbName of dbs) {
    const db = conn.useDb(dbName);
    console.log(`\n=== Database: ${dbName} ===`);

    // Check FreeSeatLink
    for (const collName of ['freeseatlinks', 'free_seat_links']) {
      const coll = db.collection(collName);
      const vvipLink = await coll.findOne({ code: 'vvip' });
      if (vvipLink) {
        console.log(`[${collName}] vvip link:`, {
          _id: vvipLink._id,
          name: vvipLink.name,
          code: vvipLink.code,
          maxSeats: vvipLink.maxSeats,
          usedSeats: vvipLink.usedSeats,
          status: vvipLink.status,
          targetZoneId: vvipLink.targetZoneId
        });
      }
    }

    // Check phone 7359551133
    const phoneMatches = await db.collection('submission').find({
      $or: [
        { phoneNumber: /7359551133/ },
        { 'husband.phone': /7359551133/ },
        { 'wife.phone': /7359551133/ }
      ]
    }).toArray();
    console.log(`Phone 7359551133 in submission (${phoneMatches.length}):`, phoneMatches.map(p => ({
      inquiryId: p.inquiryId,
      husband: p.husbandName,
      wife: p.wifeName,
      phone: p.phoneNumber,
      status: p.status,
      zoneId: p.zoneId
    })));

    // Count VVIP submissions
    const vvipSubmissions = await db.collection('submission').find({
      $or: [
        { inquiryId: /^EKDL-VVIP/i },
        { zoneId: 'zone-vvip-guest' },
        { freeSeatLinkCode: 'vvip' }
      ],
      isDeleted: { $ne: true }
    }).toArray();
    console.log(`Total VVIP submissions in ${dbName}: ${vvipSubmissions.length}`);

    // List the inquiryIds sorted
    const sorted = vvipSubmissions.map(s => s.inquiryId).filter(Boolean).sort((a,b) => {
      const numA = parseInt(a.replace(/\D/g, '') || '0', 10);
      const numB = parseInt(b.replace(/\D/g, '') || '0', 10);
      return numA - numB;
    });
    console.log('Highest inquiryIds:', sorted.slice(-5));
    console.log('Total inquiryIds count:', sorted.length);

    // Check Counters
    const counters = await db.collection('counters').find({
      id: /VVIP/i
    }).toArray();
    console.log('VVIP Counters in counters collection:', counters);
  }

  await conn.close();
}

check().catch(console.error);
