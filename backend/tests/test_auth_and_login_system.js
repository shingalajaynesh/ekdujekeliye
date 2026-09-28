import assert from 'assert';
import http from 'http';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { OtpVerification } from '../src/models/OtpVerification.js';
import { assertSafeTestEnvironment, createTestRunContext } from './helpers/testSafetyGuard.js';
import { findRegistrationsForUser, verifySessionToken } from '../src/modules/auth/auth.service.js';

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
  console.log('=== RUNNING AUTH & LOGIN SYSTEM VALIDATION SUITE ===\n');

  assertSafeTestEnvironment({ requireSafeFlag: false });
  testContext = createTestRunContext('auth-login-system-test');
  await mongoose.connect(env.MONGO_URI);

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  const testEventId = `auth-event-${Date.now()}`;
  const authorizedStaffPhone = '9924904555'; // In default dev staff whitelist (8320594829 is strictly Super Admin)
  const unauthorizedPhone = '9111222333';
  const attendeePhone = '9876543210';
  const attendeeWifePhone = '9876543211';
  const attendeeWifeEmail = 'wifetest@ekduje.in';
  let testReg = null;

  try {
    // 0. Clean prior test OTPs
    await OtpVerification.deleteMany({
      identifier: { $in: [`91${authorizedStaffPhone}`, `91${unauthorizedPhone}`, `91${attendeePhone}`, '918320594829'] }
    });

    // 1. Seed dual-spouse test registration
    console.log('1. Seeding dual-spouse test registration...');
    testReg = await Registration.create({
      inquiryId: `EK-AUTH-${Date.now()}`,
      programId: testEventId,
      programName: 'Auth System Test Seminar',
      programDate: '25-10-2026',
      husbandName: 'Kunal',
      wifeName: 'Riddhi',
      surname: 'Shah',
      phoneNumber: attendeePhone,
      husband: {
        firstName: 'Kunal',
        phone: attendeePhone,
        normalizedPhone: `91${attendeePhone}`,
        email: 'kunal@ekduje.in'
      },
      wife: {
        firstName: 'Riddhi',
        phone: attendeeWifePhone,
        normalizedPhone: `91${attendeeWifePhone}`,
        email: attendeeWifeEmail
      },
      status: 'approved',
      payment: {
        status: 'captured',
        amount: 1499,
        method: 'UPI'
      }
    });
    console.log('  ✓ Dual-spouse registration created:', testReg.inquiryId);

    // 2. Multi-field lookup verification
    console.log('\n2. Testing multi-field registration lookup (Husband / Wife phone & email)...');
    const byHusbandPhone = await findRegistrationsForUser({ phone: attendeePhone });
    assert(byHusbandPhone.length > 0, 'Should find registration by husband phone');
    assert.strictEqual(byHusbandPhone[0].inquiryId, testReg.inquiryId);
    console.log('  ✓ Found registration via Husband Phone');

    const byWifePhone = await findRegistrationsForUser({ phone: attendeeWifePhone });
    assert(byWifePhone.length > 0, 'Should find registration by wife phone');
    assert.strictEqual(byWifePhone[0].inquiryId, testReg.inquiryId);
    console.log('  ✓ Found registration via Wife Phone');

    const byWifeEmail = await findRegistrationsForUser({ email: attendeeWifeEmail });
    assert(byWifeEmail.length > 0, 'Should find registration by wife email');
    assert.strictEqual(byWifeEmail[0].inquiryId, testReg.inquiryId);
    console.log('  ✓ Found registration via Wife Email');

    // 3. Security: Unauthorized Staff OTP Request
    console.log('\n3. Testing Security: Unauthorized Staff OTP request (Non-whitelisted phone)...');
    const unauthStaffRes = await request('POST', '/api/auth/otp/send', {
      headers: { 'Content-Type': 'application/json' },
      body: { phone: unauthorizedPhone, purpose: 'STAFF_LOGIN' }
    });
    assert.strictEqual(unauthStaffRes.status, 403, 'Unauthorized staff phone must receive 403 Forbidden');
    assert(unauthStaffRes.body.error.includes('not authorized'), 'Error message must state unauthorized');
    console.log('  ✓ Unauthorized staff phone blocked with 403 Forbidden');

    // 4. Security: Unauthorized Admin OTP Request
    console.log('\n4. Testing Security: Unauthorized Admin OTP request (Non-whitelisted phone)...');
    const unauthAdminRes = await request('POST', '/api/auth/otp/send', {
      headers: { 'Content-Type': 'application/json' },
      body: { phone: unauthorizedPhone, purpose: 'ADMIN_LOGIN' }
    });
    assert.strictEqual(unauthAdminRes.status, 403, 'Unauthorized admin phone must receive 403 Forbidden');
    console.log('  ✓ Unauthorized admin phone blocked with 403 Forbidden');

    // 5. Authorized Staff OTP Send & Verify
    console.log('\n5. Testing Authorized Staff OTP request & verification...');
    const authStaffSend = await request('POST', '/api/auth/otp/send', {
      headers: { 'Content-Type': 'application/json' },
      body: { phone: authorizedStaffPhone, purpose: 'STAFF_LOGIN' }
    });
    assert.strictEqual(authStaffSend.status, 200, 'Authorized staff phone must receive 200 OK');
    assert(authStaffSend.body.success, 'Send OTP must succeed');
    const staffMockOtp = authStaffSend.body.mockOtp;
    assert(staffMockOtp, 'Mock OTP should be returned in non-production mode');
    console.log('  ✓ Authorized staff OTP sent (mock code:', staffMockOtp, ')');

    const staffVerify = await request('POST', '/api/auth/otp/verify', {
      headers: { 'Content-Type': 'application/json' },
      body: { phone: authorizedStaffPhone, otp: staffMockOtp, purpose: 'STAFF_LOGIN' }
    });
    assert.strictEqual(staffVerify.status, 200, 'Staff OTP verification must return 200 OK');
    assert.strictEqual(staffVerify.body.role, 'STAFF', 'Role must be STAFF');
    assert(staffVerify.body.token, 'Session token must be returned');
    assert(staffVerify.headers['set-cookie']?.[0]?.includes('edkl_session'), 'Set-Cookie for edkl_session must be present');
    console.log('  ✓ Staff verified successfully with role: STAFF and secure session cookie');

    // 6. Access Staff Endpoint via Session Token
    console.log('\n6. Validating Staff Session Token via /api/auth/me...');
    const meRes = await request('GET', '/api/auth/me', {
      headers: { Authorization: `Bearer ${staffVerify.body.token}` }
    });
    assert.strictEqual(meRes.status, 200, '/api/auth/me must return 200');
    assert.strictEqual(meRes.body.user.role, 'STAFF', 'Session role must match STAFF');
    console.log('  ✓ /api/auth/me successfully validated staff session token');

    // 7. Attendee Login Flow
    console.log('\n7. Testing Attendee OTP Login Flow...');
    const attendeeSend = await request('POST', '/api/auth/otp/send', {
      headers: { 'Content-Type': 'application/json' },
      body: { phone: attendeePhone, purpose: 'ATTENDEE_LOGIN' }
    });
    assert.strictEqual(attendeeSend.status, 200, 'Attendee OTP request must return 200');
    const attendeeMockOtp = attendeeSend.body.mockOtp;

    // 7b. Test Rate Limiting on Immediate Resend (< 45s)
    console.log('\n7b. Testing Rate-Limiting on immediate resend (< 45 seconds)...');
    const rateLimitRes = await request('POST', '/api/auth/otp/send', {
      headers: { 'Content-Type': 'application/json' },
      body: { phone: attendeePhone, purpose: 'ATTENDEE_LOGIN' }
    });
    assert.strictEqual(rateLimitRes.status, 429, 'Immediate resend must return 429 Too Many Requests');
    console.log('  ✓ Rate-limiting enforced with 429 status code');

    // 7c. Test Wrong OTP Code Failure
    console.log('\n7c. Testing Incorrect OTP rejection...');
    const wrongOtpRes = await request('POST', '/api/auth/otp/verify', {
      headers: { 'Content-Type': 'application/json' },
      body: { phone: attendeePhone, otp: '000000', purpose: 'ATTENDEE_LOGIN' }
    });
    assert.strictEqual(wrongOtpRes.status, 400, 'Incorrect OTP must return 400');
    assert(wrongOtpRes.body.error.includes('Incorrect code'), 'Error message must indicate incorrect code');
    console.log('  ✓ Incorrect OTP code rejected properly');

    // 7d. Correct Attendee OTP Verification
    console.log('\n7d. Testing Correct Attendee OTP verification...');
    const attendeeVerify = await request('POST', '/api/auth/otp/verify', {
      headers: { 'Content-Type': 'application/json' },
      body: { phone: attendeePhone, otp: attendeeMockOtp, purpose: 'ATTENDEE_LOGIN' }
    });
    assert.strictEqual(attendeeVerify.status, 200, 'Attendee OTP verification must return 200');
    assert.strictEqual(attendeeVerify.body.role, 'ATTENDEE', 'Role must be ATTENDEE');
    assert(attendeeVerify.body.user.name.includes('Kunal & Riddhi Shah'), 'Attendee name should display couple name');
    console.log('  ✓ Attendee verified: couple name identified as', attendeeVerify.body.user.name);

    // 8. Attendee Dashboard Access with Session
    console.log('\n8. Testing Attendee Dashboard with Authenticated Session...');
    const dashboardRes = await request('GET', '/api/attendee/dashboard', {
      headers: { Authorization: `Bearer ${attendeeVerify.body.token}` }
    });
    assert.strictEqual(dashboardRes.status, 200, '/api/attendee/dashboard must return 200');
    assert(dashboardRes.body.activePasses.length > 0, 'Active passes should include test registration');
    assert.strictEqual(dashboardRes.body.activePasses[0].inquiryId, testReg.inquiryId);
    console.log('  ✓ Dashboard loaded passes correctly, activePass inquiryId:', dashboardRes.body.activePasses[0].inquiryId);

    // 9. Logout
    console.log('\n9. Testing /api/auth/logout...');
    const logoutRes = await request('POST', '/api/auth/logout');
    assert.strictEqual(logoutRes.status, 200);
    assert(logoutRes.body.success);
    console.log('  ✓ Logged out successfully');

    console.log('\n==================================================');
    console.log('ALL 9 AUTH & LOGIN SYSTEM VALIDATION TESTS PASSED!');
    console.log('==================================================\n');
  } finally {
    // Cleanup
    await Registration.deleteOne({ _id: testReg?._id });
    await OtpVerification.deleteMany({
      identifier: { $in: [`91${authorizedStaffPhone}`, `91${unauthorizedPhone}`, `91${attendeePhone}`] }
    });
    if (server) server.close();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('\n❌ Test Suite Failed:', err);
  process.exit(1);
});
