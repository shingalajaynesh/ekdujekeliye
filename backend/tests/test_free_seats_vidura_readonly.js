import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { StaffUser } from '../src/models/StaffUser.js';
import { FreeSeatLink } from '../src/models/FreeSeatLink.js';
import { createSessionToken } from '../src/modules/auth/auth.service.js';

let server;
let baseUrl;

test.before(async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(env.MONGO_URI);
  }
  await StaffUser.deleteMany({ phone: { $in: ['8401473276', '9999900001', '9999900002'] } });

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise((res) => server.close(res));
  await StaffUser.deleteMany({ phone: { $in: ['9999900001', '9999900002'] } });
  await mongoose.disconnect();
});

test('Free Seats Vidura Read-Only & Access Control Verification', async (t) => {
  // 1. Create Super Admin token (+91 8320594829)
  const superToken = createSessionToken({
    phone: '8320594829',
    role: 'SUPER_ADMIN',
    name: 'Super Administrator'
  }).token;

  // 2. Create Event Admin (Vidura) user with free_seats: true
  const viduraUser = await StaffUser.create({
    name: 'Kuldip Test',
    phone: '9999900001',
    role: 'EVENT_ADMIN',
    status: 'ACTIVE',
    assignedEvents: ['prog-25oct-mega-seminar-2026'],
    features: {
      scanner: false,
      registrations: true,
      vip_passes: false,
      free_seats: true,
      whatsapp: false
    }
  });

  const viduraToken = createSessionToken({
    phone: '9999900001',
    role: 'EVENT_ADMIN',
    name: 'Kuldip Test'
  }).token;

  // 3. Create Staff user WITHOUT free_seats
  const staffUser = await StaffUser.create({
    name: 'Scanner Staff',
    phone: '9999900002',
    role: 'STAFF',
    status: 'ACTIVE',
    assignedEvents: ['prog-25oct-mega-seminar-2026'],
    features: {
      scanner: true,
      registrations: false,
      vip_passes: false,
      free_seats: false
    }
  });

  const staffToken = createSessionToken({
    phone: '9999900002',
    role: 'STAFF',
    name: 'Scanner Staff'
  }).token;

  await t.test('1. Super Admin can list free seat links (200)', async () => {
    const res = await fetch(`${baseUrl}/api/admin/free-seats?programId=prog-25oct-mega-seminar-2026`, {
      headers: { Authorization: `Bearer ${superToken}` }
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.success, true);
    assert.ok(Array.isArray(data.links));
  });

  await t.test('2. Vidura with free_seats: true can read free seat links (200)', async () => {
    const res = await fetch(`${baseUrl}/api/admin/free-seats?programId=prog-25oct-mega-seminar-2026`, {
      headers: { Authorization: `Bearer ${viduraToken}` }
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.success, true);
    assert.ok(Array.isArray(data.links));
  });

  await t.test('3. Staff without free_seats is denied access (403)', async () => {
    const res = await fetch(`${baseUrl}/api/admin/free-seats?programId=prog-25oct-mega-seminar-2026`, {
      headers: { Authorization: `Bearer ${staffToken}` }
    });
    assert.equal(res.status, 403);
  });

  await t.test('4. Vidura cannot create free seat link (403 Forbidden)', async () => {
    const res = await fetch(`${baseUrl}/api/admin/free-seats`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viduraToken}`
      },
      body: JSON.stringify({
        name: 'Malicious Link',
        code: 'malicious',
        programId: 'prog-25oct-mega-seminar-2026',
        maxSeats: 10
      })
    });
    assert.equal(res.status, 403);
  });

  await t.test('5. Vidura cannot update free seat link (403 Forbidden)', async () => {
    const res = await fetch(`${baseUrl}/api/admin/free-seats/650000000000000000000001`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viduraToken}`
      },
      body: JSON.stringify({
        name: 'Hacked Name',
        status: 'CLOSED'
      })
    });
    assert.equal(res.status, 403);
  });

  await t.test('6. Vidura cannot delete free seat link (403 Forbidden)', async () => {
    const res = await fetch(`${baseUrl}/api/admin/free-seats/650000000000000000000001`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${viduraToken}`
      }
    });
    assert.equal(res.status, 403);
  });

  await t.test('7. Vidura cannot batch create VVIP links (403 Forbidden)', async () => {
    const res = await fetch(`${baseUrl}/api/admin/free-seats/batch-vvip`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viduraToken}`
      },
      body: JSON.stringify({
        programId: 'prog-25oct-mega-seminar-2026',
        count: 50
      })
    });
    assert.equal(res.status, 403);
  });
});
