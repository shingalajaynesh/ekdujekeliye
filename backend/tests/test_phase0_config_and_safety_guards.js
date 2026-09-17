/**
 * Phase 0 Test Suite: Configuration Validation & Destructive Test Guards
 */

import assert from 'assert';
import { validateSystemConfiguration } from '../src/config/configValidation.js';
import { assertSafeTestEnvironment, createTestRunContext } from './helpers/testSafetyGuard.js';
import { env } from '../src/config/env.js';

function runConfigAndSafetyTests() {
  console.log('=== RUNNING PHASE 0: CONFIG & SAFETY GUARD TESTS ===\n');
  let passed = 0;
  let failed = 0;

  function it(desc, fn) {
    try {
      fn();
      console.log(`  ✓ ${desc}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${desc}`);
      console.error(`    ${err.message}`);
      failed++;
    }
  }

  // 1. Destructive Test Guard Tests
  it('assertSafeTestEnvironment blocks execution against production database "ekdujekeliye"', () => {
    assert.throws(
      () => assertSafeTestEnvironment({ databaseName: 'ekdujekeliye' }),
      /Refusing to run tests against production-like database 'ekdujekeliye'/
    );
  });

  it('assertSafeTestEnvironment blocks execution against "ekdujekeliye_oct25"', () => {
    assert.throws(
      () => assertSafeTestEnvironment({ databaseName: 'ekdujekeliye_oct25' }),
      /Refusing to run tests against production-like database 'ekdujekeliye_oct25'/
    );
  });

  it('assertSafeTestEnvironment blocks execution if database has no "test" designation', () => {
    assert.throws(
      () => assertSafeTestEnvironment({ databaseName: 'shared_operational_db' }),
      /does not appear to be a dedicated test database/
    );
  });

  it('assertSafeTestEnvironment requires safe flag when requireSafeFlag is true', () => {
    const originalRun = process.env.EDKL_TEST_RUN;
    const originalMut = process.env.ALLOW_TEST_MUTATION;
    delete process.env.EDKL_TEST_RUN;
    delete process.env.ALLOW_TEST_MUTATION;

    assert.throws(
      () => assertSafeTestEnvironment({ databaseName: 'ekdujekeliye_test', requireSafeFlag: true }),
      /Destructive test operations require EDKL_TEST_RUN=true or ALLOW_TEST_MUTATION=true/
    );

    process.env.EDKL_TEST_RUN = 'true';
    const passedSafe = assertSafeTestEnvironment({ databaseName: 'ekdujekeliye_test', requireSafeFlag: true });
    assert.strictEqual(passedSafe, true);

    if (originalRun) process.env.EDKL_TEST_RUN = originalRun; else delete process.env.EDKL_TEST_RUN;
    if (originalMut) process.env.ALLOW_TEST_MUTATION = originalMut; else delete process.env.ALLOW_TEST_MUTATION;
  });

  it('createTestRunContext generates isolated scope queries for safe cleanup', () => {
    const ctx = createTestRunContext('PHASE0');
    assert.strictEqual(ctx.runId.startsWith('PHASE0-'), true);
    const query = ctx.scopeQuery('testRunId');
    assert.strictEqual(query.testRunId, ctx.runId);
  });

  // 2. Production Configuration Validation Tests
  it('validateSystemConfiguration fails closed on missing MONGO_URI', () => {
    const res = validateSystemConfiguration({ MONGO_URI: '' });
    assert.strictEqual(res.valid, false);
    assert.strictEqual(res.errors.some(e => e.includes('MONGO_URI is required')), true);
  });

  it('validateSystemConfiguration rejects partial Razorpay key pair (key without secret)', () => {
    const res = validateSystemConfiguration({
      MONGO_URI: 'mongodb://localhost/test',
      RAZORPAY_KEY_ID: 'rzp_test_123',
      RAZORPAY_KEY_SECRET: '',
      ADMIN_PASSWORD: 'admin_pass_secure',
      SUPER_ADMIN_PASSWORD: 'super_pass_secure'
    });
    assert.strictEqual(res.valid, false);
    assert.strictEqual(res.errors.some(e => e.includes('Partial Razorpay configuration')), true);
  });

  it('validateSystemConfiguration rejects test key in production environment', () => {
    const res = validateSystemConfiguration({
      MONGO_URI: 'mongodb://localhost/ekdujekeliye',
      DATABASE_ENV: 'production',
      DATABASE_NAME: 'ekdujekeliye',
      APP_ENV: 'production',
      RAZORPAY_KEY_ID: 'rzp_test_invalid_for_prod',
      RAZORPAY_KEY_SECRET: 'secret123',
      ADMIN_PASSWORD: 'admin_pass_secure',
      SUPER_ADMIN_PASSWORD: 'super_pass_secure',
      ALLOWED_ORIGINS: ['https://ekdujekeliye.in']
    }, { isProduction: true });

    assert.strictEqual(res.valid, false);
    assert.strictEqual(res.errors.some(e => e.includes('Production environment requires live Razorpay key')), true);
  });

  it('validateSystemConfiguration rejects wildcard CORS in production', () => {
    const res = validateSystemConfiguration({
      MONGO_URI: 'mongodb://localhost/ekdujekeliye',
      DATABASE_ENV: 'production',
      DATABASE_NAME: 'ekdujekeliye',
      APP_ENV: 'production',
      RAZORPAY_KEY_ID: 'rzp_live_abc123',
      RAZORPAY_KEY_SECRET: 'live_secret_123',
      ADMIN_PASSWORD: 'admin_pass_secure',
      SUPER_ADMIN_PASSWORD: 'super_pass_secure',
      ALLOWED_ORIGINS: ['*']
    }, { isProduction: true });

    assert.strictEqual(res.valid, false);
    assert.strictEqual(res.errors.some(e => e.includes('Production CORS cannot use wildcard origin')), true);
  });

  it('validateSystemConfiguration succeeds with valid production parameters', () => {
    const res = validateSystemConfiguration({
      MONGO_URI: 'mongodb://localhost/ekdujekeliye',
      DATABASE_ENV: 'production',
      DATABASE_NAME: 'ekdujekeliye',
      APP_ENV: 'production',
      RAZORPAY_KEY_ID: 'rzp_live_abc123',
      RAZORPAY_KEY_SECRET: 'live_secret_123',
      RAZORPAY_WEBHOOK_SECRET: 'webhook_secret_123',
      ADMIN_PASSWORD: 'admin_pass_secure',
      SUPER_ADMIN_PASSWORD: 'super_pass_secure_different',
      ALLOWED_ORIGINS: ['https://ekdujekeliye.in', 'https://www.ekdujekeliye.in'],
      MEDIA_WRITE_PROVIDER: 'r2',
      R2_ACCESS_KEY_ID: 'r2_key',
      R2_SECRET_ACCESS_KEY: 'r2_sec',
      R2_ENDPOINT: 'https://r2.cloudflarestorage.com'
    }, { isProduction: true });

    assert.strictEqual(res.valid, true);
    assert.strictEqual(res.errors.length, 0);
  });

  it('validateSystemConfiguration succeeds with uppercase DATABASE_ENV (from env.js)', () => {
    const res = validateSystemConfiguration({
      MONGO_URI: 'mongodb://localhost/ekdujekeliye',
      DATABASE_ENV: 'PRODUCTION', // Uppercase as generated by env.js
      DATABASE_NAME: 'ekdujekeliye',
      APP_ENV: 'production',
      RAZORPAY_KEY_ID: 'rzp_live_abc123',
      RAZORPAY_KEY_SECRET: 'live_secret_123',
      RAZORPAY_WEBHOOK_SECRET: 'webhook_secret_123',
      ADMIN_PASSWORD: 'admin_pass_secure',
      SUPER_ADMIN_PASSWORD: 'super_pass_secure_different',
      ALLOWED_ORIGINS: ['https://ekdujekeliye.in', 'https://www.ekdujekeliye.in'],
      MEDIA_WRITE_PROVIDER: 'r2',
      R2_ACCESS_KEY_ID: 'r2_key',
      R2_SECRET_ACCESS_KEY: 'r2_sec',
      R2_ENDPOINT: 'https://r2.cloudflarestorage.com'
    }, { isProduction: true });

    assert.strictEqual(res.valid, true);
    assert.strictEqual(res.errors.length, 0);
  });

  it('validateSystemConfiguration fails closed in production if RAZORPAY_WEBHOOK_SECRET is missing', () => {
    const res = validateSystemConfiguration({
      MONGO_URI: 'mongodb://localhost/ekdujekeliye',
      DATABASE_ENV: 'production',
      DATABASE_NAME: 'ekdujekeliye',
      APP_ENV: 'production',
      RAZORPAY_KEY_ID: 'rzp_live_abc123',
      RAZORPAY_KEY_SECRET: 'live_secret_123',
      // RAZORPAY_WEBHOOK_SECRET intentionally omitted
      ADMIN_PASSWORD: 'admin_pass_secure',
      SUPER_ADMIN_PASSWORD: 'super_pass_secure_different',
      ALLOWED_ORIGINS: ['https://ekdujekeliye.in']
    }, { isProduction: true });

    assert.strictEqual(res.valid, false);
    assert.strictEqual(res.errors.some(e => e.includes('Production requires RAZORPAY_WEBHOOK_SECRET')), true);
  });

  it('validateSystemConfiguration fails closed in production if OCT25_RAZORPAY_WEBHOOK_SECRET is missing when October payments are configured', () => {
    const res = validateSystemConfiguration({
      MONGO_URI: 'mongodb://localhost/ekdujekeliye',
      DATABASE_ENV: 'production',
      DATABASE_NAME: 'ekdujekeliye',
      APP_ENV: 'production',
      RAZORPAY_KEY_ID: 'rzp_live_abc123',
      RAZORPAY_KEY_SECRET: 'live_secret_123',
      RAZORPAY_WEBHOOK_SECRET: 'webhook_secret_123',
      OCT25_RAZORPAY_KEY_ID: 'rzp_live_oct_123',
      OCT25_RAZORPAY_KEY_SECRET: 'live_oct_secret_123',
      // OCT25_RAZORPAY_WEBHOOK_SECRET intentionally omitted
      ADMIN_PASSWORD: 'admin_pass_secure',
      SUPER_ADMIN_PASSWORD: 'super_pass_secure_different',
      ALLOWED_ORIGINS: ['https://ekdujekeliye.in']
    }, { isProduction: true });

    assert.strictEqual(res.valid, false);
    assert.strictEqual(res.errors.some(e => e.includes('Production requires OCT25_RAZORPAY_WEBHOOK_SECRET')), true);
  });

  it('real exported env object explicitly includes OCT25_RAZORPAY_WEBHOOK_SECRET property', () => {
    assert.strictEqual(Object.prototype.hasOwnProperty.call(env, 'OCT25_RAZORPAY_WEBHOOK_SECRET'), true);
  });

  it('validateSystemConfiguration passes on production env shape when October keys and secret are present', () => {
    const prodConfigLikeEnv = {
      ...env,
      MONGO_URI: 'mongodb://localhost/ekdujekeliye',
      DATABASE_ENV: 'production',
      DATABASE_NAME: 'ekdujekeliye',
      APP_ENV: 'production',
      RAZORPAY_KEY_ID: 'rzp_live_abc123',
      RAZORPAY_KEY_SECRET: 'live_secret_123',
      RAZORPAY_WEBHOOK_SECRET: 'webhook_secret_123',
      OCT25_RAZORPAY_KEY_ID: 'rzp_live_oct_123',
      OCT25_RAZORPAY_KEY_SECRET: 'live_oct_secret_123',
      OCT25_RAZORPAY_WEBHOOK_SECRET: 'oct_webhook_secret_123',
      ADMIN_PASSWORD: 'admin_pass_secure',
      SUPER_ADMIN_PASSWORD: 'super_pass_secure_different',
      ALLOWED_ORIGINS: ['https://ekdujekeliye.in']
    };
    const res = validateSystemConfiguration(prodConfigLikeEnv, { isProduction: true });
    assert.strictEqual(res.valid, true);
    assert.strictEqual(res.errors.length, 0);
  });

  console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

runConfigAndSafetyTests();
