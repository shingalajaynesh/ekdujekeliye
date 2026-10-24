import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function inspect() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  const conn = await mongoose.createConnection(uri).asPromise();
  
  const dbs = ['ekdujekeliye', 'ekdujekeliye_oct25'];
  for (const dbName of dbs) {
    console.log(`\n=================== DB: ${dbName} ===================`);
    const db = conn.useDb(dbName);
    
    // Check registration in submission / registrations
    const colls = (await db.db.listCollections().toArray()).map(c => c.name);
    const subCollName = colls.includes('submission') ? 'submission' : 'submissions';
    
    const reg = await db.collection(subCollName).findOne({
      $or: [
        { inquiryId: 'EKDL-PL-219' },
        { inquiryId: /EKDL-PL-219/i },
        { phoneNumber: /9099099999/ }
      ]
    });
    
    if (reg) {
      console.log(`Found registration in ${subCollName}:`, {
        _id: reg._id,
        inquiryId: reg.inquiryId,
        coupleName: reg.coupleName || `${reg.husbandName} & ${reg.wifeName}`,
        husbandName: reg.husbandName,
        wifeName: reg.wifeName,
        phoneNumber: reg.phoneNumber,
        status: reg.status,
        paymentStatus: reg.paymentStatus,
        zoneId: reg.zoneId,
        zoneName: reg.zoneName,
        seatNumber: reg.seatNumber,
        category: reg.category,
        freeSeatLinkId: reg.freeSeatLinkId,
        freeSeatLinkCode: reg.freeSeatLinkCode,
        trackingLinkId: reg.trackingLinkId,
        trackingLinkCode: reg.trackingLinkCode,
        assignedGate: reg.assignedGate,
        gate: reg.gate,
        price: reg.price,
        amount: reg.amount,
        finalAmount: reg.finalAmount
      });
    } else {
      console.log(`No registration found for EKDL-PL-219 / 9099099999 in ${subCollName}`);
    }

    // Check VVIP registrations
    const vvipRegs = await db.collection(subCollName).find({
      $or: [
        { zoneId: 'zone-vvip-guest' },
        { inquiryId: /VVIP/i },
        { freeSeatLinkCode: 'vvip' },
        { trackingLinkCode: 'vvip' }
      ]
    }).sort({ createdAt: 1 }).toArray();

    console.log(`Total VVIP registrations in ${subCollName}:`, vvipRegs.length);
    vvipRegs.forEach((r, idx) => {
      console.log(`  [${idx + 1}] inquiryId: ${r.inquiryId} | seat: ${r.seatNumber} | name: ${r.husbandName} & ${r.wifeName} | phone: ${r.phoneNumber} | linkCode: ${r.freeSeatLinkCode || r.trackingLinkCode}`);
    });

    // Check free_seat_links for 'vvip' and 'influencer'
    const linkCollName = colls.includes('freeseatlinks') ? 'freeseatlinks' : 'free_seat_links';
    if (colls.includes(linkCollName)) {
      const links = await db.collection(linkCollName).find({
        code: { $in: ['vvip', 'influencer'] }
      }).toArray();
      console.log(`Links in ${linkCollName}:`, links.map(l => ({
        code: l.code,
        name: l.name,
        targetZoneId: l.targetZoneId,
        targetZoneName: l.targetZoneName,
        maxSeats: l.maxSeats,
        usedSeats: l.usedSeats,
        gate: l.gate
      })));
    }
  }

  await conn.close();
}

inspect().catch(console.error);
