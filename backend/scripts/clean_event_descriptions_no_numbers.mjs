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

const CLEAN_SUBHEADLINE = 'Official World Record Couple Seminar • Surat Grand Finale';
const CLEAN_DESCRIPTION = 'Ek Duje Ke Liye grand couple seminar featuring life mentors and relationship coaches. A historic world record attempt in Surat with couples under one roof.';

async function cleanText(dbName) {
  const db = mongoose.connection.useDb(dbName, { useCache: false });
  const collections = (await db.db.listCollections().toArray()).map(c => c.name);

  for (const collName of ['program', 'programs', 'events']) {
    if (collections.includes(collName)) {
      await db.collection(collName).updateMany(
        { $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }, { date: '2026-10-25' }] },
        {
          $set: {
            subheadline: CLEAN_SUBHEADLINE,
            description: CLEAN_DESCRIPTION
          }
        }
      );
    }
  }
}

async function run() {
  await mongoose.connect(mongoUri);
  await cleanText('ekdujekeliye_oct25');
  await cleanText('ekdujekeliye_test_oct25');
  await cleanText('ekdujekeliye');
  await cleanText('ekdujekeliye_test');
  await mongoose.disconnect();
  console.log('Cleaned subheadline and description across all event collections in all databases!');
}

run();
