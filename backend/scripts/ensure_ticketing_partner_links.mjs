import { env } from '../src/config/env.js';
import mongoose from 'mongoose';
import { FreeSeatLink } from '../src/models/FreeSeatLink.js';
import { getOct25Database } from '../src/db/megaEventDb.js';

async function main() {
  await mongoose.connect(env.MONGO_URI);
  console.log('Connected to Primary DB:', env.MONGO_URI);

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
    }
  ];

  for (const item of linksToEnsure) {
    const res = await FreeSeatLink.findOneAndUpdate(
      { code: item.code },
      { $set: item },
      { upsert: true, new: true }
    );
    console.log(`[Primary DB] Ensured link: ${res.code} (${res.name})`);

    try {
      const octDb = getOct25Database();
      if (octDb && octDb.FreeSeatLink) {
        const octRes = await octDb.FreeSeatLink.findOneAndUpdate(
          { code: item.code },
          { $set: item },
          { upsert: true, new: true }
        );
        console.log(`[Oct25 DB] Ensured link: ${octRes.code} (${octRes.name})`);
      }
    } catch (e) {
      console.warn(`[Oct25 DB] Notice for ${item.code}:`, e.message);
    }
  }

  await mongoose.disconnect();
  console.log('Finished successfully.');
}

main().catch((err) => {
  console.error('Error ensuring partner links:', err);
  process.exit(1);
});
