import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';

const prodUri = 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';
const testUri = 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye_test?retryWrites=true&w=majority';

async function updateData() {
  for (const [envName, uri] of [['PROD', prodUri], ['TEST', testUri]]) {
    const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
    console.log(`\n=== Connected to ${envName} ===`);

    const primaryDb = conn;
    const octDb = conn.useDb(envName === 'PROD' ? 'ekdujekeliye_oct25' : 'ekdujekeliye_test_oct25');

    // 1. Update 'd' (d khushalbhai jewellers) to VIP Guest 2999 in both DBs
    const dUpdate = {
      name: 'd khushalbhai jewellers',
      code: 'd',
      linkType: 'GUEST_2999',
      category: 'GUEST',
      programId: 'prog-25oct-mega-seminar-2026',
      programName: 'Ek Duje Ke Liye World Record Couple Seminar',
      programDate: '2026-10-25',
      targetZoneId: 'zone-pure-love',
      targetZoneName: 'Pure Love (પ્યોર લવ પાસ)',
      targetPrice: 2999,
      gate: 'Gate B (VIP)',
      maxSeats: 20,
      status: 'ACTIVE',
      notes: 'Transferred from Team 100 - VIP Guest 2999 (Phone: 7046008303)',
      createdBy: 'admin'
    };

    for (const targetDb of [primaryDb, octDb]) {
      const resD = await targetDb.collection('free_seat_links').findOneAndUpdate(
        { code: 'd' },
        { $set: dUpdate },
        { upsert: true, returnDocument: 'after' }
      );
      console.log(`[${targetDb.name}] Updated FreeSeatLink 'd':`, {
        code: resD?.code,
        linkType: resD?.linkType,
        targetZoneName: resD?.targetZoneName,
        targetPrice: resD?.targetPrice,
        gate: resD?.gate,
        maxSeats: resD?.maxSeats
      });
    }

    // 2. Fix EKDL-PL-203 (Jasmin Pansuriya) in submission
    const jasminFix = {
      isVip: true,
      freeSeatLinkId: '6ad9b255090ece50dcc493bb',
      freeSeatLinkCode: 'influencer',
      freeSeatLinkName: 'VIP Influencer Pass (₹2,999)',
      freeSeatType: 'INFLUENCER',
      vipCategory: 'INFLUENCER',
      tags: ['INFLUENCER', 'FREE_PASS'],
      zoneId: 'zone-pure-love',
      zoneName: 'Pure Love (પ્યોર લવ પાસ)',
      zonePrice: 2999,
      gate: 'Gate B (VIP)',
      status: 'approved',
      payment: {
        provider: 'free_complimentary',
        status: 'captured',
        amount: 0,
        currency: 'INR',
        paidAt: new Date('2026-10-22T07:39:02.838Z'),
        attempts: 0,
        createdAt: new Date('2026-10-22T07:39:02.840Z')
      }
    };

    for (const targetDb of [primaryDb, octDb]) {
      const resJ = await targetDb.collection('submission').findOneAndUpdate(
        { inquiryId: 'EKDL-PL-203' },
        { $set: jasminFix },
        { returnDocument: 'after' }
      );
      if (resJ) {
        console.log(`[${targetDb.name}] Fixed EKDL-PL-203:`, {
          inquiryId: resJ.inquiryId,
          freeSeatType: resJ.freeSeatType,
          freeSeatLinkCode: resJ.freeSeatLinkCode,
          provider: resJ.payment?.provider,
          amount: resJ.payment?.amount,
          tags: resJ.tags
        });
      }
    }

    await conn.close();
  }
  process.exit(0);
}

updateData().catch(console.error);
