import mongoose from 'mongoose';
import http from 'http';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import {
  resolveEffectiveFeatures,
  evaluateAccessWindow
} from '../src/config/featureRegistry.js';
import { sanitizeAuditMetadata } from '../src/services/auditLog.service.js';
import { isEventAllowedForUser } from '../src/middleware/auth.js';
import { createSessionToken } from '../src/modules/auth/auth.service.js';
import { StaffUser } from '../src/models/StaffUser.js';
import { Event } from '../src/models/Event.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { Setting } from '../src/models/Setting.js';
import { invalidateFeatureConfigCache } from '../src/services/featureConfig.service.js';

async function runRbacDynamicTimingAuditTests() {
  console.log('================================================================');
  console.log('EDKL — DYNAMIC RBAC, TEMP TIMING, EVENT SCOPE & AUDIT TEST SUITE');
  console.log('================================================================\n');

  if (env.APP_ENV !== 'development' || env.DATABASE_NAME !== 'ekdujekeliye_test') {
    throw new Error(`[SAFETY GUARD] Refusing to run test on database: ${env.DATABASE_NAME} (${env.APP_ENV})`);
  }

  let passed = 0;
  let failed = 0;

  function assert(condition, name) {
    if (condition) {
      console.log(`  PASS: ${name}`);
      passed++;
    } else {
      console.error(`  FAIL: ${name}`);
      failed++;
    }
  }

  // ------------------------------------------------------------------
  // SECTION 1: Pure Unit Verification (Zero DB required)
  // ------------------------------------------------------------------
  console.log('[1/3] Running Pure RBAC & Redaction Unit Tests...');

  {
    const now = new Date('2026-11-29T12:00:00.000Z');
    const futureIso = new Date('2026-11-29T13:00:00.000Z').toISOString();
    const pastIso = new Date('2026-11-29T11:00:00.000Z').toISOString();

    const superRes = resolveEffectiveFeatures({
      role: 'SUPER_ADMIN',
      globalFeatureFlags: { book_orders: false, export_data: false },
      now
    });
    assert(
      superRes.effectiveFeatures.book_orders === true && superRes.effectiveFeatures.export_data === true,
      'Super Admin retains access even if globalFeatureFlags toggles modules OFF'
    );

    const adminRes = resolveEffectiveFeatures({
      role: 'EVENT_ADMIN',
      userFeatures: { book_orders: true, finance: false, export_data: false },
      featureExpiries: { finance: futureIso, export_data: pastIso },
      globalFeatureFlags: { book_orders: false, finance: true, export_data: true },
      now
    });
    assert(adminRes.effectiveFeatures.book_orders === false, 'Global kill-switch overrides user toggle OFF');
    assert(adminRes.effectiveFeatures.finance === true, 'Active temp feature grant unlocks module');
    assert(Boolean(adminRes.activeTempFeatures.finance), 'Active temp feature exposed in activeTempFeatures');
    assert(adminRes.effectiveFeatures.export_data === false, 'Expired temp feature grant automatically revokes access');

    const sched = evaluateAccessWindow(
      { status: 'ACTIVE', accessMode: 'TEMPORARY', accessStartsAt: futureIso, accessExpiresAt: new Date('2026-11-29T14:00:00Z') },
      now
    );
    assert(sched.allowed === false && sched.reason === 'ACCESS_NOT_YET_ACTIVE', 'Future start window blocks access');

    const activeWin = evaluateAccessWindow(
      { status: 'ACTIVE', accessMode: 'TEMPORARY', accessStartsAt: pastIso, accessExpiresAt: futureIso },
      now
    );
    assert(activeWin.allowed === true && activeWin.reason === 'TEMPORARY_ACTIVE' && activeWin.remainingMs === 3600000, 'Active window allows access with remainingMs');

    const expiredWin = evaluateAccessWindow(
      { status: 'ACTIVE', accessMode: 'TEMPORARY', accessStartsAt: new Date('2026-11-29T09:00:00Z'), accessExpiresAt: pastIso },
      now
    );
    assert(expiredWin.allowed === false && expiredWin.reason === 'ACCESS_EXPIRED', 'Expired window denies access');

    const scopedUser = { role: 'EVENT_ADMIN', eventAccessMode: 'SELECTED', assignedEvents: ['prog-a'] };
    assert(isEventAllowedForUser(scopedUser, 'prog-a') === true, 'Assigned selected event is allowed');
    assert(isEventAllowedForUser(scopedUser, 'prog-b') === false, 'Unassigned event is denied for SELECTED mode');
    assert(isEventAllowedForUser(scopedUser, 'all') === false, 'Global "all" is denied for SELECTED mode');

    const redacted = sanitizeAuditMetadata({
      inquiryId: 'CPL-TEST-1',
      password: 'secret-value',
      quickPin: '1234',
      token: 'jwt-abc',
      imagePreview: 'data:image/png;base64,AAAA'
    });
    assert(
      redacted.inquiryId === 'CPL-TEST-1' &&
        redacted.password === '[REDACTED]' &&
        redacted.quickPin === '[REDACTED]' &&
        redacted.token === '[REDACTED]' &&
        redacted.imagePreview === '[Image Data Redacted]',
      'Audit sanitizer redacts secrets, PINs, tokens, and base64 images'
    );
  }

  // ------------------------------------------------------------------
  // SECTION 2 & 3: Live Express + MongoDB Test Integration
  // ------------------------------------------------------------------
  await mongoose.connect(env.MONGO_URI);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const suffix = Date.now();
  const evAId = `prog-rbac-a-${suffix}`;
  const evBId = `prog-rbac-b-${suffix}`;
  const testPhone = `98${String(suffix).slice(-8)}`;
  const testEmail = `rbac-test-${suffix}@example.com`;
  let staffDocId = null;
  let originalGlobalSetting = null;

  const superToken = createSessionToken({
    userId: 'SUPER_ADMIN',
    role: 'SUPER_ADMIN',
    phone: String(env.SUPER_ADMIN_PHONE || '9999999999').replace(/\D/g, '').slice(-10),
    name: 'Master Krishna Test',
    tokenVersion: 1
  }).token;

  async function apiReq(path, { method = 'GET', token = null, body = null } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: res.status, headers: res.headers, body: json, rawText: text };
  }

  try {
    console.log('\n[2/3] Testing Event Scope, Login Policy, Global Switchboard, Temp Timing & Session Revocation...');

    originalGlobalSetting = await Setting.findOne({ key: 'global' }).lean();

    await Event.create([
      {
        id: evAId,
        name: `RBAC Test Event Alpha ${suffix}`,
        date: '2026-12-20',
        city: 'Surat',
        status: 'upcoming',
        capacity: 100,
        visibleToStaff: true,
        visibleToAdmin: true
      },
      {
        id: evBId,
        name: `RBAC Test Event Beta ${suffix}`,
        date: '2026-12-21',
        city: 'Ahmedabad',
        status: 'upcoming',
        capacity: 100,
        visibleToStaff: true,
        visibleToAdmin: true
      }
    ]);

    // 1. Create Vidura user via API
    const createRes = await apiReq('/api/admin/staff-users', {
      method: 'POST',
      token: superToken,
      body: {
        name: 'Vidura Scope Tester',
        phone: testPhone,
        email: testEmail,
        role: 'EVENT_ADMIN',
        eventAccessMode: 'SELECTED',
        assignedEvents: [evAId],
        allowedLoginMethods: {
          whatsappOtp: true,
          emailOtp: false,
          googleOAuth: true,
          emailPassword: false,
          quickPin: true,
          passkey: true
        },
        features: {
          dashboard: true,
          book_orders: true,
          registrations: true,
          export_data: false,
          finance: false
        }
      }
    });
    assert(createRes.status === 201 && createRes.body?.user?.id, 'Super Admin created Vidura test user');
    staffDocId = createRes.body?.user?.id;

    // 2. Login method enforcement
    const disabledPwdLogin = await apiReq('/api/auth/email-password', {
      method: 'POST',
      body: { email: testEmail, password: 'some-password' }
    });
    assert(
      disabledPwdLogin.status === 403 && disabledPwdLogin.body?.code === 'LOGIN_METHOD_DISABLED',
      'Disabled emailPassword login method returns 403 LOGIN_METHOD_DISABLED'
    );

    const disabledEmailOtp = await apiReq('/api/auth/otp/send', {
      method: 'POST',
      body: { identifier: testEmail }
    });
    assert(
      disabledEmailOtp.status === 403 && disabledEmailOtp.body?.code === 'LOGIN_METHOD_DISABLED',
      'Disabled emailOtp method returns 403 LOGIN_METHOD_DISABLED'
    );

    // 3. Issue active session token for Vidura tester & check event scoping
    let viduraToken = createSessionToken({
      userId: staffDocId,
      role: 'EVENT_ADMIN',
      phone: testPhone,
      email: testEmail,
      name: 'Vidura Scope Tester',
      assignedEvents: [evAId],
      eventAccessMode: 'SELECTED',
      tokenVersion: 1
    }).token;

    const meRes = await apiReq('/api/auth/me', { token: viduraToken });
    assert(
      meRes.status === 200 &&
        meRes.body?.authenticated === true &&
        Array.isArray(meRes.body?.featureCatalog) &&
        meRes.body.featureCatalog.length >= 25 &&
        meRes.body?.user?.effectiveFeatures?.book_orders === true,
      '/api/auth/me returns full dynamic catalog & effectiveFeatures'
    );

    const evListRes = await apiReq('/api/admin/events', { token: viduraToken });
    const evList = Array.isArray(evListRes.body) ? evListRes.body : (evListRes.body?.events || []);
    const returnedIds = evList.map((e) => e.id);
    assert(
      evListRes.status === 200 && returnedIds.includes(evAId) && !returnedIds.includes(evBId),
      'GET /api/admin/events enforces SELECTED event scope (Alpha included, Beta excluded)'
    );

    const deniedEventSub = await apiReq(`/api/submissions?programId=${evBId}`, { token: viduraToken });
    assert(deniedEventSub.status === 403, 'GET /api/submissions blocks unassigned Event Beta with 403');

    const allowedEventSub = await apiReq(`/api/submissions?programId=${evAId}`, { token: viduraToken });
    assert(allowedEventSub.status === 200, 'GET /api/submissions allows assigned Event Alpha with 200');

    // 4. Dynamic Global Production Feature Kill-Switch
    const booksOk = await apiReq('/api/admin/book-orders/orders', { token: viduraToken });
    assert(booksOk.status === 200, 'Book orders endpoint accessible while globally & per-user ON');

    await apiReq('/api/admin/feature-config', {
      method: 'PUT',
      token: superToken,
      body: { globalFeatureFlags: { ...(originalGlobalSetting?.globalFeatureFlags || {}), book_orders: false } }
    });
    invalidateFeatureConfigCache();

    const booksGlobalOff = await apiReq('/api/admin/book-orders/orders', { token: viduraToken });
    assert(booksGlobalOff.status === 403, 'Global production switchboard OFF immediately blocks Book Orders');

    await apiReq('/api/admin/feature-config', {
      method: 'PUT',
      token: superToken,
      body: { globalFeatureFlags: { ...(originalGlobalSetting?.globalFeatureFlags || {}), book_orders: true } }
    });
    invalidateFeatureConfigCache();

    // 5. Granular Export Permission + Per-Feature Temporary Timer
    const exportDenied = await apiReq('/api/admin/book-orders/orders/export', { token: viduraToken });
    assert(exportDenied.status === 403, 'CSV export denied when export_data=false');

    const grantTempExport = await apiReq(`/api/admin/staff-users/${staffDocId}/features`, {
      method: 'PUT',
      token: superToken,
      body: { featureKey: 'export_data', enabled: true, expiresInMinutes: 30 }
    });
    assert(
      grantTempExport.status === 200 &&
        grantTempExport.body?.effectiveFeatures?.export_data === true &&
        grantTempExport.body?.features?.export_data === false &&
        Boolean(grantTempExport.body?.activeTempFeatures?.export_data),
      'Temporary feature timer sets effectiveFeatures=true without making base toggle permanently true'
    );

    const exportTempAllowed = await apiReq('/api/admin/book-orders/orders/export', { token: viduraToken });
    assert(exportTempAllowed.status === 200, 'CSV export allowed while temporary export_data timer is active');

    // Simulate natural expiry of the feature timer
    await StaffUser.findByIdAndUpdate(staffDocId, {
      $set: { 'featureExpiries.export_data': new Date(Date.now() - 60000).toISOString() }
    });
    const exportTempExpired = await apiReq('/api/admin/book-orders/orders/export', { token: viduraToken });
    assert(exportTempExpired.status === 403, 'CSV export automatically reverts to 403 after temporary timer expires');

    // 6. Account-Level Temporary Access Window
    const futureStartRes = await apiReq(`/api/admin/staff-users/${staffDocId}/access-timing`, {
      method: 'PUT',
      token: superToken,
      body: {
        accessMode: 'TEMPORARY',
        accessStartsAt: new Date(Date.now() + 3600000).toISOString(),
        accessExpiresAt: new Date(Date.now() + 7200000).toISOString(),
        accessExpiryNote: 'Evening gate shift'
      }
    });
    assert(futureStartRes.status === 200, 'Scheduled future temporary window saved');

    const blockedFutureWin = await apiReq('/api/auth/me', { token: viduraToken });
    assert(blockedFutureWin.status === 403, '/api/auth/me rejects operator before scheduled access window starts');

    await apiReq(`/api/admin/staff-users/${staffDocId}/access-timing`, {
      method: 'PUT',
      token: superToken,
      body: { presetMinutes: 60, accessExpiryNote: 'Live active window' }
    });
    const allowedActiveWin = await apiReq('/api/auth/me', { token: viduraToken });
    assert(allowedActiveWin.status === 200 && allowedActiveWin.body?.authenticated === true, 'Active temporary window restores access');

    // Force-expire window in DB
    await StaffUser.findByIdAndUpdate(staffDocId, {
      $set: { accessExpiresAt: new Date(Date.now() - 1000).toISOString() }
    });
    const blockedExpiredWin = await apiReq('/api/admin/events', { token: viduraToken });
    assert(blockedExpiredWin.status === 403, 'Expired account window immediately rejects protected routes');

    // Restore permanent access
    await apiReq(`/api/admin/staff-users/${staffDocId}/access-timing`, {
      method: 'PUT',
      token: superToken,
      body: { accessMode: 'PERMANENT' }
    });

    // 7. Instant Session Revocation (tokenVersion)
    const revokeRes = await apiReq(`/api/admin/staff-users/${staffDocId}/revoke-sessions`, {
      method: 'POST',
      token: superToken,
      body: {}
    });
    assert(revokeRes.status === 200 && revokeRes.body?.tokenVersion === 2, 'Revoke sessions increments tokenVersion to 2');

    const revokedOldToken = await apiReq('/api/admin/events', { token: viduraToken });
    assert(revokedOldToken.status === 401, 'Old token (v1) immediately rejected with 401 after revocation');

    viduraToken = createSessionToken({
      userId: staffDocId,
      role: 'EVENT_ADMIN',
      phone: testPhone,
      email: testEmail,
      name: 'Vidura Scope Tester',
      assignedEvents: [evAId],
      eventAccessMode: 'SELECTED',
      tokenVersion: 2
    }).token;
    const freshV2Ok = await apiReq('/api/admin/events', { token: viduraToken });
    assert(freshV2Ok.status === 200, 'Re-issued session token (v2) accepted');

    // 8. Client Export Telemetry + Super Admin Single-User Audit Query & CSV Export
    console.log('\n[3/3] Testing Everything Micro-Activity Audit Trail & CSV Export...');
    const trackRes = await apiReq('/api/admin/audit/track', {
      method: 'POST',
      token: viduraToken,
      body: {
        category: 'EXPORT',
        action: 'BATCH_EXPORT_EXCEL',
        entityType: 'Registration',
        entityId: evAId,
        eventId: evAId,
        summary: 'Exported 12 registration record(s) as EXCEL (Test)'
      }
    });
    assert(trackRes.status === 200 && trackRes.body?.success === true, 'Client audit track endpoint records explicit operator export telemetry');

    // Allow fire-and-forget auth denial/middleware audit writes to commit cleanly
    await new Promise((r) => setTimeout(r, 150));

    const userLogsRes = await apiReq(`/api/admin/audit/logs?staffUserId=${staffDocId}&limit=50`, {
      token: superToken
    });
    const logActions = (userLogsRes.body?.logs || []).map((l) => l.action);
    assert(
      userLogsRes.status === 200 &&
        userLogsRes.body?.total >= 3 &&
        logActions.includes('BATCH_EXPORT_EXCEL') &&
        (logActions.includes('FEATURE_ACCESS_DENIED') || logActions.includes('EVENT_ACCESS_DENIED')) &&
        userLogsRes.body?.summary?.exportsCount >= 1 &&
        userLogsRes.body?.summary?.deniedFailedCount >= 1,
      'Per-user audit log query returns scoped exports, denials, and category KPI summary'
    );

    const csvExportRes = await apiReq(`/api/admin/audit/logs/export?staffUserId=${staffDocId}`, {
      token: superToken
    });
    assert(
      csvExportRes.status === 200 &&
        String(csvExportRes.headers.get('content-type') || '').includes('text/csv') &&
        csvExportRes.rawText.includes('BATCH_EXPORT_EXCEL'),
      'Audit CSV export endpoint outputs CSV containing operator telemetry'
    );
  } finally {
    // Clean up test fixtures strictly without touching real data
    if (staffDocId) {
      await AuditLog.deleteMany({ $or: [{ actorUserId: staffDocId }, { userId: staffDocId }, { actorPhone: testPhone }] }).catch(() => {});
      await StaffUser.deleteOne({ _id: staffDocId }).catch(() => {});
    }
    await Event.deleteMany({ id: { $in: [evAId, evBId] } }).catch(() => {});
    if (originalGlobalSetting) {
      await Setting.findOneAndUpdate(
        { key: 'global' },
        {
          $set: {
            globalFeatureFlags: originalGlobalSetting.globalFeatureFlags || {},
            roleFeatureTemplates: originalGlobalSetting.roleFeatureTemplates || {},
            customFeatureDefinitions: originalGlobalSetting.customFeatureDefinitions || []
          }
        }
      ).catch(() => {});
    }
    invalidateFeatureConfigCache();

    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }

  console.log(`\n================================================================`);
  console.log(`RBAC/Timing/Audit Results: ${passed} passed, ${failed} failed`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runRbacDynamicTimingAuditTests().catch((err) => {
  console.error('Fatal test failure:', err);
  process.exit(1);
});
