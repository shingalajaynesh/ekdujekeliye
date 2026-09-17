/**
 * Phase 0 Test Suite: Cross-Database Fail-Closed Transaction Readiness Gate
 */

import assert from 'assert';
import { TransactionReadinessPolicy } from '../src/policies/transactionReadiness.policy.js';

function runCrossDatabaseFailClosedTests() {
  console.log('=== RUNNING PHASE 0: CROSS-DATABASE FAIL-CLOSED TESTS ===\n');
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

  it('fails closed for registration intake when event targets a disconnected separate database', () => {
    const oct25Event = {
      id: 'mega-couple-seminar-25-october-2026',
      slug: 'couple-seminar-25-october-2026',
      targetDatabase: 'ekdujekeliye_oct25',
      hasZones: true,
      status: 'upcoming',
      isRegistrationOpen: true,
      isPaymentEnabled: true
    };

    assert.throws(
      () => TransactionReadinessPolicy.assertRegistrationReady(oct25Event),
      (err) => {
        assert.strictEqual(err.status, 503);
        assert.strictEqual(err.code, 'TRANSACTION_PIPELINE_NOT_READY');
        // Critical: User-facing error must NEVER expose internal database name
        assert.strictEqual(err.message.includes('ekdujekeliye_oct25'), false);
        assert.strictEqual(err.message.includes('Cluster0'), false);
        assert.strictEqual(err.message.includes('unavailable'), true);
        return true;
      }
    );
  });

  it('fails closed for payment order creation when event targets a disconnected separate database', () => {
    const oct25Event = {
      id: 'mega-couple-seminar-25-october-2026',
      slug: 'couple-seminar-25-october-2026',
      targetDatabase: 'ekdujekeliye_oct25',
      hasZones: true,
      status: 'upcoming',
      isRegistrationOpen: true,
      isPaymentEnabled: true
    };

    assert.throws(
      () => TransactionReadinessPolicy.assertPaymentReady(oct25Event),
      (err) => {
        assert.strictEqual(err.status, 503);
        assert.strictEqual(err.message.includes('unavailable'), true);
        return true;
      }
    );
  });

  it('allows registration for valid primary database event', () => {
    const primaryEvent = {
      id: 'prog-bhavnagar-2026',
      slug: 'bhavnagar-seminar',
      targetDatabase: 'primary',
      status: 'upcoming',
      isRegistrationOpen: true,
      isPaymentEnabled: true
    };

    const isReady = TransactionReadinessPolicy.assertRegistrationReady(primaryEvent);
    assert.strictEqual(isReady, true);
  });

  it('rejects registration when event is registration_closed', () => {
    const closedEvent = {
      id: 'prog-bhavnagar-2026',
      status: 'registration_closed',
      isRegistrationOpen: false
    };

    assert.throws(
      () => TransactionReadinessPolicy.assertRegistrationReady(closedEvent),
      /Registrations for this seminar date are currently closed/
    );
  });

  it('rejects registration when event is completed', () => {
    const completedEvent = {
      id: 'prog-past-2026',
      status: 'completed',
      isRegistrationOpen: true
    };

    assert.throws(
      () => TransactionReadinessPolicy.assertRegistrationReady(completedEvent),
      /This seminar has already concluded/
    );
  });

  it('rejects payment order when event is in early registration mode', () => {
    const earlyEvent = {
      id: 'prog-early-2026',
      status: 'upcoming',
      isRegistrationOpen: true,
      earlyRegistrationMode: true,
      isPaymentEnabled: false
    };

    assert.throws(
      () => TransactionReadinessPolicy.assertPaymentReady(earlyEvent),
      /Online payment for this event is not open yet/
    );
  });

  console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

runCrossDatabaseFailClosedTests();
