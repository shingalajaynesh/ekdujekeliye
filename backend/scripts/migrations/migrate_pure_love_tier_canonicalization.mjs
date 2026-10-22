import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnv(file) {
  if (!fs.existsSync(file)) return {};
  const content = fs.readFileSync(file, 'utf-8');
  const env = {};
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      env[trimmed.slice(0, idx).trim()] = val;
    }
  }
  return env;
}

const prodEnv = loadEnv(path.resolve(__dirname, '../../.env.production'));
const localEnv = loadEnv(path.resolve(__dirname, '../../.env'));
const env = Object.keys(prodEnv).length > 0 ? prodEnv : localEnv;
const mongoUri = env.MONGODB_URI || env.MONGO_URI;

const CANONICAL_ZONES = {
  'zone-forever-love': { name: 'Forever Love', price: 4999 },
  'zone-beloved': { name: 'Beloved', price: 3499 },
  'zone-pure-love': { name: 'Pure Love', price: 2999 },
  'zone-warm-hug': { name: 'Warm Hug', price: 1499 },
  'zone-heartbeat': { name: 'Heartbeat', price: 999 },
  'zone-vvip-guest': { name: 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)', price: 0 }
};

async function migrateDatabase(dbName) {
  console.log(`\n============================================================`);
  console.log(`[MIGRATION] Processing Database: ${dbName}`);
  console.log(`============================================================`);

  const db = mongoose.connection.useDb(dbName, { useCache: false });
  const collections = (await db.db.listCollections().toArray()).map(c => c.name);

  // 1. Migrate Submissions / Registrations
  for (const collName of ['submission', 'submissions', 'registrations']) {
    if (collections.includes(collName)) {
      const coll = db.collection(collName);

      // Find all records where zoneName contains Gujarati translation or is non-canonical for Pure Love
      const nonCanonical = await coll.find({
        $or: [
          { zoneName: 'Pure Love (પ્યોર લવ પાસ)' },
          { zoneName: /પ્યોર/ },
          { zoneId: 'zone-pure-love', zoneName: { $ne: 'Pure Love' } }
        ]
      }).toArray();

      console.log(`Found ${nonCanonical.length} non-canonical Pure Love registrations in ${dbName}.${collName}`);

      for (const doc of nonCanonical) {
        console.log(`  -> Migrating inq: ${doc.inquiryId} | couple: "${doc.coupleName || doc.husbandName}" | old zoneName: "${doc.zoneName}" => "Pure Love"`);
        await coll.updateOne(
          { _id: doc._id },
          {
            $set: {
              zoneName: 'Pure Love',
              zoneId: 'zone-pure-love',
              zonePrice: 2999
            }
          }
        );
      }

      // Check for any other zones with Gujarati in zoneName
      const otherGujarati = await coll.find({
        zoneName: { $regex: /[અ-હ]/ }
      }).toArray();

      if (otherGujarati.length > 0) {
        console.log(`Found ${otherGujarati.length} other registrations with Gujarati zoneName in ${dbName}.${collName}`);
        for (const doc of otherGujarati) {
          if (doc.zoneId && CANONICAL_ZONES[doc.zoneId]) {
            const canonical = CANONICAL_ZONES[doc.zoneId];
            console.log(`  -> Migrating inq: ${doc.inquiryId} | old zoneName: "${doc.zoneName}" => "${canonical.name}"`);
            await coll.updateOne(
              { _id: doc._id },
              {
                $set: {
                  zoneName: canonical.name,
                  zonePrice: canonical.price
                }
              }
            );
          }
        }
      }
    }
  }

  // 2. Migrate FreeSeatLinks
  if (collections.includes('free_seat_links')) {
    const linkColl = db.collection('free_seat_links');
    const links = await linkColl.find({}).toArray();
    console.log(`Checking ${links.length} FreeSeatLinks in ${dbName}.free_seat_links`);

    for (const link of links) {
      let targetName = link.targetZoneName;
      let targetPrice = link.targetPrice;

      if (link.targetZoneId && CANONICAL_ZONES[link.targetZoneId]) {
        targetName = CANONICAL_ZONES[link.targetZoneId].name;
        targetPrice = CANONICAL_ZONES[link.targetZoneId].price;
      } else if (link.code === 'influencer' || link.code === 'guest2999' || link.linkType === 'INFLUENCER' || link.linkType === 'GUEST_2999') {
        targetName = 'Pure Love';
        targetPrice = 2999;
      } else if (link.code === 'wow' || link.code === 'd' || link.code === 'freeguest') {
        targetName = 'Heartbeat';
        targetPrice = 999;
      }

      // Calculate actual used count from submissions
      const subCollName = collections.includes('submission') ? 'submission' : 'registrations';
      const actualUsed = await db.collection(subCollName).countDocuments({
        $or: [
          { freeSeatLinkId: link._id },
          { freeSeatLinkCode: link.code },
          { vipLinkCode: link.code }
        ],
        status: { $in: ['approved', 'pending'] },
        isDeleted: { $ne: true }
      });

      console.log(`  -> Updating link "${link.code}" (${link.name}): targetZoneName="${targetName}", usedSeats=${actualUsed} (was ${link.usedSeats || 0})`);

      await linkColl.updateOne(
        { _id: link._id },
        {
          $set: {
            targetZoneName: targetName,
            targetPrice: targetPrice,
            usedSeats: actualUsed
          }
        }
      );
    }
  }

  // 3. Verify event zones in program/events
  for (const collName of ['program', 'programs', 'events']) {
    if (collections.includes(collName)) {
      const ev = await db.collection(collName).findOne({
        $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }, { date: '2026-10-25' }]
      });
      if (ev && ev.zones) {
        console.log(`Event in ${dbName}.${collName} has ${ev.zones.length} zones:`);
        for (const z of ev.zones) {
          console.log(`   - id: "${z.id}" | name: "${z.name}" | price: ₹${z.price} | capacity: ${z.capacity}`);
        }
      }
    }
  }

  // 4. Verify post-migration breakdown
  const regColl = collections.includes('submission') ? 'submission' : 'registrations';
  const postAgg = await db.collection(regColl).aggregate([
    {
      $match: {
        isDeleted: { $ne: true },
        $or: [
          { programId: 'prog-25oct-mega-seminar-2026' },
          { programDate: '2026-10-25' },
          { zoneId: { $exists: true, $ne: null } }
        ]
      }
    },
    {
      $group: {
        _id: { zoneName: '$zoneName', zoneId: '$zoneId' },
        total: { $sum: 1 },
        approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
        pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } }
      }
    },
    { $sort: { total: -1 } }
  ]).toArray();

  console.log(`\nPost-Migration Tier Breakdown in ${dbName}.${regColl}:`);
  for (const pa of postAgg) {
    console.log(`   - zoneName: "${pa._id.zoneName}" (id: ${pa._id.zoneId}) => Total: ${pa.total}, Approved: ${pa.approved}, Pending: ${pa.pending}`);
  }
}

async function run() {
  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB Cluster.');

  await migrateDatabase('ekdujekeliye_oct25');
  await migrateDatabase('ekdujekeliye');
  await migrateDatabase('ekdujekeliye_test_oct25');
  await migrateDatabase('ekdujekeliye_test');

  await mongoose.disconnect();
  console.log('\nAll migrations completed successfully!');
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
