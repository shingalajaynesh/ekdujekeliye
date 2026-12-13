import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { connectDatabase } from '../src/config/database.js';
import { Event } from '../src/models/Event.js';
import { FreeSeatLink } from '../src/models/FreeSeatLink.js';
import { Registration } from '../src/models/Registration.js';
import { Pass } from '../src/models/Pass.js';
import { StaffUser } from '../src/models/StaffUser.js';
import { Counter } from '../src/models/Counter.js';
import { createSessionToken } from '../src/modules/auth/auth.service.js';
import { eventService } from '../src/modules/events/event.service.js';

let server;
let baseUrl;

const TEST_PREFIX = `test-sync-${Date.now()}`;
const EVENT_ID = `${TEST_PREFIX}-dec13`;
const LINK_CODE = `${TEST_PREFIX}-gov`;
const ADMIN_PHONE = '9876511100';

async function cleanup() {
  await Promise.all([
    Event.deleteMany({ id: EVENT_ID }),
    FreeSeatLink.deleteMany({ code: LINK_CODE }),
    Registration.deleteMany({ programId: EVENT_ID }),
    Pass.deleteMany({ eventId: EVENT_ID }),
    StaffUser.deleteMany({ phone: ADMIN_PHONE }),
    Counter.deleteMany({ _id: { $regex: new RegExp(TEST_PREFIX) } })
  ]);
}

test.before(async () => {
  await connectDatabase();
  if (mongoose.connection.name !== 'ekdujekeliye_test') {
    throw new Error(`Safety stop: expected ekdujekeliye_test, got ${mongoose.connection.name}`);
  }
  await cleanup();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((res) => setTimeout(res, 1500));
  if (server) await new Promise((res) => server.close(res));
  await cleanup();
  await mongoose.disconnect();
});

