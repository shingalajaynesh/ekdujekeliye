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

if (!mongoUri) {
  console.error('No MONGODB_URI found.');
  process.exit(1);
}

const TARGET_DBS = [
  'ekdujekeliye',
  'ekdujekeliye_oct25',
  'ekdujekeliye_test',
  'ekdujekeliye_test_oct25'
];

async function ensureIndexesForDb(db, dbName) {
  console.log(`\n=== Processing Database: ${dbName} ===`);
  const collections = (await db.listCollections().toArray()).map(c => c.name);

  // 1. Registrations / Submissions collection
  const subCollName = collections.includes('submission') ? 'submission' : collections.includes('registrations') ? 'registrations' : null;
  if (subCollName) {
    const coll = db.collection(subCollName);
    console.log(`-> Creating indexes on ${dbName}.${subCollName}...`);

    const regIndexes = [
      { key: { programId: 1, isDeleted: 1, 'payment.paidAt': -1 }, name: 'idx_perf_programId_isDeleted_paidAt' },
      { key: { isDeleted: 1, 'payment.paidAt': -1 }, name: 'idx_perf_isDeleted_paidAt' },
      { key: { isDeleted: 1, programId: 1, status: 1, createdAt: -1 }, name: 'idx_perf_isDeleted_programId_status_createdAt' },
      { key: { husbandName: 1, surname: 1, isDeleted: 1 }, name: 'idx_perf_names_isDeleted' },
      { key: { phoneNumber: 1, isDeleted: 1 }, name: 'idx_perf_phone_isDeleted' },
      { key: { programId: 1, attendance: 1, isDeleted: 1 }, name: 'idx_perf_programId_attendance_isDeleted' }
    ];

    for (const idx of regIndexes) {
      try {
        await coll.createIndex(idx.key, { name: idx.name, background: true });
        console.log(`   ✓ Created ${idx.name}`);
      } catch (err) {
        console.warn(`   ! Note for ${idx.name}:`, err.message);
      }
    }
  }

  // 2. Passes collection
  const passCollName = collections.includes('passes') ? 'passes' : null;
  if (passCollName) {
    const coll = db.collection(passCollName);
    console.log(`-> Creating indexes on ${dbName}.${passCollName}...`);

    const passIndexes = [
      { key: { eventId: 1, firstScannedAt: 1, status: 1 }, name: 'idx_perf_pass_event_firstScanned_status' },
      { key: { eventId: 1, lastScannedAt: -1 }, name: 'idx_perf_pass_event_lastScanned' },
      { key: { passId: 1 }, name: 'idx_perf_pass_passId' },
      { key: { qrToken: 1 }, name: 'idx_perf_pass_qrToken' }
    ];

    for (const idx of passIndexes) {
      try {
        await coll.createIndex(idx.key, { name: idx.name, background: true });
        console.log(`   ✓ Created ${idx.name}`);
      } catch (err) {
        console.warn(`   ! Note for ${idx.name}:`, err.message);
      }
    }
  }

  // 3. ScanRecords collection
  const scanCollName = collections.includes('scanrecords') ? 'scanrecords' : collections.includes('scan_records') ? 'scan_records' : null;
  if (scanCollName) {
    const coll = db.collection(scanCollName);
    console.log(`-> Creating indexes on ${dbName}.${scanCollName}...`);

    const scanIndexes = [
      { key: { eventId: 1, result: 1, receivedAtServer: -1 }, name: 'idx_perf_scan_event_result_received' },
      { key: { deviceId: 1, scanLocalId: 1 }, name: 'idx_perf_scan_device_localId' }
    ];

    for (const idx of scanIndexes) {
      try {
        await coll.createIndex(idx.key, { name: idx.name, background: true });
        console.log(`   ✓ Created ${idx.name}`);
      } catch (err) {
        console.warn(`   ! Note for ${idx.name}:`, err.message);
      }
    }
  }
}

async function run() {
  const conn = await mongoose.createConnection(mongoUri).asPromise();
  console.log('Connected to MongoDB cluster.');

  try {
    for (const dbName of TARGET_DBS) {
      try {
        const db = conn.useDb(dbName).db;
        await ensureIndexesForDb(db, dbName);
      } catch (dbErr) {
        console.warn(`Skipping or failed for ${dbName}:`, dbErr.message);
      }
    }
    console.log('\nAll performance compound indexes applied successfully!');
  } finally {
    await conn.close();
  }
}

run().catch((err) => {
  console.error('Fatal error during index creation:', err);
  process.exit(1);
});
