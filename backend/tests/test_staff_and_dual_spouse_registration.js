import assert from 'assert';
import http from 'http';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { assertSafeTestEnvironment, createTestRunContext } from './helpers/testSafetyGuard.js';

let server;
let baseUrl;
let testContext;

function request(method, path, { headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const req = http.request(url, { method, headers }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch (_) {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: json || data
        });
      });
    });
    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('=== RUNNING STAFF PORTAL & DUAL-SPOUSE REGISTRATION TESTS ===\n');

  assertSafeTestEnvironment({ requireSafeFlag: false });
  testContext = createTestRunContext('staff-dual-spouse-test');
  await mongoose.connect(env.MONGO_URI);

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  const testEventId = `staff-event-${Date.now()}`;
  const testStaffPass = env.STAFF_PASSWORD;
  let testStaffToken = null;

  try {
    // 1. Seed test event with zones and staff visibility
    await Event.create({
      id: testEventId,
      name: 'Staff Verification Test Seminar',
      slug: testEventId,
      date: '2026-11-15',
      time: '8:30 PM',
      city: 'Surat',
      venue: 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat',
      capacity: 100,
      price: 999,
      status: 'upcoming',
      visibleToPublic: true,
      visibleToStaff: true,
      hasZones: true,
      zones: [
        { id: 'zone-test-vip', name: 'Forever Love', price: 4999, capacity: 50, bookedCouples: 0 },
        { id: 'zone-test-std', name: 'Heartbeat', price: 999, capacity: 50, bookedCouples: 0 }
      ],
      testRunId: testContext.testRunId
    });

    // TEST 1: Staff Login
    {
      const invalidRes = await request('POST', '/api/staff/login', {
        headers: { 'Content-Type': 'application/json' },
        body: { password: 'wrong_password_123' }
      });
      assert.strictEqual(invalidRes.status, 401, 'Invalid staff passcode must be rejected');
      console.log('  ✓ Staff login rejects invalid passcode (401)');

      const validRes = await request('POST', '/api/staff/login', {
        headers: { 'Content-Type': 'application/json' },
        body: { password: testStaffPass }
      });
      assert.strictEqual(validRes.status, 200, 'Valid staff passcode must succeed');
      assert.strictEqual(validRes.body.success, true);
      assert.strictEqual(validRes.body.role, 'STAFF');
      assert(validRes.body.token && validRes.body.token !== testStaffPass, 'Login must return an opaque session token, never the staff password');
      testStaffToken = validRes.body.token;
      console.log('  ✓ Staff login succeeds with STAFF_PASSWORD (200, role: STAFF)');
    }

    // TEST 2: Protected Staff Events Endpoint
    {
      const unauthRes = await request('GET', '/api/staff/events');
      assert.strictEqual(unauthRes.status, 401, 'Anonymous request to /api/staff/events must be rejected');
      console.log('  ✓ Anonymous request to /api/staff/events is rejected (401)');

      const authRes = await request('GET', '/api/staff/events', {
        headers: { Authorization: `Bearer ${testStaffToken}` }
      });
      assert.strictEqual(authRes.status, 200);
      assert.strictEqual(authRes.body.success, true);
      const found = authRes.body.events.find((e) => e.id === testEventId);
      assert(found, 'Created test event marked visibleToStaff must appear in staff events list');
      console.log('  ✓ Authenticated staff can list upcoming events (200)');
    }

    // TEST 3: Dual Spouse Registration Intake
    let createdInquiryId = null;
    const testHusbandMobile = '98' + String(Date.now()).slice(-8);
    const testWifeMobile = '97' + String(Date.now()).slice(-8);
    {
      const regRes = await request('POST', '/api/submissions/submit', {
        headers: { 'Content-Type': 'application/json' },
        body: {
          husbandName: 'Ketan',
          wifeName: 'Daksha',
          surname: 'Patel',
          husbandMobile: testHusbandMobile,
          husbandEmail: 'ketan@example.com',
          wifeMobile: testWifeMobile,
          wifeEmail: 'daksha@example.com',
          anniversaryDate: '2015-12-10',
          primaryContact: 'husband',
          programId: testEventId,
          zoneId: 'zone-test-vip',
          whatsappOptIn: true,
          testRunId: testContext.testRunId
        }
      });

      assert.strictEqual(regRes.status, 200, `Registration submit must succeed, got: ${JSON.stringify(regRes.body)}`);
      assert.strictEqual(regRes.body.success, true);
      assert.strictEqual(regRes.body.amount, 4999, 'Must charge authoritative zone price');
      createdInquiryId = regRes.body.inquiryId;

      // Verify stored document in MongoDB
      const stored = await Registration.findOne({ inquiryId: createdInquiryId }).lean();
      assert(stored, 'Registration document must exist in DB');
      assert.strictEqual(stored.husbandName, 'Ketan');
      assert.strictEqual(stored.wifeName, 'Daksha');
      assert.strictEqual(stored.surname, 'Patel');
      assert.strictEqual(stored.husband?.mobile || stored.husband?.phone, testHusbandMobile);
      assert.strictEqual(stored.wife?.mobile || stored.wife?.phone, testWifeMobile);
      assert.strictEqual(stored.husband?.email, 'ketan@example.com');
      assert.strictEqual(stored.wife?.email, 'daksha@example.com');
      assert.strictEqual(stored.anniversaryDate, '2015-12-10');
      assert.strictEqual(stored.primaryContact, 'husband');
      assert.strictEqual(stored.zoneId, 'zone-test-vip');
      console.log('  ✓ Dual-spouse registration persists husband, wife, anniversary, and zone details correctly');
    }

    // TEST 4: Staff Attendee Search and Check-In
    {
      // Mark registration as approved so it appears as confirmed attendee
      await Registration.updateOne({ inquiryId: createdInquiryId }, { status: 'approved' });

      const searchRes = await request('GET', `/api/staff/events/${testEventId}/attendees?search=Daksha`, {
        headers: { Authorization: `Bearer ${testStaffToken}` }
      });
      assert.strictEqual(searchRes.status, 200);
      assert(searchRes.body.attendees.length > 0, 'Must find attendee by wife name search');
      assert.strictEqual(searchRes.body.attendees[0].inquiryId, createdInquiryId);
      console.log('  ✓ Staff attendee search matches wife name (200)');

      // Perform check-in
      const checkinRes = await request('POST', `/api/staff/events/${testEventId}/checkin`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${testStaffToken}`
        },
        body: {
          inquiryId: createdInquiryId,
          attendance: 'present'
        }
      });
      assert.strictEqual(checkinRes.status, 200);
      assert.strictEqual(checkinRes.body.success, true);
      assert.strictEqual(checkinRes.body.attendance, 'present');

      // Verify updated in DB
      const checkedInDoc = await Registration.findOne({ inquiryId: createdInquiryId }).lean();
      assert.strictEqual(checkedInDoc.attendance, 'present');
      assert(checkedInDoc.attendanceMarkedAt, 'attendanceMarkedAt must be set');
      console.log('  ✓ Staff check-in successfully marks attendee present with timestamp');

      // Undo check-in
      const undoRes = await request('POST', `/api/staff/events/${testEventId}/checkin`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${testStaffToken}`
        },
        body: {
          inquiryId: createdInquiryId,
          attendance: 'unmarked'
        }
      });
      assert.strictEqual(undoRes.status, 200);
      assert.strictEqual(undoRes.body.attendance, 'unmarked');
      console.log('  ✓ Staff can undo check-in (unmarked)');
    }

    // TEST 5: Visibility Controls Toggle
    {
      const visibilityRes = await request('PATCH', `/api/events/${testEventId}/visibility`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.SUPER_ADMIN_PASSWORD}`
        },
        body: {
          visibleToStaff: false,
          visibleToPublic: false
        }
      });
      assert.strictEqual(visibilityRes.status, 200);
      assert.strictEqual(visibilityRes.body.event.visibleToStaff, false);
      assert.strictEqual(visibilityRes.body.event.visibleToPublic, false);

      const staffListRes = await request('GET', '/api/staff/events', {
        headers: { Authorization: `Bearer ${testStaffToken}` }
      });
      const stillInStaff = staffListRes.body.events.find((e) => e.id === testEventId && e.visibleToStaff === true);
      assert(!stillInStaff, 'Event with visibleToStaff: false must not be listed as staff enabled');
      console.log('  ✓ Super admin can toggle event visibility for staff and public');
    }

    console.log('\nResults: All 5 Staff & Dual-Spouse test suites passed successfully!\n');
  } finally {
    // Cleanup test run data
    if (testContext) {
      await Event.deleteMany({ testRunId: testContext.testRunId });
      await Registration.deleteMany({ testRunId: testContext.testRunId });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('\n❌ Test execution failed:\n', err);
  process.exit(1);
});
