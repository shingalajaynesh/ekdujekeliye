/**
 * Invitation card: seat number on the card, and the editor's exact-card preview. Test DB only.
 */
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { invitationCardService } from '../src/services/invitationCard.service.js';
import { previewEventCard } from '../src/modules/events/event.controller.js';

if (env.APP_ENV === 'production') {
  console.error('Refusing to run against production.');
  process.exit(1);
}

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };

const RUN = `CARD_TEST_${Date.now()}`;
const EVENT_ID = `prog-card-test-${Date.now()}`;

async function callPreview(body) {
  let status = 200;
  let payload = null;
  const res = { set() {}, status(c) { status = c; return this; }, json(d) { payload = d; return this; } };
  await previewEventCard({ params: { id: EVENT_ID }, body }, res);
  return { status, payload };
}

async function run() {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  if (!/test/i.test(mongoose.connection.db.databaseName)) throw new Error('Refusing to run on a non-test database');

  const event = await Event.create({
    id: EVENT_ID, slug: EVENT_ID, name: 'Card Test', date: '2027-03-14', time: '8:30 PM', capacity: 10,
    sequenceNumber: 94, photoShape: 'circle', heartX: 157, heartY: 91, heartWidth: 260, heartHeight: 260, testRunId: RUN
  });
  const reg = await Registration.create({
    inquiryId: `EK94-INQ-001-${RUN.slice(-4)}`, husbandName: 'Card', wifeName: 'Test', surname: 'Couple',
    phoneNumber: '9200000001', programId: EVENT_ID, status: 'approved', testRunId: RUN
  });

  console.log('\n--- Seat number on the card ---');
  const before = invitationCardService.calculateInvitationHash(reg.toObject(), event.toObject());
  const legacyStyle = invitationCardService.calculateInvitationHash({ ...reg.toObject(), seatNumber: undefined }, event.toObject());
  check(before === legacyStyle, 'Couple without a seat number keeps the same card fingerprint (no mass redraw)');
  const after = invitationCardService.calculateInvitationHash({ ...reg.toObject(), seatNumber: 'EK94-WH-001' }, event.toObject());
  check(before !== after, 'Issuing a seat number changes the fingerprint, so the card is redrawn');
  const moved = invitationCardService.calculateInvitationHash({ ...reg.toObject(), seatNumber: 'EK94-PL-001' }, event.toObject());
  check(after !== moved, 'Seat moved by an upgrade redraws the card again');

  console.log('\n--- Exact card preview ---');
  const ok = await callPreview({ heartX: 150, photoShape: 'heart' });
  check(ok.status === 200 && /^data:image\/jpeg;base64,/.test(ok.payload?.image || ''), 'Server draws a JPEG from unsaved settings');
  check(Buffer.from((ok.payload?.image || '').split(',')[1] || '', 'base64').length > 1000, 'Image has real content');
  check(ok.payload?.couple === reg.inquiryId, `Uses a real couple from the event (${ok.payload?.couple})`);
  const stored = await Event.findOne({ id: EVENT_ID }).lean();
  check(stored.heartX === 157 && stored.photoShape === 'circle', 'Preview saved nothing on the event');

  const outside = await callPreview({ cardTemplate: 'https://example.com/card.png' });
  check(outside.status === 400, 'Template from an outside website is refused');
  const badNumber = await callPreview({ heartX: 'abc' });
  check(badNumber.status === 400, 'Non-number position refused');
}

run()
  .catch((err) => { failed++; console.error('Suite error:', err); })
  .finally(async () => {
    await Registration.deleteMany({ testRunId: RUN }).catch(() => {});
    await Event.deleteMany({ testRunId: RUN }).catch(() => {});
    await mongoose.disconnect();
    console.log(`\nInvitation card tests: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  });
