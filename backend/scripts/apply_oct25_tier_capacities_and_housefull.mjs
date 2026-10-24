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

const prodEnv = loadEnv(path.resolve(__dirname, '../.env.production'));
const localEnv = loadEnv(path.resolve(__dirname, '../.env'));
const env = Object.keys(prodEnv).length > 0 ? prodEnv : localEnv;
const mongoUri = env.MONGODB_URI || env.MONGO_URI;

if (!mongoUri) {
  console.error('No MONGODB_URI found');
  process.exit(1);
}

const NEW_CAPACITIES = {
  'zone-forever-love': 200,
  'zone-beloved': 200,
  'zone-pure-love': 624,
  'zone-warm-hug': 930,  // Exact approved count -> 100% Housefull
  'zone-heartbeat': 889  // Current 797 + YARITU remaining 92 = 889
};

const VVIP_CAPACITY = 45; // Exact approved count -> 100% Housefull
const TOTAL_GRAND_CAPACITY = 200 + 200 + 624 + 930 + 889 + 45; // 2,888 couples

async function updateDatabase(dbName) {
  console.log(`\n================== UPDATING [${dbName}] ==================`);
  const db = mongoose.connection.useDb(dbName, { useCache: false });
  const colls = (await db.db.listCollections().toArray()).map(c => c.name);
  const possibleEventColls = ['program', 'events', 'programs'].filter(c => colls.includes(c));

  for (const progColl of possibleEventColls) {
    const event = await db.collection(progColl).findOne({
      $or: [
        { id: 'prog-25oct-mega-seminar-2026' },
        { slug: 'prog-25oct-mega-seminar-2026' },
        { slug: 'couple-seminar-25-october-2026' },
        { date: '2026-10-25' }
      ]
    });

    if (event) {
      console.log(`Found event "${event.name}" (ID: ${event.id}) in ${dbName}.${progColl}`);

      const updatedZones = (event.zones || []).map(z => {
        if (NEW_CAPACITIES[z.id] !== undefined) {
          console.log(`  Zone [${z.id}]: Updating capacity ${z.capacity} -> ${NEW_CAPACITIES[z.id]}`);
          return {
            ...z,
            capacity: NEW_CAPACITIES[z.id],
            ...(z.id === 'zone-warm-hug' ? { isHousefull: true, status: 'housefull' } : {})
          };
        }
        if (z.id === 'zone-vvip-guest') {
          console.log(`  Zone [${z.id}]: Updating capacity ${z.capacity} -> ${VVIP_CAPACITY}`);
          return {
            ...z,
            capacity: VVIP_CAPACITY,
            isHousefull: true,
            status: 'housefull',
            isPublic: false
          };
        }
        return z;
      });

      const progUpdate = await db.collection(progColl).updateOne(
        { _id: event._id },
        {
          $set: {
            zones: updatedZones,
            seatingZones: updatedZones,
            capacity: TOTAL_GRAND_CAPACITY,
            totalCapacity: TOTAL_GRAND_CAPACITY,
            maxAttendees: TOTAL_GRAND_CAPACITY,
            updatedAt: new Date()
          }
        }
      );
      console.log(`  Updated ${dbName}.${progColl}: modifiedCount = ${progUpdate.modifiedCount}`);
    }
  }

  // 2. Update FreeSeatLink / free_seat_links for vvip
  const fslColl = colls.includes('free_seat_links') ? 'free_seat_links' : 'freeseatlinks';
  const vvipLink = await db.collection(fslColl).findOne({ code: 'vvip' });
  if (vvipLink) {
    const fslUpdate = await db.collection(fslColl).updateOne(
      { code: 'vvip' },
      {
        $set: {
          maxSeats: VVIP_CAPACITY,
          usedSeats: VVIP_CAPACITY,
          status: 'HOUSEFULL',
          notes: 'Special VVIP Guest Pass - Capacity 45 reached (Housefull)',
          updatedAt: new Date()
        }
      }
    );
    console.log(`  Updated ${dbName}.${fslColl} (code: vvip): modifiedCount = ${fslUpdate.modifiedCount} (status: HOUSEFULL, maxSeats: 45)`);
  } else {
    console.log(`  No 'vvip' link found in ${dbName}.${fslColl}`);
  }
}

async function run() {
  console.log(`Connecting to MongoDB for capacity and tier updates...`);
  await mongoose.connect(mongoUri, { family: 4 });
  console.log('Connected to Cluster0.');

  await updateDatabase('ekdujekeliye_oct25');
  await updateDatabase('ekdujekeliye');

  if (env.APP_ENV !== 'production') {
    await updateDatabase('ekdujekeliye_test_oct25');
    await updateDatabase('ekdujekeliye_test');
  }

  await mongoose.disconnect();
  console.log(`\n🎉 All database capacities successfully updated to Total: ${TOTAL_GRAND_CAPACITY}!`);
}

run().catch(err => {
  console.error('Fatal error during migration:', err);
  process.exit(1);
});
