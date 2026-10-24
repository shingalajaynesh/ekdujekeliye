import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function checkLinkUsage() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI).asPromise();
  
  for (const dbName of ['ekdujekeliye', 'ekdujekeliye_oct25']) {
    console.log(`\n=================== ${dbName} ===================`);
    const db = conn.useDb(dbName);
    
    // Check influencer registrations
    const infRegs = await db.collection('submission').find({
      $or: [
        { freeSeatLinkCode: 'influencer' },
        { vipLinkCode: 'influencer' }
      ],
      isDeleted: { $ne: true }
    }).toArray();
    console.log(`Influencer active registrations count: ${infRegs.length}`);
    infRegs.forEach(r => console.log(`  - ${r.inquiryId} | ${r.husbandName} & ${r.wifeName} | ${r.phoneNumber}`));

    // Check vvip registrations
    const vvipRegs = await db.collection('submission').find({
      $or: [
        { freeSeatLinkCode: 'vvip' },
        { vipLinkCode: 'vvip' },
        { zoneId: 'zone-vvip-guest' },
        { inquiryId: /^EKDL-VVIP-/i }
      ],
      isDeleted: { $ne: true }
    }).toArray();
    console.log(`VVIP active registrations count: ${vvipRegs.length}`);

    // Check free_seat_links document for influencer and vvip
    const links = await db.collection('free_seat_links').find({
      code: { $in: ['influencer', 'vvip'] }
    }).toArray();
    links.forEach(l => {
      console.log(`Link [${l.code}]: maxSeats=${l.maxSeats}, usedSeats=${l.usedSeats}, status=${l.status}`);
    });
  }

  await conn.close();
}

checkLinkUsage().catch(console.error);
