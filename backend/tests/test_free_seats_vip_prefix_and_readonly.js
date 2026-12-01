import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { connectDatabase } from '../src/config/database.js';
import { Event } from '../src/models/Event.js';
import { FreeSeatLink } from '../src/models/FreeSeatLink.js';
import { VipLink } from '../src/models/VipLink.js';
import { Registration } from '../src/models/Registration.js';
import { Pass } from '../src/models/Pass.js';
import { StaffUser } from '../src/models/StaffUser.js';
import { Counter } from '../src/models/Counter.js';
import { createSessionToken } from '../src/modules/auth/auth.service.js';
import { resolveEventInquiryPrefix, isMegaEventRecord } from '../src/db/megaEventDb.js';

let server;
let baseUrl;

const TEST_PREFIX = `test-fs-${Date.now()}`;
const EK09_ID = `${TEST_PREFIX}-ek09`;
const EK10_ID = `${TEST_PREFIX}-ek10`;
const EK09_CODE = `${TEST_PREFIX}-wh`;
const EK10_CODE = `${TEST_PREFIX}-pl`;
const EK09_VIP_CODE = `${TEST_PREFIX}-vip-ek09`;
const EK10_VIP_CODE = `${TEST_PREFIX}-vip-ek10`;

const VIDURA_PHONE = '9876500101';
const KARNA_PHONE = '9876500102';
const ATTENDEE_PHONE_1 = '9876500201';
const ATTENDEE_PHONE_2 = '9876500202';
const ATTENDEE_PHONE_3 = '9876500203';

