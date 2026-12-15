/**
 * Creates the seat-number indexes on registrations (collection `submission`).
 * autoIndex is off, so this must run once per database before the seat-number release.
 *
 *   node --env-file=.env scripts/migrate-registration-seat-indexes.mjs            (dry run)
 *   node --env-file=.env scripts/migrate-registration-seat-indexes.mjs --execute  (create)
 *
 * Safe to re-run: existing indexes with the same name are left as they are.
 * No registration documents are changed.
 */
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { getOct25Database } from '../src/db/megaEventDb.js';

const EXECUTE = process.argv.includes('--execute');

const SEAT_INDEXES = [
  {
    key: { seatEventId: 1, seatZoneId: 1, seatSeq: 1 },
    options: { name: 'uniq_event_zone_seat', unique: true, partialFilterExpression: { seatSeq: { $type: 'number' } } }
  },
  { key: { seatNumber: 1 }, options: { name: 'seat_number_lookup', sparse: true } },
  { key: { 'upgradeHold.expiresAt': 1 }, options: { name: 'upgrade_hold_expiry', sparse: true } }
];

async function ensureOn(label, db) {
  const coll = db.collection('submission');
  const existing = new Set((await coll.indexes().catch(() => [])).map((i) => i.name));
  for (const { key, options } of SEAT_INDEXES) {
    if (existing.has(options.name)) {
      console.log(`[${label}] ${options.name}: already present`);
      continue;
    }
    if (!EXECUTE) {
      console.log(`[${label}] ${options.name}: would create ${JSON.stringify(key)}`);
      continue;
    }
    await coll.createIndex(key, options);
    console.log(`[${label}] ${options.name}: created`);
  }
}

async function main() {
  console.log(`Mode: ${EXECUTE ? 'EXECUTE' : 'DRY RUN (pass --execute to create)'}`);
  await mongoose.connect(env.MONGO_URI);
  await ensureOn(`primary:${mongoose.connection.db.databaseName}`, mongoose.connection.db);

  const oct = getOct25Database();
  await ensureOn(`oct25:${oct.connection.db.databaseName}`, oct.connection.db);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
