import { extractDatabaseName } from '../../src/config/env.js';

const DISALLOWED_TEST_DATABASES = [
  'ekdujekeliye',
  'ekdujekeliye_oct25',
  'production',
  'prod',
  'live'
];

/**
 * Validates that the current database connection and environment are strictly safe
 * for test execution and prevents any destructive operation on production-like databases.
 * 
 * @param {Object} options
 * @param {string} [options.uri] - MongoDB connection URI to inspect
 * @param {string} [options.databaseName] - Database name to inspect
 * @param {boolean} [options.requireSafeFlag=false] - Whether explicit test mutation variable is required
 * @returns {boolean} True if environment is verified disposable test
 * @throws {Error} If environment fails safety verification
 */
export function assertSafeTestEnvironment({ uri, databaseName, requireSafeFlag = false } = {}) {
  const resolvedDbName = (databaseName || extractDatabaseName(uri || process.env.MONGO_URI || '') || '').toLowerCase().trim();

  if (!resolvedDbName) {
    throw new Error('[TEST SAFETY VIOLATION] Target database name could not be resolved. Refusing test execution.');
  }

  // 1. Block known production database names
  for (const forbidden of DISALLOWED_TEST_DATABASES) {
    if (resolvedDbName === forbidden || resolvedDbName.startsWith(`${forbidden}_`)) {
      if (!resolvedDbName.includes('test')) {
        throw new Error(
          `[CRITICAL TEST SAFETY VIOLATION] Refusing to run tests against production-like database '${resolvedDbName}'. Tests must use a dedicated test database (e.g. 'ekdujekeliye_test').`
        );
      }
    }
  }

  // 2. Require test suffix or prefix
  const isDedicatedTestDb = resolvedDbName.endsWith('_test') || resolvedDbName.includes('test') || resolvedDbName.includes('disposable');
  if (!isDedicatedTestDb) {
    throw new Error(
      `[TEST SAFETY VIOLATION] Database '${resolvedDbName}' does not appear to be a dedicated test database (must include 'test').`
    );
  }

  // 3. Environment check
  const appEnv = (process.env.APP_ENV || process.env.NODE_ENV || '').toLowerCase();
  if (appEnv === 'production') {
    throw new Error('[TEST SAFETY VIOLATION] Refusing to run tests in production environment (APP_ENV=production).');
  }

  // 4. Require explicit test safety variable if mutating operations are planned
  if (requireSafeFlag && process.env.ALLOW_TEST_MUTATION !== 'true' && process.env.EDKL_TEST_RUN !== 'true') {
    throw new Error(
      '[TEST SAFETY VIOLATION] Destructive test operations require EDKL_TEST_RUN=true or ALLOW_TEST_MUTATION=true.'
    );
  }

  return true;
}

/**
 * Creates a unique test-run identifier to isolate created documents
 * and prevent broad, un-scoped collection deletes.
 */
export function createTestRunContext(prefix = 'TESTRUN') {
  const runId = `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  return {
    runId,
    tag: `[${runId}]`,
    scopeQuery: (field = 'testRunId') => ({ [field]: runId })
  };
}
