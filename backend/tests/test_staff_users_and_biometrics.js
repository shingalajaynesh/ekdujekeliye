import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { StaffUser } from '../src/models/StaffUser.js';
import { verifySessionToken } from '../src/modules/auth/auth.service.js';

let server;
let baseUrl;

test.before(async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(env.MONGO_URI);
  }
  await StaffUser.deleteMany({ phone: { $in: ['9988776655', '8877665544'] } });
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
  await StaffUser.deleteMany({ phone: { $in: ['9988776655', '8877665544'] } });
  await mongoose.disconnect();
});

test('Staff Management & Biometric Session Lifecycle', async (t) => {
  const superAdminPassword = env.SUPER_ADMIN_PASSWORD || 'test-super-admin-pass';

  await t.test('1. Super Admin creates individual Staff member with scoped events and features', async () => {
    const createRes = await fetch(`${baseUrl}/api/admin/staff-users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminPassword}`
      },
      body: JSON.stringify({
        name: 'Kavita Patel',
        phone: '9988776655',
        role: 'STAFF',
        assignedEvents: ['bhavnagar-event-01'],
        features: {
          scanner: true,
          registrations: true,
          vip_passes: false,
          whatsapp: false
        }
      })
    });

    const createData = await createRes.json();
    assert.equal(createRes.status, 201, `Failed to create user: ${JSON.stringify(createData)}`);
    assert.equal(createData.user.name, 'Kavita Patel');
    assert.equal(createData.user.phone, '9988776655');
    assert.equal(createData.user.role, 'STAFF');
    assert.equal(createData.user.features.scanner, true);
    assert.equal(createData.user.features.vip_passes, false);
  });

  await t.test('2. Super Admin toggles individual plug-and-play feature switch', async () => {
    const user = await StaffUser.findOne({ phone: '9988776655' });
    assert.ok(user, 'User should exist');

    const toggleRes = await fetch(`${baseUrl}/api/admin/staff-users/${user._id}/features`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminPassword}`
      },
      body: JSON.stringify({ vip_passes: true, whatsapp: true })
    });

    const toggleData = await toggleRes.json();
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleData.features.vip_passes, true);
    assert.equal(toggleData.features.whatsapp, true);
    assert.equal(toggleData.features.scanner, true);
  });

  await t.test('3. Staff Member sets 4-Digit Quick PIN', async () => {
    const user = await StaffUser.findOne({ phone: '9988776655' });
    assert.ok(user);

    // Create session for user
    const { createSessionToken } = await import('../src/modules/auth/auth.service.js');
    const userSession = createSessionToken({
      userId: String(user._id),
      role: 'STAFF',
      phone: user.phone,
      name: user.name
    });

    const pinRes = await fetch(`${baseUrl}/api/staff/quick-pin/set`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userSession.token}`
      },
      body: JSON.stringify({ pin: '5432' })
    });

    const pinData = await pinRes.json();
    assert.equal(pinRes.status, 200);
    assert.equal(pinData.success, true);
  });

  await t.test('4. Staff Member unlocks with 4-Digit Quick PIN (refreshes 24h unlock and 21d session)', async () => {
    const unlockRes = await fetch(`${baseUrl}/api/staff/quick-pin/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9988776655', pin: '5432' })
    });

    const unlockData = await unlockRes.json();
    assert.equal(unlockRes.status, 200);
    assert.ok(unlockData.token, 'Should return refreshed session token');
    assert.equal(unlockData.user.name, 'Kavita Patel');

    // Verify token payload
    const decoded = verifySessionToken(unlockData.token);
    assert.ok(decoded);
    assert.equal(decoded.phone, '9988776655');

    // 24-hour fast unlock limit verify
    const now = Math.floor(Date.now() / 1000);
    assert.ok(decoded.unlockedUntil > now + 86000, 'unlockedUntil should be ~24h ahead');
  });

  await t.test('5. Register Biometric Device Passkey and Unlock', async () => {
    const user = await StaffUser.findOne({ phone: '9988776655' });
    assert.ok(user);

    const { createSessionToken } = await import('../src/modules/auth/auth.service.js');
    const userSession = createSessionToken({
      userId: String(user._id),
      role: 'STAFF',
      phone: user.phone,
      name: user.name
    });

    // Register passkey
    const regRes = await fetch(`${baseUrl}/api/staff/passkey/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userSession.token}`
      },
      body: JSON.stringify({
        credentialId: 'bio-cred-patel-mobile-001',
        publicKey: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA',
        deviceLabel: 'iPhone Face ID'
      })
    });

    const regData = await regRes.json();
    assert.equal(regRes.status, 200);
    assert.equal(regData.success, true);

    // Fast Biometric Unlock
    const bioUnlockRes = await fetch(`${baseUrl}/api/staff/passkey/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '9988776655',
        credentialId: 'bio-cred-patel-mobile-001'
      })
    });

    const bioData = await bioUnlockRes.json();
    assert.equal(bioUnlockRes.status, 200);
    assert.ok(bioData.token);
    assert.equal(bioData.user.name, 'Kavita Patel');
  });

  await t.test('6. Added Staff Member logs in via WhatsApp OTP using their registered mobile number', async () => {
    // 6a. Unregistered phone rejected
    const unauthRes = await fetch(`${baseUrl}/api/auth/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9111223344', purpose: 'STAFF_LOGIN' })
    });
    assert.equal(unauthRes.status, 403, 'Unregistered phone should be rejected for STAFF_LOGIN');

    // 6b. Registered staff phone sends OTP
    const otpSendRes = await fetch(`${baseUrl}/api/auth/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9988776655', purpose: 'STAFF_LOGIN' })
    });
    const otpSendData = await otpSendRes.json();
    assert.equal(otpSendRes.status, 200, `Failed to send OTP: ${JSON.stringify(otpSendData)}`);
    assert.ok(otpSendData.mockOtp, 'Test mode should return mockOtp');

    // 6c. Verify OTP and check returned session
    const otpVerifyRes = await fetch(`${baseUrl}/api/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9988776655', otp: otpSendData.mockOtp, purpose: 'STAFF_LOGIN' })
    });
    const otpVerifyData = await otpVerifyRes.json();
    assert.equal(otpVerifyRes.status, 200, `Failed to verify OTP: ${JSON.stringify(otpVerifyData)}`);
    assert.equal(otpVerifyData.role, 'STAFF');
    assert.equal(otpVerifyData.user.name, 'Kavita Patel');
    assert.ok(otpVerifyData.token);

    // Verify token has user properties
    const decoded = verifySessionToken(otpVerifyData.token);
    assert.equal(decoded.phone, '9988776655');
    assert.equal(decoded.name, 'Kavita Patel');
    assert.ok(Array.isArray(decoded.assignedEvents));
    assert.equal(decoded.assignedEvents[0], 'bhavnagar-event-01');
  });

  await t.test('7. Staff member entering mobile on Admin Portal (/1908/admin) receives OTP and resolves to STAFF role', async () => {
    const res = await fetch(`${baseUrl}/api/auth/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9988776655', purpose: 'ADMIN_LOGIN' })
    });
    const data = await res.json();
    assert.equal(res.status, 200, `Staff should be accepted for OTP: ${JSON.stringify(data)}`);
    assert.ok(data.mockOtp);

    const verifyRes = await fetch(`${baseUrl}/api/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9988776655', otp: data.mockOtp, purpose: 'ADMIN_LOGIN' })
    });
    const verifyData = await verifyRes.json();
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyData.role, 'STAFF', 'Role should resolve to their assigned STAFF role');
    assert.equal(verifyData.user.name, 'Kavita Patel');
  });

  await t.test('8. Super Admin access is strictly locked to 8320594829 only', async () => {
    // 8a. Unauthorized phone fails to request SUPER_ADMIN_LOGIN
    const rejectRes = await fetch(`${baseUrl}/api/auth/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9988776655', purpose: 'SUPER_ADMIN_LOGIN' })
    });
    assert.equal(rejectRes.status, 403, 'Non-super-admin phone must be rejected for SUPER_ADMIN_LOGIN');
    const rejectData = await rejectRes.json();
    assert.match(rejectData.error || rejectData.message, /8320594829/);

    // 8b. Authorized phone 8320594829 succeeds
    const allowRes = await fetch(`${baseUrl}/api/auth/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '8320594829', purpose: 'SUPER_ADMIN_LOGIN' })
    });
    const allowData = await allowRes.json();
    assert.equal(allowRes.status, 200, `8320594829 should be allowed to send OTP: ${JSON.stringify(allowData)}`);
    assert.ok(allowData.mockOtp);

    // 8c. Verify OTP grants SUPER_ADMIN role
    const superVerifyRes = await fetch(`${baseUrl}/api/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '8320594829', otp: allowData.mockOtp, purpose: 'SUPER_ADMIN_LOGIN' })
    });
    const superVerifyData = await superVerifyRes.json();
    assert.equal(superVerifyRes.status, 200);
    assert.equal(superVerifyData.role, 'SUPER_ADMIN');
    assert.ok(superVerifyData.token);

    // 8d. Session token from 8320594829 can access protected Super Admin endpoint
    const listRes = await fetch(`${baseUrl}/api/admin/staff-users`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${superVerifyData.token}`
      }
    });
    assert.equal(listRes.status, 200, 'Super Admin token for 8320594829 must be authorized on super admin routes');

    // 8e. Attempting to create a user with SUPER_ADMIN role for any other phone is clamped to EVENT_ADMIN
    const createSubAdminRes = await fetch(`${baseUrl}/api/admin/staff-users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superVerifyData.token}`
      },
      body: JSON.stringify({
        name: 'Attempted Fake Super',
        phone: '8877665544',
        role: 'SUPER_ADMIN',
        assignedEvents: ['bhavnagar-event-01'],
        features: {}
      })
    });
    const createSubAdminData = await createSubAdminRes.json();
    assert.equal(createSubAdminRes.status, 201, `Creation should succeed: ${JSON.stringify(createSubAdminData)}`);
    assert.equal(createSubAdminData.user.role, 'EVENT_ADMIN', 'Role must be downgraded to EVENT_ADMIN if phone is not 8320594829');
  });
});

