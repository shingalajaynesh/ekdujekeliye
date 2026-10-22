import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';

const prodUri = 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';
const testUri = 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye_test?retryWrites=true&w=majority';

const linksConfig = [
  {
    code: 'influencer',
    name: 'VIP Influencer Pass (₹2,999)',
    linkType: 'INFLUENCER',
    category: 'INFLUENCER',
    targetZoneId: 'zone-pure-love',
    targetZoneName: 'Pure Love (પ્યોર લવ પાસ)',
    targetPrice: 2999,
    gate: 'Gate B (VIP)',
    maxSeats: 50,
    allowAnyTier: false,
    status: 'ACTIVE',
    notes: 'Official Influencer Complimentary 100% Free Pass (Pure Love ₹2,999)'
  },
  {
    code: 'guest2999',
    name: 'Special Guest Pass (₹2,999)',
    linkType: 'GUEST_2999',
    category: 'GUEST',
    targetZoneId: 'zone-pure-love',
    targetZoneName: 'Pure Love (પ્યોર લવ પાસ)',
    targetPrice: 2999,
    gate: 'Gate B (VIP)',
    maxSeats: 50,
    allowAnyTier: false,
    status: 'ACTIVE',
    notes: 'Special Guest Complimentary ₹2,999 Pass'
  },
  {
    code: 'wow',
    name: 'wow ad',
    linkType: 'GUEST_CUSTOM_TIER',
    category: 'GUEST',
    targetZoneId: 'zone-heartbeat',
    targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
    targetPrice: 999,
    gate: 'Gate C/D',
    maxSeats: 5,
    allowAnyTier: false,
    status: 'ACTIVE',
    notes: 'Transferred from Team 100 (Phone: 9909985955) - Heartbeat ₹999'
  },
  {
    code: 'd',
    name: 'd khushalbhai jewellers',
    linkType: 'GUEST_CUSTOM_TIER',
    category: 'GUEST',
    targetZoneId: 'zone-heartbeat',
    targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
    targetPrice: 999,
    gate: 'Gate C/D',
    maxSeats: 20,
    allowAnyTier: false,
    status: 'ACTIVE',
    notes: 'Transferred from Team 100 (Phone: 7046008303) - Heartbeat ₹999'
  },
  {
    code: 'freeguest',
    name: 'Special Guest Pass (Any Tier Free)',
    linkType: 'GUEST_ANY_TIER',
    category: 'GUEST',
    targetZoneId: 'zone-heartbeat',
    targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
    targetPrice: 999,
    gate: 'Gate A',
    maxSeats: 5,
    allowAnyTier: true,
    allowedTiers: ['zone-forever-love', 'zone-beloved', 'zone-pure-love', 'zone-warm-hug', 'zone-heartbeat'],
    status: 'ACTIVE',
    notes: 'Special Guest Complimentary Any Tier Free Link (Total 5 Seats)'
  }
];

async function syncAll() {
  for (const [envName, uri] of [['PROD', prodUri], ['TEST', testUri]]) {
    const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
    const primaryDb = conn.useDb(envName === 'PROD' ? 'ekdujekeliye' : 'ekdujekeliye_test');
    const octDb = conn.useDb(envName === 'PROD' ? 'ekdujekeliye_oct25' : 'ekdujekeliye_test_oct25');

    console.log(`\n=== SYNCING ${envName} ===`);
    for (const targetDb of [primaryDb, octDb]) {
      for (const link of linksConfig) {
        const updatePayload = {
          ...link,
          programId: 'prog-25oct-mega-seminar-2026',
          programName: 'Ek Duje Ke Liye World Record Couple Seminar',
          programDate: '2026-10-25'
        };

        const res = await targetDb.collection('free_seat_links').findOneAndUpdate(
          { code: link.code },
          { $set: updatePayload },
          { upsert: true, returnDocument: 'after' }
        );

        console.log(`[${targetDb.name}] Synced ${link.code}:`, {
          code: res.code,
          name: res.name,
          linkType: res.linkType,
          targetPrice: res.targetPrice,
          maxSeats: res.maxSeats,
          allowAnyTier: res.allowAnyTier
        });
      }
    }
    await conn.close();
  }
  console.log('\nAll databases synced successfully!');
}

syncAll().catch(console.error);
