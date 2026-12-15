/**
 * Phase 4: pass paths that change a couple's seat. Test DB only, WhatsApp in mock mode.
 *  1. Rejected (cancelled) pass is refused by the offline gate package.
 *  2. Moving a couple to another event gives a QR signed for the new event (existing transfer step).
 *  3. A rejected couple gets no queued payment reminder.
 */
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { Pass } from '../src/models/Pass.js';
import { ScanRecord } from '../src/models/ScanRecord.js';
import { WhatsappMessage } from '../src/models/WhatsappMessage.js';
import { qrPassService, verifyPassToken } from '../src/modules/passes/qrPass.service.js';
import { prepareOfflineEvent, handleOnlineScan } from '../src/modules/scanner/scanner.controller.js';
import { registrationTransferService } from '../src/modules/registrations/registration-transfer.service.js';
import { communicationSchedulerService } from '../src/services/communicationScheduler.service.js';
import { eventService } from '../src/modules/events/event.service.js';

if (env.APP_ENV === 'production' || env.WHATSAPP_MODE === 'production') {
  console.error('Refusing to run against production.');
  process.exit(1);
}

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };

const RUN = `P4_${Date.now()}`;
const STAMP = String(Date.now()).slice(-5);
const EVENT_A = `prog-p4-a-${STAMP}`;
const EVENT_B = `prog-p4-b-${STAMP}`;
const zones = [{ id: 'zone-gold', name: 'Gold', code: 'GD', price: 1500, capacity: 20, gate: 'A' }];

const mockRes = () => ({
  statusCode: 200, data: null, headers: {},
  status(c) { this.statusCode = c; return this; },
  set(k, v) { this.headers[String(k).toLowerCase()] = v; return this; },
  setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; return this; },
  json(d) { this.data = d; return this; },
  end() { return this; }
});

async function scan(qrToken, eventId, device) {
  const res = mockRes();
  await handleOnlineScan({ body: { qrToken, eventId, deviceId: device, deviceSequence: 1 }, headers: {}, user: { role: 'SUPER_ADMIN', username: 'p4' } }, res);
  return res.data?.result || res.data?.status || `HTTP_${res.statusCode}`;
}

async function couple(n, eventId, status = 'approved') {
  return Registration.create({
    inquiryId: `EK9${n}-INQ-${STAMP}`, husbandName: `H${n}`, wifeName: `W${n}`, surname: 'Phase4',
    phoneNumber: `918320${STAMP}${n}`.slice(0, 12), programId: eventId, programDate: '2027-06-06',
    zoneId: 'zone-gold', zoneName: 'Gold', status,
    payment: { status: status === 'approved' ? 'captured' : 'pending', amount: 1500 },
    whatsappOptIn: true, testRunId: RUN
  });
}

