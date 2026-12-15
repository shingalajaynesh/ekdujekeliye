/**
 * Phase 3 part 3: tracking links read tiers from the event, and a link's price applies only to its own tier.
 * Test DB only. Razorpay is stubbed.
 */
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { TrackingLink } from '../src/models/TrackingLink.js';
import { createTrackingLink } from '../src/modules/tracking/tracking.controller.js';
import { paymentService } from '../src/modules/payments/payment.service.js';
import { razorpayService } from '../src/integrations/razorpay/razorpay.service.js';
import { eventService } from '../src/modules/events/event.service.js';

if (env.APP_ENV === 'production') {
  console.error('Refusing to run against production.');
  process.exit(1);
}

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };

const RUN = `DYN_TIER_${Date.now()}`;
const EVENT_ID = `prog-dyn-tier-${Date.now()}`;
const CODE = `DT${String(Date.now()).slice(-6)}`;

async function callCreate(body) {
  let status = 200;
  let payload = null;
  const res = { status(c) { status = c; return this; }, json(d) { payload = d; return this; } };
  await createTrackingLink({ body, user: { username: 'test' } }, res);
  return { status, payload };
}

async function orderAmount(zoneId) {
  const inquiryId = `EK93-INQ-${zoneId.slice(-1)}${String(Date.now()).slice(-5)}`;
  await Registration.create({
    inquiryId, husbandName: 'Dyn', wifeName: 'Tier', surname: 'Test', phoneNumber: `93${String(Date.now()).slice(-8)}`,
    programId: EVENT_ID, programDate: '2027-04-18', zoneId, status: 'pending',
    trackingLinkCode: CODE, payment: { status: 'pending' }, testRunId: RUN
  });
  let captured = null;
  const original = razorpayService.createOrder;
  razorpayService.createOrder = async (p) => { captured = p.amountInr; return { id: `order_${inquiryId}`, amount: Math.round(p.amountInr * 100), currency: 'INR', status: 'created' }; };
  try {
    await paymentService.createCheckoutOrder({ inquiryId });
  } finally {
    razorpayService.createOrder = original;
  }
  return captured;
}

async function run() {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  if (!/test/i.test(mongoose.connection.db.databaseName)) throw new Error('Refusing to run on a non-test database');

  await Event.create({
    id: EVENT_ID, slug: EVENT_ID, name: 'Dynamic Tier Test', date: '2027-04-18', time: '8:30 PM', city: 'Rajkot',
    capacity: 200, hasZones: true, price: 1200, status: 'upcoming', sequenceNumber: 93, testRunId: RUN,
    zones: [
      { id: 'zone-silver', name: 'Silver', price: 1200, capacity: 100, gate: 'A' },
      { id: 'zone-gold', name: 'Gold', price: 2400, capacity: 100, gate: 'B' }
    ]
  });
  eventService.invalidateCache();

  console.log('\n--- Creating a tracking link ---');
  const noEvent = await callCreate({ name: 'Partner', code: CODE });
  check(noEvent.status === 400, 'No event chosen: refused (no silent 25 Oct default)');
  const allEvents = await callCreate({ name: 'Partner', code: CODE, programId: 'all' });
  check(allEvents.status === 400, '"All events" chosen: refused');
  const wrongTier = await callCreate({ name: 'Partner', code: CODE, programId: EVENT_ID, allowedTiers: ['zone-heartbeat'] });
  check(wrongTier.status === 400, 'Tier from another event (zone-heartbeat): refused');
  const ok = await callCreate({ name: 'Partner', code: CODE, programId: EVENT_ID, allowedTiers: ['zone-silver', 'zone-gold'] });
  const link = ok.payload?.link || await TrackingLink.findOne({ code: CODE }).lean();
  check(ok.status === 201 && link, 'Link created for the chosen event');
  check(link?.programId === EVENT_ID && link?.programName === 'Dynamic Tier Test', 'Link stores this event, not 25 Oct');
  check(link?.targetZoneId === 'zone-silver' && link?.targetPrice === 1200, 'Link price comes from the event tier (₹1,200)');

  console.log('\n--- Paying through a two-tier link ---');
  await TrackingLink.updateOne({ code: CODE }, { $set: { targetPrice: 999, testRunId: RUN } }); // campaign price on Silver
  const silver = await orderAmount('zone-silver');
  check(silver === 999, `Silver pays the link price (₹${silver})`);
  const gold = await orderAmount('zone-gold');
  check(gold === 2400, `Gold pays its own tier price, not the link price (₹${gold})`);
}

run()
  .catch((err) => { failed++; console.error('Suite error:', err); })
  .finally(async () => {
    await Registration.deleteMany({ testRunId: RUN }).catch(() => {});
    await TrackingLink.deleteMany({ code: CODE }).catch(() => {});
    await Event.deleteMany({ testRunId: RUN }).catch(() => {});
    await mongoose.disconnect();
    console.log(`\nDynamic tracking tier tests: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  });
