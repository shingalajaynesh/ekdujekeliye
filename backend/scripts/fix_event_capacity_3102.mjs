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

const NEW_CAPACITY = 3102; // 250 (FL) + 150 (BL) + 624 (PL) + 1110 (WH) + 918 (HB) + 50 (VVIP) = 3102

async function updateEventCapacity(dbName) {
  console.log(`\n--- Updating Event Capacity in [${dbName}] ---`);
  const db = mongoose.connection.useDb(dbName, { useCache: false });
  const collections = (await db.db.listCollections().toArray()).map(c => c.name);

  for (const collName of ['program', 'programs', 'events']) {
    if (collections.includes(collName)) {
      const ev = await db.collection(collName).findOne({
        $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }, { date: '2026-10-25' }]
      });

      if (ev) {
        console.log(`Found event "${ev.name}" in ${dbName}.${collName}`);
        console.log(`Old capacity: ${ev.capacity}, Old totalCapacity: ${ev.totalCapacity}`);

        const newSubheadline = ev.subheadline ? ev.subheadline.replace(/3[,.]?350/g, '3,102') : `Join 3,102 couples for a once-in-a-lifetime relationship enrichment evening.`;
        const newDescription = ev.description ? ev.description.replace(/3[,.]?350/g, '3,102') : ev.description;

        const updateRes = await db.collection(collName).updateOne(
          { _id: ev._id },
          {
            $set: {
              capacity: NEW_CAPACITY,
              totalCapacity: NEW_CAPACITY,
              maxAttendees: NEW_CAPACITY,
              subheadline: newSubheadline,
              description: newDescription
            }
          }
        );

        console.log(`Updated ${dbName}.${collName}: modifiedCount = ${updateRes.modifiedCount}`);

        const verify = await db.collection(collName).findOne({ _id: ev._id });
        console.log(`Verified new capacity: ${verify.capacity}, totalCapacity: ${verify.totalCapacity}`);
        console.log(`Verified subheadline: "${verify.subheadline}"`);
      }
    }
  }
}

async function run() {
  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB.');

  await updateEventCapacity('ekdujekeliye_oct25');
  await updateEventCapacity('ekdujekeliye_test_oct25');
  await updateEventCapacity('ekdujekeliye');
  await updateEventCapacity('ekdujekeliye_test');

  await mongoose.disconnect();
  console.log('\nAll capacity updates completed successfully!');
}

run().catch(err => {
  console.error('Error updating capacity:', err);
  process.exit(1);
});