async function run() {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  if (!/test/i.test(mongoose.connection.db.databaseName)) throw new Error('Refusing to run on a non-test database');

  const base = { date: '2027-06-06', time: '8:30 PM', capacity: 40, hasZones: true, price: 1500, status: 'upcoming', zones, testRunId: RUN };
  await Event.create({ ...base, id: EVENT_A, slug: EVENT_A, name: 'Phase 4 A', sequenceNumber: 91 });
  await Event.create({ ...base, id: EVENT_B, slug: EVENT_B, name: 'Phase 4 B', sequenceNumber: 92 });
  eventService.invalidateCache();
  const eventA = await Event.findOne({ id: EVENT_A }).lean();

  const kept = await couple(1, EVENT_A);
  const rejected = await couple(2, EVENT_A);
  const moved = await couple(3, EVENT_A);
  const keptPass = await qrPassService.ensurePass(kept, eventA);
  const rejectedPass = await qrPassService.ensurePass(rejected, eventA);
  const movedPass = await qrPassService.ensurePass(moved, eventA);

  console.log('\n--- 1. Rejected couple at an offline gate ---');
  await Registration.updateOne({ _id: rejected._id }, { $set: { status: 'rejected' } });
  await Pass.updateMany({ inquiryId: rejected.inquiryId, status: { $in: ['ACTIVE', 'USED'] } }, { $set: { status: 'CANCELLED' } }); // what rejectRegistration does
  const prep = mockRes();
  await prepareOfflineEvent({ body: { eventId: EVENT_A }, headers: {}, user: { role: 'SUPER_ADMIN', username: 'p4' } }, prep);
  const refused = prep.data?.revokedPassIds || [];
  check(prep.statusCode === 200, 'Offline package prepared');
  check(refused.includes(rejectedPass.passId), 'Cancelled pass is in the offline refuse list');
  check(!refused.includes(keptPass.passId), 'Active pass is not in the refuse list');
  check(Boolean(prep.data?.roster?.[keptPass.passId]) && !prep.data?.roster?.[rejectedPass.passId], 'Roster holds the active couple only');

  console.log('\n--- 2. Couple moved to another event ---');
  const oldToken = movedPass.qrToken;
  await registrationTransferService.transferSubmissions([moved.inquiryId], EVENT_B);
  const movedNow = await Registration.findById(moved._id);
  const eventB = await Event.findOne({ id: EVENT_B }).lean();
  const newPass = await qrPassService.ensurePass(movedNow, eventB);
  const signed = verifyPassToken(newPass.qrToken);
  check(signed.valid && signed.payload?.eventId === EVENT_B, `New QR is signed for the new event (${signed.payload?.eventId})`);
  check(newPass.eventId === EVENT_B && newPass.version > movedPass.version, `Pass moved to the new event with a new version (v${newPass.version})`);
  check(movedNow.seatEventId === EVENT_B && /^EK92-GD-/.test(movedNow.seatNumber || ''), `Seat moved to the new event (${movedNow.seatNumber})`);
  const again = await qrPassService.ensurePass(movedNow, eventB);
  check(again.passId === newPass.passId && again.qrToken === newPass.qrToken, 'Loading the pass again does not reissue it (idempotent)');
  const oldAtNew = await scan(oldToken, EVENT_B, `P4-B0-${STAMP}`);
  check(!['VALID', 'ACCEPTED'].includes(oldAtNew), `Old QR refused at the new event (${oldAtNew})`);
  const newScan = await scan(newPass.qrToken, EVENT_B, `P4-B-${STAMP}`);
  check(['VALID', 'ACCEPTED'].includes(newScan), `New QR admitted at the new event (${newScan})`);
  const oldScan = await scan(oldToken, EVENT_A, `P4-A-${STAMP}`);
  check(!['VALID', 'ACCEPTED'].includes(oldScan), `Old QR refused at the old event (${oldScan})`);
  const keptAgain = await qrPassService.ensurePass(kept, eventA);
  check(keptAgain.qrToken === keptPass.qrToken, 'Couple who did not move keeps the same QR');

  console.log('\n--- 3. Payment reminder after rejection ---');
  const unpaid = await couple(4, EVENT_A, 'pending');
  const msg = await WhatsappMessage.create({
    messageId: `P4-MSG-${STAMP}`, recipientPhone: unpaid.phoneNumber, eventId: EVENT_A, registrationId: unpaid._id,
    inquiryId: unpaid.inquiryId, messageType: 'payment_pending', templateName: 'edkl_payment_reminder_v1',
    trigger: 'payment_reminder_24h', status: 'QUEUED', scheduledFor: new Date(Date.now() - 60000),
    idempotencyKey: `P4:${STAMP}:reminder`
  });
  await Registration.updateOne({ _id: unpaid._id }, { $set: { status: 'rejected' } });
  await communicationSchedulerService.processScheduledJobs({ eventId: EVENT_A });
  const after = await WhatsappMessage.findById(msg._id).lean();
  check(after?.status === 'CANCELLED', `Queued reminder cancelled (${after?.status}: ${after?.lastErrorMessage || ''})`);
}

run()
  .catch((err) => { failed++; console.error('Suite error:', err); })
  .finally(async () => {
    const regs = await Registration.find({ testRunId: RUN }).select('_id inquiryId').lean().catch(() => []);
    await Pass.deleteMany({ registrationId: { $in: regs.map(r => r._id) } }).catch(() => {});
    await ScanRecord.deleteMany({ eventId: { $in: [EVENT_A, EVENT_B] } }).catch(() => {});
    await WhatsappMessage.deleteMany({ $or: [{ eventId: { $in: [EVENT_A, EVENT_B] } }, { registrationId: { $in: regs.map(r => r._id) } }] }).catch(() => {});
    await Registration.deleteMany({ testRunId: RUN }).catch(() => {});
    await Event.deleteMany({ testRunId: RUN }).catch(() => {});
    await mongoose.disconnect();
    console.log(`\nPhase 4 pass path tests: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  });
