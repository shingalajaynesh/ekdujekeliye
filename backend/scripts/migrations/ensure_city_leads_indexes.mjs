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

function getBaseUri(uri) {
  try {
    const parsed = new URL(uri);
    parsed.pathname = '/';
    return parsed.toString();
  } catch {
    return uri;
  }
}

async function ensureCityLeadIndexesForDb(conn, dbName) {
  const db = conn.useDb(dbName, { useCache: true }).db;
  const collections = (await db.listCollections().toArray()).map((c) => c.name);
  if (!collections.includes('city_leads')) {
    await db.createCollection('city_leads');
    console.log(`[${dbName}] Created collection city_leads`);
  }

  const coll = db.collection('city_leads');
  const indexes = [
    {
      key: { phoneNumber: 1, stateNormalized: 1, cityNormalized: 1 },
      options: { unique: true, name: 'uniq_city_lead_phone_state_city', background: true }
    },
    {
      key: { stateNormalized: 1, cityNormalized: 1, createdAt: -1 },
      options: { name: 'idx_city_lead_state_city_created', background: true }
    },
    {
      key: { status: 1, createdAt: -1 },
      options: { name: 'idx_city_lead_status_created', background: true }
    },
    {
      key: { createdAt: -1 },
      options: { name: 'idx_city_lead_created', background: true }
    }
  ];

  for (const idx of indexes) {
    await coll.createIndex(idx.key, idx.options);
    console.log(`[${dbName}] Ensured index ${idx.options.name}`);
  }
}

async function run() {
  const args = new Set(process.argv.slice(2));
  const includeProd = args.has('--prod');

  const localEnv = loadEnv(path.resolve(__dirname, '../../.env'));
  const prodEnv = loadEnv(path.resolve(__dirname, '../../.env.production'));

  const targetConfigs = [];
  const testUri = localEnv.MONGO_URI || localEnv.MONGODB_URI;
  if (testUri) {
    targetConfigs.push({ uri: testUri, dbName: 'ekdujekeliye_test' });
  }
  if (includeProd) {
    const prodUri = prodEnv.MONGO_URI || prodEnv.MONGODB_URI;
    if (!prodUri) {
      throw new Error('Cannot find .env.production MONGO_URI for --prod run.');
    }
    targetConfigs.push({ uri: prodUri, dbName: 'ekdujekeliye' });
  }

  if (targetConfigs.length === 0) {
    throw new Error('No MongoDB URI found in backend/.env.');
  }

  for (const cfg of targetConfigs) {
    const conn = await mongoose.createConnection(getBaseUri(cfg.uri), {
      serverSelectionTimeoutMS: 15000,
      family: 4
    }).asPromise();

    try {
      await ensureCityLeadIndexesForDb(conn, cfg.dbName);
    } finally {
      await conn.close();
    }
  }
  console.log('Done ensuring city_leads indexes.');
}

run().catch((err) => {
  console.error('Migration error:', err);
  process.exit(1);
});
