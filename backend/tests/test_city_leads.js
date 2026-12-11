import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { connectDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { CityLead } from '../src/models/CityLead.js';
import { Event } from '../src/models/Event.js';
import { StaffUser } from '../src/models/StaffUser.js';
import { createSessionToken } from '../src/modules/auth/auth.service.js';

let server;
let baseUrl;

const TEST_PREFIX = `test-cl-${Date.now()}`;
const TEST_EVENT_ID = `${TEST_PREFIX}-surat-event`;
const VIDURA_PHONE = '9876500801';
const KARNA_PHONE = '9876500802';
const LEAD_PHONE_1 = '9876511101';
const LEAD_PHONE_2 = '9876511102';
const LEAD_PHONE_3 = '9876511103';

async function cleanupTestFixtures() {
  await Promise.all([
    CityLead.deleteMany({ phoneNumber: { $in: [LEAD_PHONE_1, LEAD_PHONE_2, LEAD_PHONE_3] } }),
    Event.deleteMany({ id: TEST_EVENT_ID }),
    StaffUser.deleteMany({ phone: { $in: [VIDURA_PHONE, KARNA_PHONE] } })
  ]);
}

test.before(async () => {
  await connectDatabase();
  if (mongoose.connection.name !== 'ekdujekeliye_test') {
    throw new Error(`Safety stop: expected ekdujekeliye_test, got ${mongoose.connection.name}`);
  }
  await cleanupTestFixtures();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise((res) => server.close(res));
  await cleanupTestFixtures();
  await mongoose.disconnect();
});

test('City & State Leads Public Capture, Normalization, Idempotency, Aggregation & RBAC', async (t) => {
  let viduraUser;
  let karnaUser;
  let superToken = '';
  let viduraToken = '';
  let karnaToken = '';
  let lead1Id = '';

  await t.test('1. Seed live event match + Vidura/Karna/Super tokens', async () => {
    await Event.create({
      id: TEST_EVENT_ID,
      sequenceNumber: 99,
      name: 'Ek Duje Ke Liye - Test Surat Live Show',
      slug: TEST_EVENT_ID,
      city: 'Surat',
      venue: 'Test Auditorium, Surat',
      date: '2027-01-15',
      time: '8:30 PM',
      capacity: 300,
      price: 1500,
      status: 'upcoming',
      visibleToPublic: true,
      visibleToAdmin: true
    });

    viduraUser = await StaffUser.create({
      name: 'Vidura City Leads Admin',
      phone: VIDURA_PHONE,
      role: 'EVENT_ADMIN',
      status: 'ACTIVE',
      eventAccessMode: 'ALL',
      assignedEvents: ['all'],
      features: { city_leads: true, export_data: true }
    });

    karnaUser = await StaffUser.create({
      name: 'Karna Default Staff',
      phone: KARNA_PHONE,
      role: 'STAFF',
      status: 'ACTIVE',
      eventAccessMode: 'ALL',
      assignedEvents: ['all'],
      features: { scanner: true, registrations: true }
    });

    superToken = createSessionToken({
      role: 'SUPER_ADMIN',
      phone: env.SUPER_ADMIN_PHONE,
      name: 'Krishna',
      assignedEvents: ['all'],
      eventAccessMode: 'ALL'
    }).token;

    viduraToken = createSessionToken({
      role: 'EVENT_ADMIN',
      userId: String(viduraUser._id),
      phone: VIDURA_PHONE,
      name: 'Vidura City Leads Admin',
      assignedEvents: ['all'],
      eventAccessMode: 'ALL'
    }).token;

    karnaToken = createSessionToken({
      role: 'STAFF',
      userId: String(karnaUser._id),
      phone: KARNA_PHONE,
      name: 'Karna Default Staff',
      assignedEvents: ['all'],
      eventAccessMode: 'ALL'
    }).token;
  });

  await t.test('2. GET /api/city-leads/options exposes states, cities, and live city events with zero PII', async () => {
    const res = await fetch(`${baseUrl}/api/city-leads/options`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.ok(Array.isArray(body.states) && body.states.includes('Gujarat'));
    assert.ok(Array.isArray(body.citiesByState.Gujarat) && body.citiesByState.Gujarat.includes('Rajkot'));
    assert.ok(Array.isArray(body.activeEventsByCity.surat));
    assert.ok(body.activeEventsByCity.surat.some((e) => e.id === TEST_EVENT_ID));
  });

  await t.test('3. POST /api/city-leads validates input, honeypot, and normalizes cities & phones', async () => {
    // Reject invalid phone
    const badPhoneRes = await fetch(`${baseUrl}/api/city-leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        husbandName: 'Ramesh',
        wifeName: 'Geeta',
        surname: 'Patel',
        phoneNumber: '12345',
        state: 'Gujarat',
        city: 'Rajkot',
        whatsappOptIn: true
      })
    });
    assert.equal(badPhoneRes.status, 400);

    // Reject honeypot fill
    const botRes = await fetch(`${baseUrl}/api/city-leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        husbandName: 'Bot',
        wifeName: 'Spam',
        surname: 'Test',
        phoneNumber: LEAD_PHONE_1,
        state: 'Gujarat',
        city: 'Rajkot',
        website: 'http://spam.example'
      })
    });
    assert.equal(botRes.status, 400);

    // Valid lead 1: lowercase city + +91 phone formatting + explicit opt-out
    const res1 = await fetch(`${baseUrl}/api/city-leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        husbandName: 'Ramesh',
        wifeName: 'Geeta',
        surname: 'Patel',
        phoneNumber: `+91 ${LEAD_PHONE_1}`,
        state: 'gujarat',
        city: '  rajkot ',
        whatsappOptIn: false
      })
    });
    assert.equal(res1.status, 201);
    const body1 = await res1.json();
    assert.equal(body1.success, true);
    assert.equal(body1.lead.state, 'Gujarat');
    assert.equal(body1.lead.city, 'Rajkot');
    assert.equal(body1.lead.whatsappOptIn, false);
    assert.equal(body1.lead.submissionCount, 1);
    assert.equal(body1.lead.isRepeat, false);
    lead1Id = body1.lead.id;

    // Valid lead 2: custom "Other" city in Gujarat
    const res2 = await fetch(`${baseUrl}/api/city-leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        husbandName: 'Mahesh',
        wifeName: 'Kiran',
        surname: 'Shah',
        phoneNumber: LEAD_PHONE_2,
        state: 'Gujarat',
        city: '__other__',
        customCity: '  kadi ',
        whatsappOptIn: true
      })
    });
    assert.equal(res2.status, 201);
    const body2 = await res2.json();
    assert.equal(body2.lead.city, 'Kadi');
    assert.equal(body2.lead.whatsappOptIn, true);

    // Valid lead 3: Maharashtra city
    const res3 = await fetch(`${baseUrl}/api/city-leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        husbandName: '=Evil',
        wifeName: 'Meera',
        surname: 'Joshi',
        phoneNumber: LEAD_PHONE_3,
        state: 'Maharashtra',
        city: 'pune',
        whatsappOptIn: true
      })
    });
    assert.equal(res3.status, 201);
    const body3 = await res3.json();
    assert.equal(body3.lead.state, 'Maharashtra');
    assert.equal(body3.lead.city, 'Pune');
  });

  await t.test('4. Repeat submission for same (phone, state, city) is idempotent and increments submissionCount', async () => {
    const resRepeat = await fetch(`${baseUrl}/api/city-leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        husbandName: 'Rameshbhai',
        wifeName: 'Geetaben',
        surname: 'Patel',
        phoneNumber: LEAD_PHONE_1,
        state: 'Gujarat',
        city: 'Rajkot',
        whatsappOptIn: true
      })
    });
    assert.equal(resRepeat.status, 201);
    const body = await resRepeat.json();
    assert.equal(body.lead.id, lead1Id);
    assert.equal(body.lead.submissionCount, 2);
    assert.equal(body.lead.isRepeat, true);
    assert.equal(body.lead.whatsappOptIn, true);
  });

  await t.test('5. RBAC, state/city counts aggregation, update, CSV export safety & super-admin delete', async () => {
    // Unauthenticated denied
    const unauthRes = await fetch(`${baseUrl}/api/admin/city-leads`);
    assert.equal(unauthRes.status, 401);

    // Karna staff (without city_leads) denied
    const karnaRes = await fetch(`${baseUrl}/api/admin/city-leads`, {
      headers: { Authorization: `Bearer ${karnaToken}` }
    });
    assert.equal(karnaRes.status, 403);

    // Vidura Admin gets overview filtered to Gujarat
    const adminRes = await fetch(`${baseUrl}/api/admin/city-leads?state=Gujarat`, {
      headers: { Authorization: `Bearer ${viduraToken}` }
    });
    assert.equal(adminRes.status, 200);
    const adminBody = await adminRes.json();
    assert.equal(adminBody.summary.filteredTotal >= 2, true);
    const gujaratSummary = adminBody.summary.byState.find((s) => s.stateNormalized === 'gujarat');
    const maharashtraSummary = adminBody.summary.byState.find((s) => s.stateNormalized === 'maharashtra');
    assert.ok(gujaratSummary && gujaratSummary.totalLeads >= 2);
    assert.ok(maharashtraSummary && maharashtraSummary.totalLeads >= 1);
    assert.ok(adminBody.summary.byCity.some((c) => c.city === 'Rajkot'));
    assert.ok(adminBody.summary.byCity.some((c) => c.city === 'Kadi'));
    assert.equal(adminBody.leads.every((l) => l.state === 'Gujarat'), true);

    // Vidura Admin updates lead status & notes
    const patchRes = await fetch(`${baseUrl}/api/admin/city-leads/${lead1Id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viduraToken}`
      },
      body: JSON.stringify({
        status: 'contacted',
        adminNotes: 'Called for Rajkot upcoming batch'
      })
    });
    assert.equal(patchRes.status, 200);
    const patchBody = await patchRes.json();
    assert.equal(patchBody.lead.status, 'contacted');
    assert.equal(patchBody.lead.adminNotes, 'Called for Rajkot upcoming batch');

    // CSV export escapes formula prefixes cleanly (e.g. =Evil -> '=Evil)
    const csvRes = await fetch(`${baseUrl}/api/admin/city-leads/export?state=Maharashtra`, {
      headers: { Authorization: `Bearer ${viduraToken}` }
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes("'=Evil"));
    assert.ok(csvText.includes('Pune'));
    assert.equal(csvText.includes('Rajkot'), false);

    // Normal Admin cannot delete lead
    const forbiddenDel = await fetch(`${baseUrl}/api/super-admin/city-leads/${lead1Id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${viduraToken}` }
    });
    assert.equal(forbiddenDel.status, 403);

    // Super Admin can delete lead
    const superDel = await fetch(`${baseUrl}/api/super-admin/city-leads/${lead1Id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${superToken}` }
    });
    assert.equal(superDel.status, 200);
  });
});
