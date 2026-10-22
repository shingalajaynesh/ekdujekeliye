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

const localEnv = loadEnv(path.resolve(__dirname, '../.env'));
const mongoUri = localEnv.MONGO_URI || localEnv.MONGODB_URI;

const NEW_CAPACITIES = {
  'zone-forever-love': 250,
  'zone-beloved': 150,
  'zone-pure-love': 624,
  'zone-warm-hug': 1110,
  'zone-heartbeat': 918
};

const VVIP_ZONE = {
  id: 'zone-vvip-guest',
  name: 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)',
  price: 0,
  capacity: 50,
  gate: 'Gate B (Special VVIP Entrance)',
  description: 'Exclusive Special VVIP Couple Pass with Dedicated Entrance and Seating',
  subtitle: 'Exclusive VVIP Invitation',
  badge: 'Special VVIP Guest',
  amenities: [
    'Special VVIP Couple Seating',
    'Special VVIP Red Carpet Entry',
    'Golden Rose & Privilege Welcome Kit',
    'Relationship Workbook',
    'Hanuman Chalisa',
    'VVIP Couple Bag'
  ],
  isPublic: false
};

async function updateDb(dbName) {
  const db = mongoose.connection.useDb(dbName, { useCache: false });
  const collName = (await db.db.listCollections().toArray()).some(c => c.name === 'program') ? 'program' : 'events';

  const event = await db.collection(collName).findOne({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }, { date: '2026-10-25' }]
  });

  if (!event) return;

  let updatedZones = (event.zones || []).map(z => {
    if (NEW_CAPACITIES[z.id] !== undefined) {
      return {
        ...z,
        capacity: NEW_CAPACITIES[z.id]
      };
    }
    return z;
  });

  const vvipIdx = updatedZones.findIndex(z => z.id === 'zone-vvip-guest');
  if (vvipIdx >= 0) {
    updatedZones[vvipIdx] = { ...updatedZones[vvipIdx], ...VVIP_ZONE };
  } else {
    updatedZones.push(VVIP_ZONE);
  }

  const totalPublicCapacity = 250 + 150 + 624 + 1110 + 918;
  const totalGrandCapacity = totalPublicCapacity + 50;

  await db.collection(collName).updateOne(
    { _id: event._id },
    {
      $set: {
        zones: updatedZones,
        seatingZones: updatedZones,
        totalCapacity: totalGrandCapacity,
        maxAttendees: totalGrandCapacity
      }
    }
  );
  console.log(`Updated test db: ${dbName}`);
}

async function run() {
  if (mongoUri) {
    await mongoose.connect(mongoUri);
    await updateDb('ekdujekeliye_test_oct25');
    await updateDb('ekdujekeliye_test');
    await mongoose.disconnect();
  }
}

run().catch(console.error);
