/**
 * Test Suite: Step-1 "Next" lead capture for tiered events
 * Verifies that:
 * 1. Clicking Next saves one `inquiry` lead with a temporary EKnn-INQ-nnn number, no zone, ₹0.
 * 2. Repeated Next clicks never duplicate the lead.
 * 3. A lead never touches an existing pending/paid registration.
 * 4. A lead never holds a seat (zone capacity is unaffected).
 * 5. Pay with the same phone supersedes the lead and issues the real tier number.
 * 6. Pay with a changed phone (same couple) promotes the same lead record to `pending`.
 * 7. Events without ticket categories reject lead capture.
 * Uses its own temporary event in the dedicated test database and removes only its own records.
 */

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { assertSafeTestEnvironment } from './helpers/testSafetyGuard.js';

process.env.WHATSAPP_MODE = 'mock';

import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { Counter } from '../src/models/Counter.js';
import { registrationService } from '../src/modules/registrations/registration.service.js';
import { LEAD_INQUIRY_ID_REGEX } from '../src/db/megaEventDb.js';

const MONGO_URI = env.MONGO_URI;

async function run() {
  assertSafeTestEnvironment({ uri: MONGO_URI });

  let passed = 0;
  let failed = 0;
  const assert = (condition, msg) => {
    if (condition) { console.log(`  ✅ PASS: ${msg}`); passed++; }
    else { console.error(`  ❌ FAIL: ${msg}`); failed++; }
  };

  const suffix = Date.now().toString(36);
  const zonedId = `prog-test-lead-${suffix}`;
  const flatId = `prog-test-lead-flat-${suffix}`;
  const testEventIds = [zonedId, flatId];

  await mongoose.connect(MONGO_URI);
  try {
    await Event.create({
      id: zonedId,
      slug: `test-lead-${suffix}`,
      name: 'Lead Capture Test Event',
      date: '2026-12-30',
      time: '8:30 PM',
      capacity: 100,
      price: 1500,
      sequenceNumber: 97,
      status: 'upcoming',
      isRegistrationOpen: true,
      isPaymentEnabled: true,
      hasZones: true,
      zones: [
        { id: 'zone-warm-hug', name: 'Warm Hug', price: 1500, capacity: 1 },
        { id: 'zone-pure-love', name: 'Pure Love', price: 3000, capacity: 50 }
      ]
    });
    await Event.create({
      id: flatId,
      slug: `test-lead-flat-${suffix}`,
      name: 'Lead Capture Flat Test Event',
      date: '2026-12-30',
      time: '8:30 PM',
      capacity: 100,
      price: 1500,
      sequenceNumber: 98,
      status: 'upcoming',
      isRegistrationOpen: true,
      isPaymentEnabled: true,
      hasZones: false
    });

    const couple = (n, phone) => ({
      husbandName: `Husband${n}`, wifeName: `Wife${n}`, surname: `Lead${suffix}`,
      phoneNumber: phone, programId: zonedId, whatsappOptIn: true
    });

    // 1. Lead creation
    console.log('\n[1] Next click creates one inquiry lead');
    const r1 = await registrationService.captureLead(couple('A', '9000000001'));
    const lead1 = await Registration.findOne({ programId: zonedId, phoneNumber: '9000000001' }).lean();
    assert(r1.created === true, 'captureLead reports created');
    assert(lead1 && lead1.status === 'inquiry', 'lead saved with status inquiry');
    assert(lead1 && /^EK97-INQ-\d{3}$/.test(lead1.inquiryId), `temporary number format (${lead1?.inquiryId})`);
    assert(lead1 && lead1.zoneId === null && lead1.payment?.amount === 0, 'no zone and ₹0 amount');
    assert(LEAD_INQUIRY_ID_REGEX.test(lead1?.inquiryId || ''), 'shared lead regex matches lead number');
    assert(!LEAD_INQUIRY_ID_REGEX.test('EK10-WH-195') && !LEAD_INQUIRY_ID_REGEX.test('EK10-PL-017'), 'shared lead regex ignores real tier numbers');

    // 2. Repeated Next clicks
    console.log('\n[2] Repeated Next clicks never duplicate');
    const r2 = await registrationService.captureLead(couple('A', '9000000001'));
    const countA = await Registration.countDocuments({ programId: zonedId, phoneNumber: '9000000001' });
    assert(r2.created === false && countA === 1, 'second Next click returns existing, still one record');

    // 4. Lead never holds a seat: Warm Hug capacity is 1; lead A exists, couple B can still pay for it
    console.log('\n[4] Leads never hold seats');
    const payB = await registrationService.createRegistration({ ...couple('B', '9000000002'), zoneId: 'zone-warm-hug' });
    assert(payB.inquiryId && /^EK97-INQ-\d{3}$/.test(payB.inquiryId), `unpaid couple keeps an inquiry number, no seat number yet (${payB.inquiryId})`);

    // 3. Lead never touches an existing pending registration
    console.log('\n[3] Lead leaves existing pending registration untouched');
    const r3 = await registrationService.captureLead(couple('B', '9000000002'));
    const regB = await Registration.findOne({ inquiryId: payB.inquiryId }).lean();
    assert(r3.created === false, 'no lead created for phone with pending registration');
    assert(regB && regB.status === 'pending' && regB.isDeleted !== true && regB.zoneId === 'zone-warm-hug', 'pending registration unchanged');

    // 5. Pay with the same phone supersedes the lead
    console.log('\n[5] Pay with same phone supersedes lead and keeps the lead\'s inquiry number');
    const payA = await registrationService.createRegistration({ ...couple('A', '9000000001'), zoneId: 'zone-pure-love' });
    const oldLead = await Registration.findById(lead1._id).lean();
    const activeA = await Registration.find({ programId: zonedId, phoneNumber: '9000000001', isDeleted: { $ne: true } }).lean();
    assert(payA.inquiryId === lead1.inquiryId, `couple keeps their Step-1 inquiry number (${payA.inquiryId})`);
    assert(oldLead.inquiryId !== lead1.inquiryId && oldLead.inquiryId.startsWith(`${lead1.inquiryId}-R`), 'superseded lead record released the number');
    assert(payA.amount === 3000, 'authoritative zone price used');
    assert(oldLead.isDeleted === true && oldLead.status === 'replaced', 'lead superseded');
    assert(activeA.length === 1 && activeA[0].status === 'pending', 'exactly one active pending record for the couple');

    // 6. Changed phone between Next and Pay (same couple) promotes the same lead
    console.log('\n[6] Changed phone between steps promotes same lead record');
    await registrationService.captureLead(couple('C', '9000000003'));
    const leadC = await Registration.findOne({ programId: zonedId, phoneNumber: '9000000003' }).lean();
    const payC = await registrationService.createRegistration({ ...couple('C', '9000000004'), zoneId: 'zone-pure-love' });
    const promotedC = await Registration.findById(leadC._id).lean();
    assert(String(payC.registration?._id) === String(leadC._id), 'same document reused');
    assert(promotedC.status === 'pending', 'promoted lead is pending (holds seat during checkout)');
    assert(promotedC.inquiryId === leadC.inquiryId, 'inquiry number unchanged on promotion (seat number is given after payment)');
    assert(promotedC.phoneNumber === '9000000004' && promotedC.payment?.amount === 3000, 'phone and amount updated');

    // 7. Events without categories reject lead capture
    console.log('\n[7] Non-tiered events reject lead capture');
    let flatErr = null;
    try { await registrationService.captureLead({ ...couple('D', '9000000005'), programId: flatId }); } catch (e) { flatErr = e; }
    assert(flatErr && flatErr.code === 'LEAD_NOT_SUPPORTED', 'LEAD_NOT_SUPPORTED returned');
    const flatCount = await Registration.countDocuments({ programId: flatId });
    assert(flatCount === 0, 'nothing saved for non-tiered event');
  } finally {
    await Registration.deleteMany({ programId: { $in: testEventIds } });
    await Event.deleteMany({ id: { $in: testEventIds } });
    await Counter.deleteMany({ _id: { $regex: suffix } }).catch(() => {});
    await Counter.deleteMany({ name: { $regex: suffix } }).catch(() => {});
    await mongoose.disconnect();
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(async (err) => {
  console.error('Test suite error:', err);
  try { await mongoose.disconnect(); } catch { }
  process.exit(1);
});
