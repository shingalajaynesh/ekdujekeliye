import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { connectDatabase } from '../src/config/database.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { StaffUser } from '../src/models/StaffUser.js';
import { createSessionToken } from '../src/modules/auth/auth.service.js';

let server;
let baseUrl;

const TEST_PREFIX = `test-fr-${Date.now()}`;
const EVENT_ID = `${TEST_PREFIX}-event`;
const ADMIN_PHONE = '9876500911';
const INQ_PRINTED = `${TEST_PREFIX}-01`;
const INQ_UNPRINTED = `${TEST_PREFIX}-02`;
const INQ_LEGACY_MOD_PRINTED = `${TEST_PREFIX}-03`;
const INQ_LEGACY_MOD_UNPRINTED = `${TEST_PREFIX}-04`;

async function cleanupFixtures() {
  await Promise.all([
    Event.deleteMany({ id: EVENT_ID }),
    Registration.deleteMany({
      inquiryId: {
        $in: [INQ_PRINTED, INQ_UNPRINTED, INQ_LEGACY_MOD_PRINTED, INQ_LEGACY_MOD_UNPRINTED]
      }
    }),
    AuditLog.deleteMany({ eventId: EVENT_ID }),
    StaffUser.deleteMany({ phone: ADMIN_PHONE })
  ]);
}

test.before(async () => {
  await connectDatabase();
  if (mongoose.connection.name !== 'ekdujekeliye_test') {
    throw new Error(`Safety stop: expected ekdujekeliye_test, got ${mongoose.connection.name}`);
  }
  await cleanupFixtures();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise((res) => server.close(res));
  await cleanupFixtures();
  await mongoose.disconnect();
});

