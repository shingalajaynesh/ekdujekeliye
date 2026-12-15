/**
 * Phase 3 part 4: ekdujekeliye.in/<code> short links read from the database. Test DB only.
 */
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { FreeSeatLink } from '../src/models/FreeSeatLink.js';
import { TrackingLink } from '../src/models/TrackingLink.js';
import { resolveShortLink } from '../src/modules/tracking/shortLink.controller.js';

if (env.APP_ENV === 'production') {
  console.error('Refusing to run against production.');
  process.exit(1);
}

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };

const STAMP = String(Date.now()).slice(-6);
const FREE = `fsl${STAMP}`;
const ONE = `TLA${STAMP}`;
const TWO = `TLB${STAMP}`;
const OFF = `TLC${STAMP}`;
const EVENT_ID = `prog-short-${STAMP}`;

async function lookup(code) {
  let status = 200;
  let payload = null;
  const res = { status(c) { status = c; return this; }, json(d) { payload = d; return this; } };
  await resolveShortLink({ params: { code } }, res);
  return { status, payload };
}

async function run() {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  if (!/test/i.test(mongoose.connection.db.databaseName)) throw new Error('Refusing to run on a non-test database');

  await FreeSeatLink.create({ name: 'Short Test', code: FREE, programId: EVENT_ID, targetZoneId: 'zone-gold', targetZoneName: 'Gold' });
  const base = { name: 'Short Test', programId: EVENT_ID, targetZoneId: 'zone-gold', targetZoneName: 'Gold', targetPrice: 2400 };
  await TrackingLink.create({ ...base, code: ONE, allowedTiers: ['zone-gold'] });
  await TrackingLink.create({ ...base, code: TWO, allowedTiers: ['zone-gold', 'zone-silver'] });
  await TrackingLink.create({ ...base, code: OFF, status: 'INACTIVE' });

  const free = await lookup(FREE.toUpperCase());
  check(free.payload?.destination === `/free-pass?code=${FREE}`, `Free-seat link (any letter case) -> ${free.payload?.destination}`);
  const one = await lookup(ONE.toLowerCase());
  check(one.payload?.destination === `/event/${EVENT_ID}?ref=${ONE}&tier=zone-gold`, `One-tier tracking link -> ${one.payload?.destination}`);
  const two = await lookup(TWO);
  check(two.payload?.destination === `/event/${EVENT_ID}?ref=${TWO}`, 'Two-tier tracking link opens the event with all its tiers');
  check((await lookup(OFF)).status === 404, 'Inactive tracking link: not found');
  check((await lookup(`none${STAMP}`)).status === 404, 'Unknown code: not found');
  check((await lookup('../admin')).status === 404, 'Unsafe code rejected before any lookup');
}

run()
  .catch((err) => { failed++; console.error('Suite error:', err); })
  .finally(async () => {
    await FreeSeatLink.deleteMany({ code: FREE }).catch(() => {});
    await TrackingLink.deleteMany({ code: { $in: [ONE, TWO, OFF] } }).catch(() => {});
    await mongoose.disconnect();
    console.log(`\nShort link tests: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  });
