/**
 * No manual approval + tier codes — test DB only.
 * A couple is approved only by a confirmed gateway payment: the approve route is gone, and the
 * edit / admin-create routes refuse to mark an unpaid couple approved or paid (partner imports excepted).
 * A tier's own `code` drives the scanner tier code, the same as seat numbers.
 */
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Registration } from '../src/models/Registration.js';
import { registrationRouter } from '../src/modules/registrations/registration.routes.js';
import { updateSubmission, adminCreateRegistration } from '../src/modules/registrations/admin-registration.controller.js';
import { resolveTierCode } from '../src/policies/upgrade.policy.js';
import { seatCodeForZone } from '../src/modules/registrations/seatNumber.service.js';

if (env.APP_ENV === 'production') {
  console.error('Refusing to run against production.');
  process.exit(1);
}

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };

const STAMP = Date.now();
const EV = `prog-noapprove-${STAMP}`;
const superAdmin = { role: 'SUPER_ADMIN', authenticated: true, name: 'Test Super' };

const mockRes = () => {
  const res = { statusCode: 200, body: null, headers: {}, locals: {} };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.send = (b) => { res.body = b; return res; };
  res.setHeader = (k, v) => { res.headers[k] = v; };
  res.on = () => res;
  return res;
};
const call = async (handler, { user = superAdmin, params = {}, body = {} }) => {
  const res = mockRes();
  await handler({ user, params, body, query: {}, files: {}, headers: {}, ip: '127.0.0.1', get: () => '' }, res);
  return res;
};

async function run() {
  // Tier codes (no DB)
  check(resolveTierCode({ id: 'zone-new-year-special', name: 'New Year Special', code: 'NY' }) === 'NY', 'Tier code: a code set on the tier wins (NY)');
  check(resolveTierCode({ id: 'zone-new-year-special', name: 'New Year Special', code: 'NY' }) === seatCodeForZone({ name: 'New Year Special', code: 'NY' }), 'Tier code: scanner and seat numbers agree');
  check(resolveTierCode({ id: 'zone-warm-hug', name: 'Warm Hug' }) === 'WH' && resolveTierCode({ id: 'zone-pure-love', name: 'Pure Love' }) === 'PL', 'Tier code: existing tiers without a code unchanged (WH, PL)');
  check(resolveTierCode({ name: 'Golden Hour' }) === 'GOL', 'Tier code: no code still falls back to the name');

  // The approve route is gone
  const approveRoute = registrationRouter.stack.some((l) => l.route?.path === '/:inquiryId/approve');
  check(!approveRoute, 'Route POST /:inquiryId/approve no longer exists');

  // Admin create: manual "paid" refused before anything is saved
  const base = { husbandName: 'Test', wifeName: 'Couple', surname: 'NoApprove', phoneNumber: '9000000099', programId: EV };
  let r = await call(adminCreateRegistration, { body: { ...base, paymentStatus: 'captured' } });
  check(r.statusCode === 403 && r.body?.code === 'MANUAL_APPROVAL_DISABLED', 'Add Registration: "paid" without a partner import refused');
  r = await call(adminCreateRegistration, { body: { ...base, status: 'approved' } });
  check(r.statusCode === 403 && r.body?.code === 'MANUAL_APPROVAL_DISABLED', 'Add Registration: "approved" refused');

  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  if (!/test/i.test(mongoose.connection.db.databaseName)) throw new Error('Refusing to run on a non-test database');

  const pendingId = `EK99-INQ-${String(STAMP).slice(-6)}`;
  const approvedId = `EK99-NY-${String(STAMP).slice(-6)}`;
  await Registration.collection.insertMany([
    { inquiryId: pendingId, programId: EV, status: 'pending', surname: 'Pending', payment: { status: 'pending', provider: 'razorpay', amount: 2027 }, isDeleted: false, createdAt: new Date(), updatedAt: new Date() },
    { inquiryId: approvedId, programId: EV, status: 'approved', surname: 'Paid', payment: { status: 'captured', provider: 'razorpay', amount: 2027 }, isDeleted: false, createdAt: new Date(), updatedAt: new Date() }
  ]);

  try {
    r = await call(updateSubmission, { params: { inquiryId: pendingId }, body: { status: 'approved' } });
    let doc = await Registration.collection.findOne({ inquiryId: pendingId });
    check(r.statusCode === 403 && doc.status === 'pending', 'Edit: unpaid couple cannot be set to approved (even by super admin)');

    r = await call(updateSubmission, { params: { inquiryId: pendingId }, body: { paymentStatus: 'captured' } });
    doc = await Registration.collection.findOne({ inquiryId: pendingId });
    check(r.statusCode === 403 && doc.payment.status === 'pending', 'Edit: unpaid couple cannot be marked paid');

    r = await call(updateSubmission, { params: { inquiryId: approvedId }, body: { status: 'approved', paymentStatus: 'captured', surname: 'Edited' } });
    doc = await Registration.collection.findOne({ inquiryId: approvedId });
    check(r.statusCode === 200 && doc.surname === 'Edited' && doc.status === 'approved', 'Edit: a paid couple can still be edited normally');
  } finally {
    await Registration.collection.deleteMany({ inquiryId: { $in: [pendingId, approvedId] } });
    await mongoose.disconnect();
  }

  console.log(`\nNo-manual-approval tests: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

run().catch(async (err) => { console.error(err); await mongoose.disconnect().catch(() => {}); process.exit(1); });
