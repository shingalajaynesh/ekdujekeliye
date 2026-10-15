/**
 * PURPOSE: Operational mutation setting capacity to exact approved bookings count
 *          and status to 'housefull' (isHousefull: true) across all 11 completed past events
 *          in Surat and Bhavnagar.
 * TARGET COLLECTIONS: program, programs in ekdujekeliye
 * ENVIRONMENT: Production MongoDB (PROD_MONGO_URI / MONGO_URI)
 * ROLLBACK: Previous capacities logged before mutation for each event ID.
 * SAFETY GUARDS:
 *   - Strictly EXCLUDES active upcoming 25 Oct mega seminar (prog-25oct-mega-seminar-2026)
 *   - Strictly EXCLUDES TBD event (prog-1785924307713)
 *   - Defaults to DRY-RUN mode unless --apply flag is provided.
 */

import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env
const envPath = path.resolve(__dirname, '../../.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.substring(0, idx).trim();
      const val = trimmed.substring(idx + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  });
}

const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!mongoUri) {
  console.error('[FATAL] PROD_MONGO_URI / MONGO_URI missing from environment');
  process.exit(1);
}

const isApply = process.argv.includes('--apply');

// Exact list of 11 completed past event IDs to update
const TARGET_PAST_EVENT_IDS = [
  'prog-2026-06-27',
  'prog-2026-07-10',
  'prog-2026-07-24',
  'prog-2026-08-04',
  'prog-1784728718428', // 2026-08-07
  'prog-1785566789678', // 2026-08-09
  'prog-1786621655629', // 2026-08-21
  'prog-1786622570507', // 2026-08-27
  'prog-2026-09-07',
  'prog-2026-09-11',
  'prog-2026-09-19'    // Bhavnagar
];

async function run() {
  console.log('================================================================');
  console.log('EK DUJE KE LIYE — MARK PAST EVENTS HOUSEFULL & SYNC CAPACITY');
  console.log('================================================================');
  console.log(`Execution Mode : ${isApply ? 'APPLY (LIVE MUTATION)' : 'DRY-RUN (Simulated)'}`);
  console.log(`Target Database: ${mongoUri.replace(/:[^@]+@/, ':***@')}`);
  console.log(`Target Events  : ${TARGET_PAST_EVENT_IDS.length} completed past events`);
  console.log('Safety Guards  : UPCOMING 25 OCT & DATE TBA ARE STRICTLY EXCLUDED');
  console.log('================================================================\n');

  const conn = await mongoose.createConnection(mongoUri).asPromise();
  const db = conn.db;

  const targetEvents = await db.collection('program').find({
    id: { $in: TARGET_PAST_EVENT_IDS }
  }).sort({ date: 1 }).toArray();

  console.log(`[1/3] Found ${targetEvents.length} matching events in 'program' collection.\n`);

  const auditLog = [];

  for (const ev of targetEvents) {
    // Safety verification: Never touch 25 Oct or upcoming events
    if (ev.id === 'prog-25oct-mega-seminar-2026' || ev.date === '2026-10-25' || ev.date === 'TBD') {
      console.warn(`[SAFETY TRIGGERED] Skipping excluded event: ${ev.id}`);
      continue;
    }

    // Determine query for counting approved submissions
    let query = { programId: ev.id, status: 'approved' };
    if (ev.id === 'prog-2026-09-07') {
      query = {
        $or: [{ programId: ev.id }, { programId: 'prog-1787844365699-01' }, { programDate: '2026-09-07' }],
        status: 'approved'
      };
    } else if (ev.id === 'prog-2026-09-19' || ev.date === '2026-09-19') {
      query = {
        $or: [{ programId: ev.id }, { programDate: '2026-09-19' }],
        status: 'approved'
      };
    }

    const approvedCount = await db.collection('submission').countDocuments(query);

    auditLog.push({
      id: ev.id,
      date: ev.date,
      city: ev.city,
      name: ev.name,
      oldCapacity: ev.capacity,
      newCapacity: approvedCount,
      oldStatus: ev.status,
      newStatus: 'housefull',
      oldIsHousefull: ev.isHousefull,
      newIsHousefull: true
    });

    console.log(`[Event ${ev.date}] ${ev.name} (${ev.city})`);
    console.log(`  -> ID            : ${ev.id}`);
    console.log(`  -> Approved Count: ${approvedCount}`);
    console.log(`  -> Capacity      : ${ev.capacity} => ${approvedCount}`);
    console.log(`  -> Status        : "${ev.status}" => "housefull"`);
    console.log(`  -> isHousefull   : ${ev.isHousefull} => true`);

    if (isApply) {
      const updateDoc = {
        $set: {
          capacity: approvedCount,
          bookingsCount: approvedCount,
          status: 'housefull',
          isHousefull: true,
          isRegistrationOpen: false,
          isInquiryClosed: true,
          isPaymentEnabled: false,
          updatedAt: new Date()
        }
      };

      // 1. Update in primary 'program' collection
      await db.collection('program').updateOne({ _id: ev._id }, updateDoc);

      // 2. Also update in secondary 'programs' collection if present
      await db.collection('programs').updateMany({ id: ev.id }, updateDoc);

      console.log(`  -> [APPLIED] Updated successfully.`);
    } else {
      console.log(`  -> [DRY-RUN] No database change made.`);
    }
    console.log('----------------------------------------------------------------');
  }

  // Verification step
  console.log('\n[2/3] Verification of updated events:');
  const verifiedEvents = await db.collection('program').find({
    id: { $in: TARGET_PAST_EVENT_IDS }
  }).sort({ date: 1 }).toArray();

  for (const v of verifiedEvents) {
    console.log(`  - [${v.id}] ${v.date} (${v.city}): Capacity=${v.capacity}, Status="${v.status}", isHousefull=${v.isHousefull}`);
  }

  // Safety Verification: Ensure 25 Oct and TBD are completely untouched
  console.log('\n[3/3] Safety Verification of protected events:');
  const protectedEvents = await db.collection('program').find({
    id: { $in: ['prog-25oct-mega-seminar-2026', 'prog-1785924307713'] }
  }).toArray();

  for (const p of protectedEvents) {
    console.log(`  - [PROTECTED] [${p.id}] ${p.date}: Capacity=${p.capacity}, Status="${p.status}", isHousefull=${p.isHousefull} (UNTOUCHED)`);
  }

  // Also check ekdujekeliye_oct25
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const octMega = await octDb.collection('program').findOne({ id: 'prog-25oct-mega-seminar-2026' });
  if (octMega) {
    console.log(`  - [PROTECTED OCT25] [${octMega.id}] ${octMega.date}: Capacity=${octMega.capacity}, Status="${octMega.status}", isHousefull=${octMega.isHousefull} (UNTOUCHED)`);
  }

  console.log('\n================================================================');
  console.log(`COMPLETION: ${auditLog.length} events processed in mode: ${isApply ? 'APPLIED' : 'DRY-RUN'}`);
  console.log('================================================================\n');

  await conn.close();
}

run().catch(err => {
  console.error('[FATAL ERROR]', err);
  process.exit(1);
});
