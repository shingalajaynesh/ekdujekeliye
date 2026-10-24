import { env } from '../src/config/env.js';
import mongoose from 'mongoose';
import { FreeSeatLink } from '../src/models/FreeSeatLink.js';
import { getOct25Database } from '../src/db/megaEventDb.js';

const isProd = process.argv.includes('--prod');
const mongoUri = isProd ? env.PROD_MONGO_URI : env.MONGO_URI;

async function main() {
  console.log(`[Ensure Partner Links] Mode: ${isProd ? 'PRODUCTION' : 'DEVELOPMENT / TEST'}`);
  const conn = await mongoose.createConnection(mongoUri).asPromise();
  console.log(`Connected to Database: ${conn.name}`);

  const primaryDb = conn.useDb(isProd ? 'ekdujekeliye' : 'ekdujekeliye_test');
  const octDb = conn.useDb(isProd ? 'ekdujekeliye_oct25' : 'ekdujekeliye_test_oct25');

  const linksToEnsure = [
    {
      code: 'tickevent',
      name: 'TicketEvent Confirmed Pass (Any Tier)',
      category: 'GUEST',
      linkType: 'GUEST_ANY_TIER',
      allowAnyTier: true,
      allowedTiers: [
        'zone-forever-love',
        'zone-beloved',
        'zone-pure-love',
        'zone-warm-hug',
        'zone-heartbeat'
      ],
      targetZoneId: 'zone-heartbeat',
      targetZoneName: 'Heartbeat',
      targetPrice: 999,
      gate: 'Gate C / Gate D',
      programId: 'prog-25oct-mega-seminar-2026',
      programName: 'Ek Duje Ke Liye World Record Couple Seminar',
      programDate: '2026-10-25',
      maxSeats: 0,
      status: 'ACTIVE',
      notes: 'TicketEvent External Ticketing Partner Any Tier Pass Link',
      createdBy: 'superadmin'
    },
    {
      code: 'fastticket',
      name: 'FastTicket Confirmed Pass (Any Tier)',
      category: 'GUEST',
      linkType: 'GUEST_ANY_TIER',
      allowAnyTier: true,
      allowedTiers: [
        'zone-forever-love',
        'zone-beloved',
        'zone-pure-love',
        'zone-warm-hug',
        'zone-heartbeat'
      ],
      targetZoneId: 'zone-heartbeat',
      targetZoneName: 'Heartbeat',
      targetPrice: 999,
      gate: 'Gate C / Gate D',
      programId: 'prog-25oct-mega-seminar-2026',
      programName: 'Ek Duje Ke Liye World Record Couple Seminar',
      programDate: '2026-10-25',
      maxSeats: 0,
      status: 'ACTIVE',
      notes: 'FastTicket External Ticketing Partner Any Tier Pass Link',
      createdBy: 'superadmin'
    },
    {
      code: 'fastigo',
      name: 'Fastigo Confirmed Pass (Any Tier)',
      category: 'GUEST',
      linkType: 'GUEST_ANY_TIER',
      allowAnyTier: true,
      allowedTiers: [
        'zone-forever-love',
        'zone-beloved',
        'zone-pure-love',
        'zone-warm-hug',
        'zone-heartbeat'
      ],
      targetZoneId: 'zone-heartbeat',
      targetZoneName: 'Heartbeat',
      targetPrice: 999,
      gate: 'Gate C / Gate D',
      programId: 'prog-25oct-mega-seminar-2026',
      programName: 'Ek Duje Ke Liye World Record Couple Seminar',
      programDate: '2026-10-25',
      maxSeats: 0,
      status: 'ACTIVE',
      notes: 'Fastigo External Ticketing Partner Any Tier Pass Link',
      createdBy: 'superadmin'
    },
    {
      code: 'hisurat',
      name: 'HiSurat Confirmed Pass (Any Tier)',
      category: 'GUEST',
      linkType: 'GUEST_ANY_TIER',
      allowAnyTier: true,
      allowedTiers: [
        'zone-forever-love',
        'zone-beloved',
        'zone-pure-love',
        'zone-warm-hug',
        'zone-heartbeat'
      ],
      targetZoneId: 'zone-heartbeat',
      targetZoneName: 'Heartbeat',
      targetPrice: 999,
      gate: 'Gate C / Gate D',
      programId: 'prog-25oct-mega-seminar-2026',
      programName: 'Ek Duje Ke Liye World Record Couple Seminar',
      programDate: '2026-10-25',
      maxSeats: 0,
      status: 'ACTIVE',
      notes: 'HiSurat External Ticketing Partner Any Tier Pass Link',
      createdBy: 'superadmin'
    }
  ];

  for (const item of linksToEnsure) {
    const priRes = await primaryDb.collection('free_seat_links').findOneAndUpdate(
      { code: item.code },
      { $set: { ...item, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true, returnDocument: 'after' }
    );
    console.log(`[${primaryDb.name}] Ensured link: ${item.code} (${item.name})`);

    const octRes = await octDb.collection('free_seat_links').findOneAndUpdate(
      { code: item.code },
      { $set: { ...item, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true, returnDocument: 'after' }
    );
    console.log(`[${octDb.name}] Ensured link: ${item.code} (${item.name})`);
  }

  await conn.close();
  console.log('Finished successfully.');
}

main().catch((err) => {
  console.error('Error ensuring partner links:', err);
  process.exit(1);
});
