/**
 * Registration Desk funnel — test DB only.
 * Every registration is counted once by status and once by source; buckets add up to the total;
 * tier seats used come from approved couples against the event's configured capacity.
 */
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Registration } from '../src/models/Registration.js';
import { getRegistrationFunnel, FUNNEL_STATUSES } from '../src/modules/registrations/registrationFunnel.service.js';

if (env.APP_ENV === 'production') {
  console.error('Refusing to run funnel tests against production.');
  process.exit(1);
}

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };

const RUN = `FUNNEL_TEST_${Date.now()}`;
const EVENT_ID = `prog-funnel-test-${Date.now()}`;
const event = {
  id: EVENT_ID,
  hasZones: true,
  capacity: 5,
  zones: [
    { id: 'zone-wh', name: 'Warm Hug', capacity: 3 },
    { id: 'zone-pl', name: 'Pure Love', capacity: 2 }
  ]
};
let n = 0;
const reg = (overrides) => {
  n += 1;
  return {
    inquiryId: `EK93-INQ-${n}-${RUN.slice(-5)}`,
    husbandName: 'F', wifeName: 'T', surname: `S${n}`,
    phoneNumber: `91000${String(n).padStart(5, '0')}`,
    programId: EVENT_ID,
    zoneId: 'zone-wh',
    zoneName: 'Warm Hug',
    testRunId: RUN,
    ...overrides
  };
};

async function run() {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  if (!/test/i.test(mongoose.connection.db.databaseName)) throw new Error('Refusing to run on a non-test database');

  const paid = { status: 'approved', attendance: 'present', couplePhoto: 'https://cdn.example.com/photo.jpg', payment: { status: 'captured', amount: 999, provider: 'razorpay' } };
  await Registration.insertMany([
    reg({ status: 'inquiry', zoneId: null, zoneName: null }),
    reg({ status: 'pending', payment: { status: 'created', amount: 999, razorpayOrderId: 'order_live' } }),
    reg({ status: 'pending', payment: { status: 'pending', amount: 999 } }),
    reg({ ...paid }),
    reg({ ...paid, promoCode: { code: 'SAVE10' } }),
    reg({ ...paid, zoneId: 'zone-pl', zoneName: 'Pure Love', trackingLinkCode: 'insta' }),
    reg({ ...paid, zoneId: 'zone-pl', zoneName: 'Pure Love', team100MemberId: new mongoose.Types.ObjectId() }),
    reg({ status: 'approved', isVip: true, vipLinkCode: 'VIP1', payment: { status: 'captured', amount: 0, provider: 'manual_invite' } }),
    reg({ status: 'approved', freeSeatLinkId: new mongoose.Types.ObjectId(), payment: { status: 'captured', amount: 0, provider: 'free' } }),
    reg({ status: 'approved', whatsappConsentSource: 'admin_direct', payment: { status: 'captured', amount: 0, provider: 'free' } }),
    reg({ status: 'rejected', payment: { status: 'failed', amount: 999 } }),
    reg({ ...paid, isDeleted: true })
  ]);
  // Reservation older than 30 minutes is no longer "reserved".
  await Registration.collection.insertOne({
    ...reg({ status: 'pending', payment: { status: 'created', amount: 999, razorpayOrderId: 'order_old' } }),
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000)
  });

  const f = await getRegistrationFunnel({
    models: [Registration],
    matchFilter: { isDeleted: { $ne: true }, programId: EVENT_ID },
    event
  });

  console.log('\n--- Status ---');
  check(f.total === 12, `Deleted record excluded, 12 counted (${f.total})`);
  check(FUNNEL_STATUSES.reduce((s, k) => s + f.status[k], 0) === f.total, 'Status buckets add up to the total');
  check(f.status.inquiry === 1, 'Inquiry 1');
  check(f.status.reserved === 1, `Reserved 1: only the live checkout (${f.status.reserved})`);
  check(f.status.unpaid === 2, `Unpaid 2: no order + expired order (${f.status.unpaid})`);
  check(f.status.paid === 4, `Paid 4 (${f.status.paid})`);
  check(f.status.vip === 1 && f.status.freeSeat === 1, 'VIP 1, free seat 1');
  check(f.status.complimentary === 1, 'Admin ₹0 approval is complimentary, not paid');
  check(f.status.rejected === 1, 'Rejected 1');
  check(f.approved === 7, `Approved 7 (${f.approved})`);
  check(f.waiting === 4, `Waiting 4 = 1 inquiry + 1 reserved + 2 unpaid (${f.waiting})`);
  check(f.present === 4, `Gate present 4 (${f.present})`);
  check(f.missingPhoto === 3, `Approved missing photos 3 (${f.missingPhoto})`);

  console.log('\n--- Source ---');
  const src = Object.fromEntries(f.sources.map((s) => [s.key, s]));
  check(f.sources.reduce((s, x) => s + x.total, 0) === f.total, 'Source buckets add up to the total');
  check(src.public?.total === 6, `Public form 6 (${src.public?.total})`);
  check(src.promo?.approved === 1 && src.tracking?.approved === 1 && src.team100?.approved === 1, 'Promo, tracking and TEAM 100 each 1 approved');
  check(src.vip?.total === 1 && src.freeSeat?.total === 1 && src.admin?.total === 1, 'VIP, free-seat and admin desk each 1');

  console.log('\n--- Tier ---');
  const wh = f.tiers.find((t) => t.zoneId === 'zone-wh');
  const pl = f.tiers.find((t) => t.zoneId === 'zone-pl');
  check(wh?.code === 'WH' && wh.capacity === 3, 'Warm Hug code and capacity from the event');
  check(
    wh?.seatsUsed === 5 &&
      wh?.paid === 2 &&
      wh?.vip === 1 &&
      wh?.freeSeat === 1 &&
      wh?.complimentary === 1 &&
      wh?.present === 2 &&
      wh?.missingPhoto === 3 &&
      wh.reserved === 1 &&
      wh.unpaid === 2 &&
      wh?.rejected === 1,
    `WH 5 used (2 paid, 1 VIP, 1 free, 1 comp), 2 present, 3 missing photo, 1 reserved, 2 unpaid, 1 rejected (${wh?.seatsUsed}/${wh?.paid}/${wh?.present}/${wh?.missingPhoto})`
  );
  check(
    pl?.seatsUsed === 2 && pl?.paid === 2 && pl?.present === 2 && pl?.missingPhoto === 0 && pl?.vip === 0 && pl?.freeSeat === 0 && pl.capacity === 2,
    `PL 2 / 2 (2 paid, 2 present, 0 missing photo) (${pl?.seatsUsed}/${pl?.paid}/${pl?.present})`
  );
  check(!f.tiers.some((t) => t.zoneId === 'unassigned'), 'Step-1 inquiry (no tier chosen) does not create a fake tier row');
}

run()
  .catch((err) => { failed++; console.error('Suite error:', err); })
  .finally(async () => {
    await Registration.deleteMany({ testRunId: RUN }).catch(() => {});
    await mongoose.disconnect();
    console.log(`\nFunnel tests: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  });
