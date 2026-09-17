import http from 'http';
import assert from 'assert';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { assertSafeTestEnvironment } from './helpers/testSafetyGuard.js';
import { Registration } from '../src/models/Registration.js';

async function runAuthorizationTests() {
  console.log('=== RUNNING PHASE 0: AUTHORIZATION & CONTAINMENT TESTS ===\n');
  let passed = 0;
  let failed = 0;

  assertSafeTestEnvironment({
    uri: env.MONGO_URI,
    databaseName: env.DATABASE_NAME
  });

  await mongoose.connect(env.MONGO_URI);

  function check(condition, desc) {
    if (condition) {
      console.log(`  ✓ ${desc}`);
      passed++;
    } else {
      console.error(`  ✗ ${desc}`);
      failed++;
    }
  }

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const adminHeaders = { Authorization: `Bearer ${env.ADMIN_PASSWORD}` };
  const superAdminHeaders = { Authorization: `Bearer ${env.SUPER_ADMIN_PASSWORD}` };

  try {
    // -------------------------------------------------------------
    // 1. Genuine Public Routes Remain Accessible
    // -------------------------------------------------------------
    console.log('--- Public Route Compatibility ---');

    const resHealth = await fetch(`${baseUrl}/api/health`);
    check(resHealth.status === 200, 'GET /api/health is publicly accessible (200)');

    const resPublicConfig = await fetch(`${baseUrl}/api/config/public`);
    check(resPublicConfig.status === 200, 'GET /api/config/public is publicly accessible (200)');

    const resOptions = await fetch(`${baseUrl}/api/programs/options`);
    check(resOptions.status === 200, 'GET /api/programs/options is publicly accessible (200)');

    const resPublicHome = await fetch(`${baseUrl}/api/public/home`);
    check(resPublicHome.status === 200, 'GET /api/public/home is publicly accessible (200)');

    const resProgramsPublic = await fetch(`${baseUrl}/api/programs`);
    check(resProgramsPublic.status === 200, 'GET /api/programs without auth returns public discovery data (200)');

    // -------------------------------------------------------------
    // 2. Protected Administrative Endpoints Reject Anonymous Callers
    // -------------------------------------------------------------
    console.log('\n--- Protected Endpoint Anonymous Denial ---');

    const resAdminEvents = await fetch(`${baseUrl}/api/admin/events`);
    check(resAdminEvents.status === 401, 'GET /api/admin/events anonymous is rejected (401)');

    const resSummaryEvents = await fetch(`${baseUrl}/api/events/summary`);
    check(resSummaryEvents.status === 401, 'GET /api/events/summary anonymous is rejected (401)');

    const resSummaryPrograms = await fetch(`${baseUrl}/api/programs/summary`);
    check(resSummaryPrograms.status === 401, 'GET /api/programs/summary anonymous is rejected (401)');

    const resSettings = await fetch(`${baseUrl}/api/settings`);
    check(resSettings.status === 401, 'GET /api/settings anonymous is rejected (401)');

    const resSysEnv = await fetch(`${baseUrl}/api/system/environment`);
    check(resSysEnv.status === 401, 'GET /api/system/environment anonymous is rejected (401)');

    // Test screenshot authorization:
    // Create temporary registration with customerToken and paymentScreenshot
    const testClientInquiry = `CPL-SHOT-${Date.now()}`;
    const testClientToken = `client_tok_${Date.now()}`;
    await Registration.create({
      inquiryId: testClientInquiry,
      customerToken: testClientToken,
      husbandName: 'Client',
      wifeName: 'Couple',
      surname: 'Test',
      phoneNumber: '919876500000',
      programId: 'prog-2026-09-19',
      paymentScreenshot: 'https://cdn.example.com/screenshot.jpg'
    });

    const resScreenshotAnon = await fetch(`${baseUrl}/api/submissions/${testClientInquiry}/screenshot`);
    check(resScreenshotAnon.status === 401, 'GET /api/submissions/:inquiryId/screenshot anonymous without token is rejected (401)');

    const resScreenshotWrongToken = await fetch(`${baseUrl}/api/submissions/${testClientInquiry}/screenshot?token=invalid_token_123`);
    check(resScreenshotWrongToken.status === 401, 'GET /api/submissions/:inquiryId/screenshot with invalid client token is rejected (401)');

    const resScreenshotClient = await fetch(`${baseUrl}/api/submissions/${testClientInquiry}/screenshot?token=${testClientToken}`, {
      redirect: 'manual'
    });
    check(resScreenshotClient.status === 302, 'GET /api/submissions/:inquiryId/screenshot with valid client token succeeds (302 redirect)');

    const resScreenshotAdmin = await fetch(`${baseUrl}/api/submissions/${testClientInquiry}/screenshot`, {
      headers: adminHeaders,
      redirect: 'manual'
    });
    check(resScreenshotAdmin.status === 302, 'GET /api/submissions/:inquiryId/screenshot with admin credentials succeeds (302 redirect)');

    // -------------------------------------------------------------
    // 3. Authorized Requests Succeed with Role Enforcement
    // -------------------------------------------------------------
    console.log('\n--- Authorized Role Verification ---');

    const resAdminEventsAuth = await fetch(`${baseUrl}/api/admin/events`, { headers: adminHeaders });
    check(resAdminEventsAuth.status === 200, 'GET /api/admin/events with admin token succeeds (200)');

    const resSettingsAuth = await fetch(`${baseUrl}/api/settings`, { headers: adminHeaders });
    check(resSettingsAuth.status === 200, 'GET /api/settings with admin token succeeds (200)');

    const resSysEnvAuth = await fetch(`${baseUrl}/api/system/environment`, { headers: adminHeaders });
    check(resSysEnvAuth.status === 200, 'GET /api/system/environment with admin token succeeds (200)');

    // Super Admin role separation
    const resSuperDashWithAdmin = await fetch(`${baseUrl}/api/super-admin/system/super-dashboard`, { headers: adminHeaders });
    check(resSuperDashWithAdmin.status === 403, 'GET /api/super-admin/system/super-dashboard with EVENT_ADMIN is forbidden (403)');

    const resSuperDashWithSuper = await fetch(`${baseUrl}/api/super-admin/system/super-dashboard`, { headers: superAdminHeaders });
    check(resSuperDashWithSuper.status === 200, 'GET /api/super-admin/system/super-dashboard with SUPER_ADMIN succeeds (200)');

  } finally {
    server.close();
    await Registration.deleteMany({ inquiryId: { $regex: /^CPL-SHOT-/ } });
    await mongoose.disconnect();
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

runAuthorizationTests().catch(err => {
  console.error('[Authorization Test Error]:', err);
  process.exit(1);
});
