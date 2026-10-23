/**
 * migrate_oct25_gate_assignments.mjs
 * 
 * Idempotent, audited migration to update ticket tier gate assignments:
 * - ₹4,999 Forever Love -> Gate C1 - C2
 * - ₹3,499 Beloved -> Gate C1 - C2
 * - ₹2,999 Pure Love -> Gate C1 - C2
 * - ₹1,499 Warm Hug -> Gate C / Gate D
 * - ₹999 Heartbeat -> Gate C / Gate D
 * - Special VVIP Guest -> Gate B
 * 
 * Target: ekdujekeliye_oct25 and primary DB (Event zones, instructions, submissions, and free_seat_links)
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const candidatePaths = [path.resolve('.env'), path.resolve('backend', '.env')];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!baseUri) {
  console.error('Fatal: MONGO_URI not found in environment.');
  process.exit(1);
}

const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');

const TARGET_EVENT_ID = 'prog-25oct-mega-seminar-2026';

const TIER_GATE_MAPPING = {
  'zone-forever-love': 'Gate C1 - C2',
  'zone-beloved': 'Gate C1 - C2',
  'zone-pure-love': 'Gate C1 - C2',
  'zone-warm-hug': 'Gate C / Gate D',
  'zone-heartbeat': 'Gate C / Gate D',
  'zone-vvip-guest': 'Gate B'
};

const INSTRUCTIONS_TEXT = 'Please enter only through your designated gate (Gate B, Gate C1 - C2, or Gate C / Gate D) printed on your pass.';

console.log('=================================================================');
console.log('   OCT 25 MEGA SEMINAR: TIER GATE ASSIGNMENT MIGRATION');
console.log('=================================================================');

// 1. Migrate Event Zones across databases
const targetDatabases = [
  ['ekdujekeliye_oct25', octDb],
  ['primary', conn],
  ['ekdujekeliye_test', conn.useDb('ekdujekeliye_test')],
  ['ekdujekeliye_test_oct25', conn.useDb('ekdujekeliye_test_oct25')]
];
for (const [dbLabel, database] of targetDatabases) {
  const event = await database.collection('program').findOne({ id: TARGET_EVENT_ID });
  if (event && event.zones && Array.isArray(event.zones)) {
    const updatedZones = event.zones.map(z => {
      const newGate = TIER_GATE_MAPPING[z.id] || z.gate;
      return {
        ...z,
        gate: newGate
      };
    });

    await database.collection('program').updateOne(
      { id: TARGET_EVENT_ID },
      {
        $set: {
          zones: updatedZones,
          instructions: INSTRUCTIONS_TEXT
        }
      }
    );
    console.log(`✓ Updated Event.zones and instructions in [${dbLabel}]`);
  } else {
    console.log(`- No event with zones found in [${dbLabel}] (skipped)`);
  }
}

// 2. Pre-Migration Breakdown of Submissions in oct25
console.log('\n--- Pre-Migration Submission Gate Breakdown (oct25 DB) ---');
const preBreakdown = await octDb.collection('submission').aggregate([
  { $group: { _id: { zoneId: '$zoneId', zonePrice: '$zonePrice', gate: '$gate' }, count: { $sum: 1 } } },
  { $sort: { '_id.zonePrice': 1, '_id.gate': 1 } }
]).toArray();
preBreakdown.forEach(b => console.log(`  Tier: ${b._id.zoneId || 'None'} (₹${b._id.zonePrice}) | Gate: "${b._id.gate}" -> Count: ${b.count}`));

// 3. Batch Update Submissions by Zone & Price
console.log('\n--- Updating Submissions in oct25 DB ---');

// Forever Love (₹4,999) -> Gate C1 - C2
const flRes = await octDb.collection('submission').updateMany(
  {
    $or: [
      { zoneId: 'zone-forever-love' },
      { zoneName: { $regex: /forever love/i } },
      { zonePrice: 4999 }
    ]
  },
  { $set: { gate: 'Gate C1 - C2' } }
);
console.log(`✓ Forever Love (₹4,999): Matched ${flRes.matchedCount}, Modified ${flRes.modifiedCount} -> 'Gate C1 - C2'`);

// Beloved (₹3,499) -> Gate C1 - C2
const blRes = await octDb.collection('submission').updateMany(
  {
    $or: [
      { zoneId: 'zone-beloved' },
      { zoneName: { $regex: /beloved/i } },
      { zonePrice: 3499 }
    ]
  },
  { $set: { gate: 'Gate C1 - C2' } }
);
console.log(`✓ Beloved (₹3,499): Matched ${blRes.matchedCount}, Modified ${blRes.modifiedCount} -> 'Gate C1 - C2'`);

// Pure Love (₹2,999 or ₹1,999 promo) -> Gate C1 - C2
const plRes = await octDb.collection('submission').updateMany(
  {
    $or: [
      { zoneId: 'zone-pure-love' },
      { zoneName: { $regex: /pure love/i } },
      { zonePrice: 2999 },
      { zonePrice: 1999, trackingLinkCode: { $regex: /-PL$/i } }
    ]
  },
  { $set: { gate: 'Gate C1 - C2' } }
);
console.log(`✓ Pure Love (₹2,999 / ₹1,999): Matched ${plRes.matchedCount}, Modified ${plRes.modifiedCount} -> 'Gate C1 - C2'`);

// Warm Hug (₹1,499) -> Gate C / Gate D
const whRes = await octDb.collection('submission').updateMany(
  {
    $or: [
      { zoneId: 'zone-warm-hug' },
      { zoneName: { $regex: /warm hug/i } },
      { zonePrice: 1499 }
    ]
  },
  { $set: { gate: 'Gate C / Gate D' } }
);
console.log(`✓ Warm Hug (₹1,499): Matched ${whRes.matchedCount}, Modified ${whRes.modifiedCount} -> 'Gate C / Gate D'`);

// Heartbeat (₹999) -> Gate C / Gate D
const hbRes = await octDb.collection('submission').updateMany(
  {
    $or: [
      { zoneId: 'zone-heartbeat' },
      { zoneName: { $regex: /heartbeat/i } },
      { zonePrice: 999 }
    ]
  },
  { $set: { gate: 'Gate C / Gate D' } }
);
console.log(`✓ Heartbeat (₹999): Matched ${hbRes.matchedCount}, Modified ${hbRes.modifiedCount} -> 'Gate C / Gate D'`);

// Special VVIP Guest (₹0 or VIP) -> Gate B
const vvipRes = await octDb.collection('submission').updateMany(
  {
    $or: [
      { zoneId: 'zone-vvip-guest' },
      { zoneName: { $regex: /vvip/i } },
      { isVip: true, zonePrice: { $in: [0, null] } }
    ]
  },
  { $set: { gate: 'Gate B' } }
);
console.log(`✓ Special VVIP Guest: Matched ${vvipRes.matchedCount}, Modified ${vvipRes.modifiedCount} -> 'Gate B'`);

// 4. Update Free Seat Links in oct25
const freeLinksRes = await octDb.collection('free_seat_links').updateMany(
  { programId: TARGET_EVENT_ID, linkType: 'VVIP' },
  { $set: { gate: 'Gate B' } }
);
console.log(`✓ VVIP Free Seat Links: Modified ${freeLinksRes.modifiedCount} -> 'Gate B'`);

// 5. Post-Migration Verification
console.log('\n--- Post-Migration Submission Gate Breakdown (oct25 DB) ---');
const postBreakdown = await octDb.collection('submission').aggregate([
  { $group: { _id: { zoneId: '$zoneId', zonePrice: '$zonePrice', gate: '$gate' }, count: { $sum: 1 } } },
  { $sort: { '_id.zonePrice': 1, '_id.gate': 1 } }
]).toArray();
postBreakdown.forEach(b => console.log(`  Tier: ${b._id.zoneId || 'None'} (₹${b._id.zonePrice}) | Gate: "${b._id.gate}" -> Count: ${b.count}`));

console.log('\n--- Verifying Event.zones in oct25 DB ---');
const updatedEvt = await octDb.collection('program').findOne({ id: TARGET_EVENT_ID });
if (updatedEvt && updatedEvt.zones) {
  updatedEvt.zones.forEach(z => {
    console.log(`  ${z.id} (${z.name}, ₹${z.price}) -> gate: "${z.gate}"`);
  });
}

await conn.close();
console.log('\n✓ Migration complete.');