async function cleanupTestFixtures() {
  await Promise.all([
    Event.deleteMany({ id: { $in: [EK09_ID, EK10_ID] } }),
    FreeSeatLink.deleteMany({ code: { $in: [EK09_CODE, EK10_CODE] } }),
    VipLink.deleteMany({ code: { $in: [EK09_VIP_CODE, EK10_VIP_CODE] } }),
    Registration.deleteMany({ programId: { $in: [EK09_ID, EK10_ID] } }),
    Pass.deleteMany({ eventId: { $in: [EK09_ID, EK10_ID] } }),
    StaffUser.deleteMany({ phone: { $in: [VIDURA_PHONE, KARNA_PHONE] } }),
    Counter.deleteMany({ id: { $regex: new RegExp(TEST_PREFIX) } })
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

test('Free Seats Read-Only, Dynamic Event Scoping, and EK09/EK10 Inquiry ID Prefixes', async (t) => {
  let ek09LinkId = '';
  let ek10LinkId = '';
  let viduraUser;
  let karnaUser;
  let superToken = '';
  let viduraToken = '';
  let karnaToken = '';

  await t.test('1. resolveEventInquiryPrefix separates Mega (EKDL) from EK09 and EK10', () => {
    assert.equal(isMegaEventRecord({ isMegaEvent: true, sequenceNumber: 9 }), true);
    assert.equal(resolveEventInquiryPrefix({ isMegaEvent: true, sequenceNumber: 9 }), 'EKDL');
    assert.equal(resolveEventInquiryPrefix({ id: 'prog-25oct-mega-seminar-2026', sequenceNumber: 8 }), 'EKDL');
    assert.equal(resolveEventInquiryPrefix({ id: EK09_ID, isMegaEvent: false, sequenceNumber: 9 }), 'EK09');
    assert.equal(resolveEventInquiryPrefix({ id: EK10_ID, isMegaEvent: false, sequenceNumber: 10 }), 'EK10');
  });

  await t.test('2. Seed EK09, EK10 zoned events and Vidura/Karna accounts with free_seats Read-Only ON', async () => {
    await Event.create([
      {
        id: EK09_ID,
        sequenceNumber: 9,
        name: 'Ek Duje Ke Liye - Sardar Patel Smruti Bhavan',
        slug: EK09_ID,
        city: 'Surat',
        venue: 'Sardar Patel Smruti Bhavan, Mini Bazar',
        date: '2026-12-06',
        time: '8:30 PM',
        capacity: 400,
        price: 1500,
        isMegaEvent: false,
        hasZones: true,
        visibleToAdmin: true,
        visibleToStaff: true,
        zones: [
          { id: 'zone-warm-hug', name: 'Warm Hug', price: 1499, capacity: 100, gate: 'Gate A' },
          { id: 'zone-pure-love', name: 'Pure Love', price: 2999, capacity: 50, gate: 'Gate B' }
        ]
      },
      {
        id: EK10_ID,
        sequenceNumber: 10,
        name: 'Ek Duje Ke Liye - Next Chapter EK10',
        slug: EK10_ID,
        city: 'Ahmedabad',
        venue: 'Tagore Hall, Paldi',
        date: '2026-12-20',
        time: '8:30 PM',
        capacity: 300,
        price: 2000,
        isMegaEvent: false,
        hasZones: true,
        visibleToAdmin: true,
        visibleToStaff: true,
        zones: [
          { id: 'zone-pure-love', name: 'Pure Love', price: 2999, capacity: 50, gate: 'Gate 1' }
        ]
      }
    ]);

    viduraUser = await StaffUser.create({
      name: 'Vidura Test Admin',
      phone: VIDURA_PHONE,
      role: 'EVENT_ADMIN',
      status: 'ACTIVE',
      eventAccessMode: 'SELECTED',
      assignedEvents: [EK09_ID],
      features: { free_seats: true, vip_passes: true, dashboard: true }
    });

    karnaUser = await StaffUser.create({
      name: 'Karna Test Staff',
      phone: KARNA_PHONE,
      role: 'STAFF',
      status: 'ACTIVE',
      eventAccessMode: 'SELECTED',
      assignedEvents: [EK09_ID],
      features: { free_seats: true, vip_passes: true, scanner: true }
    });

    superToken = createSessionToken({
      role: 'SUPER_ADMIN',
      phone: '8320594829',
      name: 'Krishna',
      assignedEvents: ['all'],
      eventAccessMode: 'ALL'
    }).token;

    viduraToken = createSessionToken({
      role: 'EVENT_ADMIN',
      userId: String(viduraUser._id),
      phone: VIDURA_PHONE,
      name: 'Vidura Test Admin',
      assignedEvents: [EK09_ID],
      eventAccessMode: 'SELECTED'
    }).token;

    karnaToken = createSessionToken({
      role: 'STAFF',
      userId: String(karnaUser._id),
      phone: KARNA_PHONE,
      name: 'Karna Test Staff',
      assignedEvents: [EK09_ID],
      eventAccessMode: 'SELECTED'
    }).token;
  });

  await t.test('3. Super Admin creates Free Seat links for EK09 and EK10', async () => {
    const res1 = await fetch(`${baseUrl}/api/admin/free-seats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
      body: JSON.stringify({
        name: 'EK09 Warm Hug Guest',
        code: EK09_CODE,
        programId: EK09_ID,
        linkType: 'GUEST_CUSTOM_TIER',
        targetZoneId: 'zone-warm-hug',
        maxSeats: 10
      })
    });
    const d1 = await res1.json();
    assert.equal(res1.status, 201, `Expected 201 for EK09 free link: ${JSON.stringify(d1)}`);
    ek09LinkId = d1.link._id;
    assert.equal(d1.link.targetZoneName, 'Warm Hug');

    const res2 = await fetch(`${baseUrl}/api/admin/free-seats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
      body: JSON.stringify({
        name: 'EK10 Pure Love Guest',
        code: EK10_CODE,
        programId: EK10_ID,
        linkType: 'GUEST_2999',
        maxSeats: 10
      })
    });
    const d2 = await res2.json();
    assert.equal(res2.status, 201, `Expected 201 for EK10 free link: ${JSON.stringify(d2)}`);
    ek10LinkId = d2.link._id;
  });

  await t.test('4. Public resolve & submit generate EK09-WH-xxx and EK10-PL-xxx (never EKDL-)', async () => {
    const resolveRes = await fetch(`${baseUrl}/api/free-seats/resolve?code=${EK09_CODE}`);
    const resolveData = await resolveRes.json();
    assert.equal(resolveRes.status, 200);
    assert.equal(resolveData.programId, EK09_ID);
    assert.equal(resolveData.venue, 'Sardar Patel Smruti Bhavan, Mini Bazar');
    assert.equal(resolveData.programDate, '2026-12-06');

    const submitEk09 = await fetch(`${baseUrl}/api/free-seats/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: EK09_CODE,
        husbandName: 'Jaynesh',
        wifeName: 'Shingala',
        surname: 'Patel',
        phoneNumber: ATTENDEE_PHONE_1
      })
    });
    const ek09Out = await submitEk09.json();
    assert.equal(submitEk09.status, 200, `EK09 submit failed: ${JSON.stringify(ek09Out)}`);
    assert.match(ek09Out.inquiryId, /^EK09-WH-\d{3}$/);

    const submitEk10 = await fetch(`${baseUrl}/api/free-seats/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: EK10_CODE,
        husbandName: 'Aarav',
        wifeName: 'Meera',
        surname: 'Shah',
        phoneNumber: ATTENDEE_PHONE_2
      })
    });
    const ek10Out = await submitEk10.json();
    assert.equal(submitEk10.status, 200, `EK10 submit failed: ${JSON.stringify(ek10Out)}`);
    assert.match(ek10Out.inquiryId, /^EK10-PL-\d{3}$/);
  });

  await t.test('5. VIP Link & Submission on EK09 generate EK09-IP-xx', async () => {
    const vipCreate = await fetch(`${baseUrl}/api/admin/vip-links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken}` },
      body: JSON.stringify({
        name: 'EK09 VIP Sponsor',
        code: EK09_VIP_CODE,
        programId: EK09_ID,
        maxSeats: 5
      })
    });
    assert.equal(vipCreate.status, 201);

    const vipSubmit = await fetch(`${baseUrl}/api/vip/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        linkCode: EK09_VIP_CODE,
        husbandName: 'Raj',
        wifeName: 'Simran',
        surname: 'Desai',
        phoneNumber: ATTENDEE_PHONE_3
      })
    });
    const vipOut = await vipSubmit.json();
    assert.equal(vipSubmit.status, 200, `EK09 VIP submit failed: ${JSON.stringify(vipOut)}`);
    assert.match(vipOut.inquiryId, /^EK09-IP-\d{2}$/);
  });

  await t.test('6. Vidura & Karna get full CRUD in assigned events when free_seats is ON, and 403 when OFF or unassigned', async () => {
    for (const [label, token, userDoc] of [['Vidura', viduraToken, viduraUser], ['Karna', karnaToken, karnaUser]]) {
      const listRes = await fetch(`${baseUrl}/api/admin/free-seats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const listData = await listRes.json();
      assert.equal(listRes.status, 200, `${label} should read assigned free seats`);
      const codes = (listData.links || []).map((l) => l.code);
      assert.ok(codes.includes(EK09_CODE), `${label} should see assigned EK09 link`);
      assert.ok(!codes.includes(EK10_CODE), `${label} must NOT see unassigned EK10 link`);

      const ek09Regs = await fetch(`${baseUrl}/api/admin/free-seats/${ek09LinkId}/registrations`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(ek09Regs.status, 200, `${label} should read EK09 link registrations`);

      const ek10Regs = await fetch(`${baseUrl}/api/admin/free-seats/${ek10LinkId}/registrations`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(ek10Regs.status, 403, `${label} must get 403 on unassigned EK10 link registrations`);

      // Full CRUD inside assigned EK09 when free_seats is ON
      const customCode = `${TEST_PREFIX}-${label.toLowerCase()}-fs`;
      const createRes = await fetch(`${baseUrl}/api/admin/free-seats`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: `${label} Assigned EK09 Link`,
          code: customCode,
          programId: EK09_ID,
          linkType: 'GUEST_2999',
          maxSeats: 15
        })
      });
      const createData = await createRes.json();
      assert.equal(createRes.status, 201, `${label} should create free link in assigned EK09: ${JSON.stringify(createData)}`);
      const createdId = createData.link._id;

      const editRes = await fetch(`${baseUrl}/api/admin/free-seats/${createdId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: `${label} Updated EK09 Link`, status: 'CLOSED', maxSeats: 20 })
      });
      assert.equal(editRes.status, 200, `${label} should edit/toggle free link in assigned EK09`);

      const delRes = await fetch(`${baseUrl}/api/admin/free-seats/${createdId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(delRes.status, 200, `${label} should delete free link in assigned EK09`);

      // Must still get 403 on unassigned EK10 or disabled vvip_guests feature
      const unassignedPost = await fetch(`${baseUrl}/api/admin/free-seats`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: 'Unassigned EK10', code: `${TEST_PREFIX}-bad-${label.toLowerCase()}`, programId: EK10_ID })
      });
      assert.equal(unassignedPost.status, 403, `${label} must get 403 creating free link for unassigned EK10`);

      const unassignedPut = await fetch(`${baseUrl}/api/admin/free-seats/${ek10LinkId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: 'Unassigned Edit' })
      });
      assert.equal(unassignedPut.status, 403, `${label} must get 403 editing unassigned EK10 link`);

      const unassignedDel = await fetch(`${baseUrl}/api/admin/free-seats/${ek10LinkId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(unassignedDel.status, 403, `${label} must get 403 deleting unassigned EK10 link`);

      const disabledVvipPost = await fetch(`${baseUrl}/api/admin/free-seats`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: 'Disabled VVIP', programId: EK09_ID, linkType: 'VVIP_GUEST' })
      });
      assert.equal(disabledVvipPost.status, 403, `${label} must get 403 creating VVIP_GUEST while vvip_guests is OFF`);

      // Turn free_seats OFF -> entire feature blocked (403 FEATURE_DISABLED)
      await StaffUser.updateOne({ _id: userDoc._id }, { $set: { 'features.free_seats': false } });
      const offGet = await fetch(`${baseUrl}/api/admin/free-seats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(offGet.status, 403, `${label} must get 403 when free_seats is turned OFF`);

      const offPost = await fetch(`${baseUrl}/api/admin/free-seats`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: 'When OFF', programId: EK09_ID })
      });
      assert.equal(offPost.status, 403, `${label} must get 403 on POST when free_seats is OFF`);
    }

    // VIP Links scoping: Karna blocked from creating; Vidura blocked from unassigned EK10
    const karnaVipCreate = await fetch(`${baseUrl}/api/admin/vip-links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${karnaToken}` },
      body: JSON.stringify({ name: 'Karna VIP', code: EK10_VIP_CODE, programId: EK09_ID })
    });
    assert.equal(karnaVipCreate.status, 403);

    const viduraUnassignedVipCreate = await fetch(`${baseUrl}/api/admin/vip-links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${viduraToken}` },
      body: JSON.stringify({ name: 'Vidura Unassigned VIP', code: EK10_VIP_CODE, programId: EK10_ID })
    });
    assert.equal(viduraUnassignedVipCreate.status, 403);
  });
});