test('Rejected-with-captured registrations do not count as confirmed or block FreeSeatLink zone seats', async () => {
  const superAdmin = await StaffUser.create({
    name: 'Test Super Admin',
    phone: ADMIN_PHONE,
    role: 'SUPER_ADMIN',
    status: 'ACTIVE',
    eventAccessMode: 'ALL',
    assignedEvents: ['all'],
    features: { free_seats: true }
  });
  const superToken = createSessionToken({
    role: 'SUPER_ADMIN',
    userId: String(superAdmin._id),
    phone: ADMIN_PHONE,
    name: 'Test Super Admin',
    assignedEvents: ['all'],
    eventAccessMode: 'ALL'
  }).token;

  const event = await Event.create({
    id: EVENT_ID,
    sequenceNumber: 10,
    name: 'Test Dec 13 Zone Sync',
    slug: EVENT_ID,
    city: 'Surat',
    venue: 'Test Auditorium',
    date: '2026-12-28',
    time: '8:30 PM',
    capacity: 4,
    bookingsCount: 4,
    status: 'housefull',
    isHousefull: true,
    hasZones: true,
    isActive: true,
    visibleToPublic: true,
    visibleToAdmin: true,
    zones: [
      {
        id: 'zone-warm-hug',
        name: 'Warm Hug',
        price: 1500,
        capacity: 2,
        bookedCouples: 3, // Stale high DB counter
        isHousefull: true,
        status: 'housefull'
      },
      {
        id: 'zone-pure-love',
        name: 'Pure Love',
        price: 3000,
        capacity: 2,
        bookedCouples: 2, // Stale high DB counter (actually only 1 approved + 1 rejected)
        bookedInquiryIds: ['EK10-PL-901', 'EK10-PL-902'],
        isHousefull: false,
        status: ''
      }
    ]
  });

  const link = await FreeSeatLink.create({
    name: 'Test Govt Seats',
    code: LINK_CODE,
    linkType: 'GUEST_CUSTOM_TIER',
    category: 'GUEST',
    programId: EVENT_ID,
    programName: event.name,
    programDate: event.date,
    targetZoneId: 'zone-pure-love',
    targetZoneName: 'Pure Love',
    targetPrice: 3000,
    allowAnyTier: false,
    maxSeats: 2,
    usedSeats: 1,
    status: 'ACTIVE'
  });

  await Registration.create([
    {
      inquiryId: `${TEST_PREFIX}-WH-001`,
      husbandName: 'A1',
      wifeName: 'B1',
      phoneNumber: '9000000001',
      programId: EVENT_ID,
      programDate: event.date,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      status: 'approved',
      payment: { provider: 'razorpay', status: 'captured', amount: 1500 }
    },
    {
      inquiryId: `${TEST_PREFIX}-WH-002`,
      husbandName: 'A2',
      wifeName: 'B2',
      phoneNumber: '9000000002',
      programId: EVENT_ID,
      programDate: event.date,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      status: 'approved',
      payment: { provider: 'razorpay', status: 'captured', amount: 1500 }
    },
    {
      inquiryId: 'EK10-PL-901',
      husbandName: 'A3',
      wifeName: 'B3',
      phoneNumber: '9000000003',
      programId: EVENT_ID,
      programDate: event.date,
      zoneId: 'zone-pure-love',
      zoneName: 'Pure Love',
      freeSeatLinkId: link._id,
      freeSeatLinkCode: link.code,
      status: 'approved',
      payment: { provider: 'free_complimentary', status: 'captured', amount: 0 }
    },
    {
      // Rejected AFTER captured payment — must NOT consume confirmed seat or zone quota
      inquiryId: 'EK10-PL-902',
      husbandName: 'A4',
      wifeName: 'B4',
      phoneNumber: '9000000004',
      programId: EVENT_ID,
      programDate: event.date,
      zoneId: 'zone-pure-love',
      zoneName: 'Pure Love',
      status: 'rejected',
      payment: { provider: 'razorpay', status: 'captured', amount: 3000 }
    }
  ]);

  eventService.invalidateCache();

  // 1. Admin events list must report 3 approved / 4 capacity (1 Left), NOT 4/4 HOUSEFULL
  const adminEvRes = await fetch(`${baseUrl}/api/admin/events`, {
    headers: { Authorization: `Bearer ${superToken}` }
  });
  assert.equal(adminEvRes.status, 200);
  const adminEvents = await adminEvRes.json();
  const targetAdminEv = adminEvents.find((e) => e.id === EVENT_ID);
  assert.ok(targetAdminEv, 'Seeded event must appear in admin events');
  assert.equal(targetAdminEv.approvedCount, 3);
  assert.equal(targetAdminEv.bookingsCount, 3);
  assert.equal(targetAdminEv.rejectedCount, 1);
  assert.equal(targetAdminEv.availableSlots, 1);
  assert.equal(targetAdminEv.isHousefull, false);
  assert.notEqual(targetAdminEv.status, 'housefull');

  // 2. Public event hydration must report Pure Love = 1/2 booked (1 remaining, not housefull)
  const pubEvRes = await fetch(`${baseUrl}/api/events/slug/${EVENT_ID}`);
  assert.equal(pubEvRes.status, 200);
  const pubEv = await pubEvRes.json();
  const pureLovePub = pubEv.zones.find((z) => z.id === 'zone-pure-love');
  assert.equal(pureLovePub.bookedCouples, 1);
  assert.equal(pureLovePub.remainingSeats, 1);
  assert.equal(pureLovePub.isHousefull, false);

  // 3. FreeSeat resolve must allow enrolling the 2nd seat even though DB z.bookedCouples was stale 2
  const resolveRes = await fetch(`${baseUrl}/api/free-seats/resolve?code=${LINK_CODE}`);
  assert.equal(resolveRes.status, 200);
  const resolveJson = await resolveRes.json();
  assert.equal(resolveJson.isOpen, true);
  assert.equal(resolveJson.status, 'ACTIVE');
  assert.equal(resolveJson.usedSeats, 1);
  assert.equal(resolveJson.remainingSeats, 1);

  // 4. Submit 2nd couple on FreeSeat link -> succeeds
  const submitRes = await fetch(`${baseUrl}/api/free-seats/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: LINK_CODE,
      husbandName: 'Gov',
      wifeName: 'Guest',
      surname: 'Tester',
      phoneNumber: '9000000099',
      whatsappOptIn: false
    })
  });
  assert.equal(submitRes.status, 200);
  const submitJson = await submitRes.json();
  assert.equal(submitJson.success, true);

  // 5. Reject an approved registration -> resyncs DB bookedCouples and clears zone housefull flag
  const rejectRes = await fetch(`${baseUrl}/api/registrations/${encodeURIComponent(submitJson.inquiryId)}/reject`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${superToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ reason: 'Test capacity release' })
  });
  assert.equal(rejectRes.status, 200);

  const refreshedEvent = await Event.findOne({ id: EVENT_ID }).lean();
  const refreshedPureLove = refreshedEvent.zones.find((z) => z.id === 'zone-pure-love');
  assert.equal(refreshedEvent.bookingsCount, 3);
  assert.equal(refreshedPureLove.bookedCouples, 1);
  assert.equal(refreshedPureLove.isHousefull, false);

  // 6. Strict capacity cap: fill the remaining Pure Love slot (2/2, 4/4 total), then block overflow attempts
  const adminCreateOk = await fetch(`${baseUrl}/api/registrations/admin-create`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${superToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      husbandName: 'Cap',
      wifeName: 'Fill',
      surname: 'Tester',
      phoneNumber: '9000000101',
      programId: EVENT_ID,
      zoneId: 'zone-pure-love',
      status: 'approved',
      paymentStatus: 'captured'
    })
  });
  assert.equal(adminCreateOk.status, 201);

  const overflowCreateRes = await fetch(`${baseUrl}/api/registrations/admin-create`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${superToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      husbandName: 'Overflow',
      wifeName: 'Blocked',
      surname: 'Tester',
      phoneNumber: '9000000102',
      programId: EVENT_ID,
      zoneId: 'zone-pure-love',
      status: 'approved',
      paymentStatus: 'captured'
    })
  });
  assert.equal(overflowCreateRes.status, 400);

  // Also test late Razorpay capture on pre-existing pending inquiry after capacity is 4/4
  const { paymentService } = await import('../src/modules/payments/payment.service.js');
  const pendingLate = await Registration.create({
    inquiryId: `${TEST_PREFIX}-LATE-1`,
    husbandName: 'Late',
    wifeName: 'Pay',
    phoneNumber: '9000000103',
    programId: EVENT_ID,
    programDate: event.date,
    zoneId: 'zone-pure-love',
    zoneName: 'Pure Love',
    status: 'pending',
    payment: { provider: 'razorpay', status: 'pending', amount: 3000 }
  });
  const lateEventObj = await Event.findOne({ id: EVENT_ID });
  await assert.rejects(
    async () => paymentService.reconcilePaymentFinalization({
      submission: pendingLate,
      eventObj: lateEventObj,
      paymentId: `pay_late_${Date.now()}`,
      orderId: `order_late_${Date.now()}`,
      amount: 3000
    }),
    (err) => err.code === 'EVENT_HOUSEFULL' || err.code === 'ZONE_FULL'
  );
  const confirmedAfterLate = await Registration.countDocuments({ programId: EVENT_ID, status: 'approved', isDeleted: { $ne: true } });
  assert.equal(confirmedAfterLate, 4, 'Must strictly remain capped at 4/4');

  // 7. Admin Slot Update increases Pure Love capacity (2 -> 3, total 4 -> 5) -> event & link auto-reopen
  await FreeSeatLink.updateOne({ code: LINK_CODE }, { $set: { status: 'ACTIVE', maxSeats: 4, usedSeats: 1 } });
  await StaffUser.updateOne({ _id: superAdmin._id }, { $set: { 'features.programs': true } });
  const editEventRes = await fetch(`${baseUrl}/api/events/${EVENT_ID}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${superToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      capacity: 5,
      status: 'housefull', // Simulate stale client status when increasing capacity
      isRegistrationOpen: false,
      zones: [
        { id: 'zone-warm-hug', name: 'Warm Hug', price: 1500, capacity: 2 },
        { id: 'zone-pure-love', name: 'Pure Love', price: 3000, capacity: 3 }
      ]
    })
  });
  assert.equal(editEventRes.status, 200);
  const editEventJson = await editEventRes.json();
  const editedProg = editEventJson.program;
  assert.equal(editedProg.status, 'upcoming');
  assert.equal(editedProg.isRegistrationOpen, true);
  assert.equal(editedProg.isInquiryClosed, false);
  const editedPureLove = editedProg.zones.find((z) => z.id === 'zone-pure-love');
  assert.equal(editedPureLove.isHousefull, false);

  const pubReopenedRes = await fetch(`${baseUrl}/api/events/slug/${EVENT_ID}`);
  const pubReopenedJson = await pubReopenedRes.json();
  assert.equal(pubReopenedJson.isHousefull, false);

  const resolveAfterReopen = await fetch(`${baseUrl}/api/free-seats/resolve?code=${LINK_CODE}`);
  const resolveAfterJson = await resolveAfterReopen.json();
  assert.equal(resolveAfterJson.isOpen, true);
  assert.equal(resolveAfterJson.status, 'ACTIVE');
});
