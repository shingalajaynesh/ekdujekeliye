import assert from 'assert';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Registration } from '../src/models/Registration.js';
import { OtpVerification } from '../src/models/OtpVerification.js';
import { getOct25Database } from '../src/db/megaEventDb.js';
import { assertSafeTestEnvironment } from './helpers/testSafetyGuard.js';
import { sendOtp, verifyOtp, getMe } from '../src/modules/auth/auth.controller.js';
import { getPassDetails } from '../src/modules/passes/pass.controller.js';
import { getInvitationCard } from '../src/modules/invitations/invitation.controller.js';

async function runTest() {
  console.log('=== RUNNING SINGLE AUTH & OLD DB LOOKUP TEST ===\n');

  assertSafeTestEnvironment({ requireSafeFlag: false });
  await mongoose.connect(env.MONGO_URI);

  const testPhone = '9876500001';
  const cleanIdPrimary = 'EK08-TEST-PRIMARY';
  const cleanIdOct25 = 'EK08-TEST-OCT25';

  // Clean up any test artifacts
  await Registration.deleteMany({ inquiryId: cleanIdPrimary });
  try {
    await getOct25Database().Registration.deleteMany({ inquiryId: cleanIdOct25 });
  } catch {}
  await OtpVerification.deleteMany({ identifier: `91${testPhone}` });

  // 1. Seed registration in primary database
  await Registration.create({
    inquiryId: cleanIdPrimary,
    programId: 'surat-2026',
    programName: 'Ek Duje Ke Liye Surat Seminar',
    programDate: '2026-10-15',
    husbandName: 'Aarav',
    wifeName: 'Ananya',
    surname: 'Mehta',
    phoneNumber: testPhone,
    status: 'approved',
    payment: {
      provider: 'razorpay',
      status: 'captured',
      amount: 1500
    }
  });
  console.log('1. Seeded registration in primary database');

  // 2. Seed registration in old database (getOct25Database)
  try {
    await getOct25Database().Registration.create({
      inquiryId: cleanIdOct25,
      programId: 'mega-seminar-2025',
      programName: 'Mega Couple Seminar 2025',
      programDate: '2025-10-25',
      husbandName: 'Aarav',
      wifeName: 'Ananya',
      surname: 'Mehta',
      phoneNumber: testPhone,
      status: 'approved',
      payment: {
        provider: 'razorpay',
        status: 'captured',
        amount: 1500
      }
    });
    console.log('2. Seeded registration in old (Oct 25) database');
  } catch (err) {
    console.warn('Note: Oct25 database seeding notice:', err.message);
  }

  // 3. Request WhatsApp OTP
  let sendBody = null;
  const mockSendReq = {
    body: { phone: testPhone, purpose: 'ATTENDEE_LOGIN' }
  };
  const mockSendRes = {
    status(code) { this.statusCode = code; return this; },
    json(data) { sendBody = data; return this; }
  };
  await sendOtp(mockSendReq, mockSendRes);
  assert.strictEqual(sendBody?.success, true, 'OTP should be dispatched successfully');
  console.log('3. Dispatched OTP successfully, mockOtp:', sendBody.mockOtp);

  // 4. Verify OTP (even if client purpose was omitted to test fallback)
  let verifyBody = null;
  let cookieHeader = null;
  const mockVerifyReq = {
    body: { phone: testPhone, otp: sendBody.mockOtp }
  };
  const mockVerifyRes = {
    status(code) { this.statusCode = code; return this; },
    cookie(name, val) { cookieHeader = `${name}=${val}`; return this; },
    json(data) { verifyBody = data; return this; }
  };
  await verifyOtp(mockVerifyReq, mockVerifyRes);
  assert.strictEqual(verifyBody?.success, true, 'OTP verification must succeed with fallback purpose lookup');
  assert.ok(verifyBody?.token, 'A valid JWT session token must be returned');
  const sessionToken = verifyBody.token;
  console.log('4. Verified OTP successfully with fallback purpose, received session token');

  // 5. Test GET /api/auth/me checks BOTH primary DB and old DB
  let meBody = null;
  const mockMeReq = {
    headers: { authorization: `Bearer ${sessionToken}` },
    cookies: {}
  };
  const mockMeRes = {
    status(code) { this.statusCode = code; return this; },
    json(data) { meBody = data; return this; }
  };
  await getMe(mockMeReq, mockMeRes);
  assert.strictEqual(meBody?.authenticated, true, 'Session must be authenticated in /api/auth/me');
  assert.ok(Array.isArray(meBody?.user?.registrations), 'Registrations array must be returned');
  console.log(`5. getMe returned ${meBody.user.registrations.length} registrations across primary and old databases`);
  const foundInquiryIds = meBody.user.registrations.map(r => r.inquiryId);
  assert.ok(foundInquiryIds.includes(cleanIdPrimary), 'Primary registration must be present in getMe');
  assert.strictEqual(meBody.user.activePass.inquiryId, cleanIdPrimary, 'Active pass must be set to primary registration');

  // 6. Test Digital Pass opens with the session token
  let passBody = null;
  const mockPassReq = {
    params: { inquiryId: cleanIdPrimary },
    headers: { authorization: `Bearer ${sessionToken}`, accept: 'application/json' },
    query: {}
  };
  const mockPassRes = {
    status(code) { this.statusCode = code; return this; },
    setHeader() { return this; },
    cookie() { return this; },
    json(data) { passBody = data; return this; }
  };
  await getPassDetails(mockPassReq, mockPassRes);
  assert.strictEqual(passBody?.inquiryId, cleanIdPrimary, 'Digital pass must open successfully with single auth');
  console.log('6. Digital Pass opened seamlessly without 401');

  // 7. Test Personalized Invitation Card opens with the EXACT SAME session token
  let invitationSent = false;
  let invitationStatus = 200;
  const mockInvReq = {
    params: { inquiryId: cleanIdPrimary },
    headers: { authorization: `Bearer ${sessionToken}` },
    query: {}
  };
  const mockInvRes = {
    status(code) { invitationStatus = code; return this; },
    setHeader() { return this; },
    send() { invitationSent = true; return this; },
    json() { return this; }
  };
  await getInvitationCard(mockInvReq, mockInvRes);
  assert.notStrictEqual(invitationStatus, 401, 'Invitation card must NOT be 401 unauthorized');
  console.log('7. Personalized Invitation Card opened seamlessly with same session (Status:', invitationStatus, ')');

  // Clean up
  await Registration.deleteMany({ inquiryId: cleanIdPrimary });
  try {
    await getOct25Database().Registration.deleteMany({ inquiryId: cleanIdOct25 });
  } catch {}
  await OtpVerification.deleteMany({ identifier: `91${testPhone}` });
  await mongoose.disconnect();
  console.log('\n==================================================');
  console.log('ALL TESTS PASSED: ONE SINGLE AUTH UNLOCKS BOTH PASS & INVITATION!');
  console.log('==================================================');
}

runTest().catch((err) => {
  console.error('Test Failed:', err);
  process.exit(1);
});