test('Photo Frame Review preserves Printed/Unprinted status independently when Adjusted', async (t) => {
  let adminToken = '';

  await t.test('1. Seed event, admin user, and printed/unprinted/legacy test registrations', async () => {
    await Event.create({
      id: EVENT_ID,
      sequenceNumber: 88,
      name: 'Frame Review Test Event',
      slug: EVENT_ID,
      city: 'Surat',
      venue: 'Test Venue',
      date: '2027-02-01',
      time: '8:30 PM',
      capacity: 100,
      price: 1500,
      visibleToAdmin: true,
      visibleToPublic: true
    });

    const adminUser = await StaffUser.create({
      name: 'Frame Admin',
      phone: ADMIN_PHONE,
      role: 'EVENT_ADMIN',
      status: 'ACTIVE',
      eventAccessMode: 'ALL',
      assignedEvents: ['all'],
      features: {
        registrations: true,
        registrations_edit: true,
        export_data: true
      }
    });

    adminToken = createSessionToken({
      role: 'EVENT_ADMIN',
      userId: String(adminUser._id),
      phone: ADMIN_PHONE,
      name: 'Frame Admin',
      assignedEvents: ['all'],
      eventAccessMode: 'ALL'
    }).token;

    await Registration.create([
      {
        inquiryId: INQ_PRINTED,
        programId: EVENT_ID,
        programName: 'Frame Review Test Event',
        husbandName: 'Aarav',
        wifeName: 'Meera',
        surname: 'Patel',
        phoneNumber: '9876599901',
        status: 'approved',
        couplePhoto: '/uploads/test1.jpg',
        frameExportStatus: 'EXPORTED',
        frameExportedAt: new Date(),
        frameAdjusted: false
      },
      {
        inquiryId: INQ_UNPRINTED,
        programId: EVENT_ID,
        programName: 'Frame Review Test Event',
        husbandName: 'Dev',
        wifeName: 'Riya',
        surname: 'Shah',
        phoneNumber: '9876599902',
        status: 'approved',
        couplePhoto: '/uploads/test2.jpg',
        frameExportStatus: 'NOT_EXPORTED',
        frameAdjusted: false
      },
      {
        inquiryId: INQ_LEGACY_MOD_PRINTED,
        programId: EVENT_ID,
        programName: 'Frame Review Test Event',
        husbandName: 'Karan',
        wifeName: 'Nisha',
        surname: 'Desai',
        phoneNumber: '9876599903',
        status: 'approved',
        couplePhoto: '/uploads/test3.jpg',
        frameExportStatus: 'MODIFIED',
        frameExportedAt: new Date()
      },
      {
        inquiryId: INQ_LEGACY_MOD_UNPRINTED,
        programId: EVENT_ID,
        programName: 'Frame Review Test Event',
        husbandName: 'Harsh',
        wifeName: 'Kavya',
        surname: 'Joshi',
        phoneNumber: '9876599904',
        status: 'approved',
        couplePhoto: '/uploads/test4.jpg',
        frameExportStatus: 'MODIFIED',
        frameExportedAt: null
      }
    ]);
  });

  await t.test('2. Adjusting an EXPORTED (Printed) frame sets frameAdjusted=true and keeps frameExportStatus=EXPORTED', async () => {
    const res = await fetch(`${baseUrl}/api/submissions/${INQ_PRINTED}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        photoZoom: 1.35,
        photoOffsetX: 12,
        photoOffsetY: -8,
        photoRotate: 90
      })
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.submission.frameAdjusted, true);
    assert.ok(body.submission.frameAdjustedAt);
    assert.equal(body.submission.frameExportStatus, 'EXPORTED');
  });

  await t.test('3. Adjusting a NOT_EXPORTED (Pending) frame sets frameAdjusted=true and keeps frameExportStatus=NOT_EXPORTED', async () => {
    const res = await fetch(`${baseUrl}/api/submissions/${INQ_UNPRINTED}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        photoZoom: 1.2,
        photoOffsetX: -5,
        photoOffsetY: 10,
        photoRotate: 0
      })
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.submission.frameAdjusted, true);
    assert.equal(body.submission.frameExportStatus, 'NOT_EXPORTED');
  });

  await t.test('4. Bulk alignment updates keep existing EXPORTED / NOT_EXPORTED print statuses intact', async () => {
    const res = await fetch(`${baseUrl}/api/submissions/bulk-alignments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        alignments: [
          { inquiryId: INQ_PRINTED, photoZoom: 1.4, photoOffsetX: 0, photoOffsetY: 0, photoRotate: 0 },
          { inquiryId: INQ_UNPRINTED, photoZoom: 1.15, photoOffsetX: 4, photoOffsetY: -2, photoRotate: 0 }
        ]
      })
    });
    assert.equal(res.status, 200);

    const [pDoc, uDoc] = await Promise.all([
      Registration.findOne({ inquiryId: INQ_PRINTED }).lean(),
      Registration.findOne({ inquiryId: INQ_UNPRINTED }).lean()
    ]);
    assert.equal(pDoc.frameExportStatus, 'EXPORTED');
    assert.equal(pDoc.frameAdjusted, true);
    assert.equal(uDoc.frameExportStatus, 'NOT_EXPORTED');
    assert.equal(uDoc.frameAdjusted, true);
  });

  await t.test('5. Backend frameExportStatus queries & view=frame_review projection return accurate independent stages', async () => {
    const headers = { Authorization: `Bearer ${adminToken}` };

    const [allRes, pendingRes, printedRes, adjustedRes] = await Promise.all([
      fetch(`${baseUrl}/api/submissions?programId=${EVENT_ID}&view=frame_review&_t=${Date.now()}`, { headers }),
      fetch(`${baseUrl}/api/submissions?programId=${EVENT_ID}&frameExportStatus=NOT_EXPORTED&view=frame_review&_t=${Date.now()}`, { headers }),
      fetch(`${baseUrl}/api/submissions?programId=${EVENT_ID}&frameExportStatus=EXPORTED&view=frame_review&_t=${Date.now()}`, { headers }),
      fetch(`${baseUrl}/api/submissions?programId=${EVENT_ID}&frameExportStatus=MODIFIED&view=frame_review&_t=${Date.now()}`, { headers })
    ]);

    assert.equal(allRes.status, 200);
    assert.equal(pendingRes.status, 200);
    assert.equal(printedRes.status, 200);
    assert.equal(adjustedRes.status, 200);

    const [allBody, pendingBody, printedBody, adjustedBody] = await Promise.all([
      allRes.json(),
      pendingRes.json(),
      printedRes.json(),
      adjustedRes.json()
    ]);

    const pendingIds = new Set(pendingBody.submissions.map((s) => s.inquiryId));
    const printedIds = new Set(printedBody.submissions.map((s) => s.inquiryId));
    const adjustedIds = new Set(adjustedBody.submissions.map((s) => s.inquiryId));

    // Pending filter contains NOT_EXPORTED and legacy MODIFIED without frameExportedAt — never printed ones
    assert.equal(pendingIds.has(INQ_UNPRINTED), true);
    assert.equal(pendingIds.has(INQ_LEGACY_MOD_UNPRINTED), true);
    assert.equal(pendingIds.has(INQ_PRINTED), false);
    assert.equal(pendingIds.has(INQ_LEGACY_MOD_PRINTED), false);

    // Printed filter keeps adjusted printed frame AND legacy MODIFIED with frameExportedAt
    assert.equal(printedIds.has(INQ_PRINTED), true);
    assert.equal(printedIds.has(INQ_LEGACY_MOD_PRINTED), true);
    assert.equal(printedIds.has(INQ_UNPRINTED), false);

    // Adjusted filter contains all adjusted frames (both printed and unprinted + legacy MODIFIED)
    assert.equal(adjustedIds.has(INQ_PRINTED), true);
    assert.equal(adjustedIds.has(INQ_UNPRINTED), true);
    assert.equal(adjustedIds.has(INQ_LEGACY_MOD_PRINTED), true);
    assert.equal(adjustedIds.has(INQ_LEGACY_MOD_UNPRINTED), true);

    // Frame review projection includes frameAdjusted flag
    const printedItem = allBody.submissions.find((s) => s.inquiryId === INQ_PRINTED);
    assert.equal(printedItem.frameAdjusted, true);
    assert.equal(printedItem.frameExportStatus, 'EXPORTED');
  });

  await t.test('6. check-frame-duplicates catches printed & active log duplicates while allowing reset unprinted ones', async () => {
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`
    };

    // Simulate INQ_LEGACY_MOD_UNPRINTED having an older export followed by a reset
    await AuditLog.create([
      {
        action: 'FRAME_BATCH_EXPORT',
        entityType: 'FrameExportBatch',
        entityId: '1001',
        eventId: EVENT_ID,
        actorName: 'Tester',
        metadata: {
          batchNumber: 1001,
          status: 'EXPORTED',
          filename: 'Old_Batch.zip',
          inquiryIds: [INQ_PRINTED, INQ_LEGACY_MOD_UNPRINTED]
        },
        createdAt: new Date(Date.now() - 120000)
      },
      {
        action: 'FRAME_BATCH_RESET',
        entityType: 'FrameExportBatch',
        entityId: '1001',
        eventId: EVENT_ID,
        actorName: 'Tester',
        metadata: {
          batchNumber: 1001,
          status: 'NOT_EXPORTED',
          inquiryIds: [INQ_LEGACY_MOD_UNPRINTED]
        },
        createdAt: new Date(Date.now() - 60000)
      }
    ]);

    const dupRes = await fetch(`${baseUrl}/api/submissions/check-frame-duplicates`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        inquiryIds: [INQ_PRINTED, INQ_UNPRINTED, INQ_LEGACY_MOD_PRINTED, INQ_LEGACY_MOD_UNPRINTED]
      })
    });
    assert.equal(dupRes.status, 200);
    const dupBody = await dupRes.json();

    assert.equal(dupBody.duplicatesCount, 2);
    assert.equal(dupBody.freshCount, 2);
    const dupIds = new Set(dupBody.duplicates.map((d) => d.inquiryId));
    assert.equal(dupIds.has(INQ_PRINTED), true);
    assert.equal(dupIds.has(INQ_LEGACY_MOD_PRINTED), true);
    assert.equal(dupIds.has(INQ_UNPRINTED), false);
    assert.equal(dupIds.has(INQ_LEGACY_MOD_UNPRINTED), false);

    const printedDupInfo = dupBody.duplicates.find((d) => d.inquiryId === INQ_PRINTED);
    assert.equal(printedDupInfo.latestBatchNumber, 1001);
    assert.equal(printedDupInfo.latestFilename, 'Old_Batch.zip');
  });
});
