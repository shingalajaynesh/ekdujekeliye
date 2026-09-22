/**
 * PhonePe UTR Verification & Security Test Suite (TrueUPI Model)
 * Validates that:
 * 1. Fake/random UTR numbers are rejected (returns null)
 * 2. Real UTR with insufficient amount is detected and blocked
 * 3. Real UTR with matching amount is verified and accepted
 * 4. Pass 3 fallback is never triggered when a user provides a specific UTR
 * 5. Already claimed transaction IDs are excluded (double-spend protection)
 */

import assert from 'assert';
import { phonePeService } from '../src/integrations/phonepe/phonepe.service.js';

export async function runPhonePeUtrVerificationTests() {
  console.log('\n=== RUNNING PHONEPE UTR VERIFICATION & SECURITY TESTS ===\n');
  let passed = 0;
  let failed = 0;

  async function test(desc, fn) {
    try {
      await fn();
      console.log(`  ✓ ${desc}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${desc}`);
      console.error(`    ${err.message}`);
      failed++;
    }
  }

  // Hermetic test fixture transactions
  const fixtureTransactions = [
    {
      transactionId: 'T2609201542049011197691',
      unitId: 'T2609201542049011197691',
      utr: '662917709075',
      bankReferenceNo: '662917709075',
      customerReferenceId: '662917709075',
      amount: 99900,
      paymentState: 'COMPLETED',
      transactionDate: Date.now() - 5 * 60 * 1000,
      transactionNote: 'EKDL-TEST-NOTE'
    }
  ];

  phonePeService.setMockTransactions(fixtureTransactions);

  try {
    // Test 1: Random/Fake UTR returns null
    await test('Fake / random UTR returns null (never auto-approves non-existent payments)', async () => {
      const res = await phonePeService.findMatchingTransaction({
        inquiryId: 'TEST-SECURITY-INQ',
        expectedAmount: 1500,
        utr: '999999999999'
      });
      assert.strictEqual(res, null, 'Fake UTR must return null');
    });

    // Test 2: Another non-numeric / malformed fake UTR returns null
    await test('Malformed fake UTR returns null', async () => {
      const res = await phonePeService.findMatchingTransaction({
        inquiryId: 'TEST-SECURITY-INQ',
        expectedAmount: 1500,
        utr: 'FAKEUTR12345'
      });
      assert.strictEqual(res, null, 'Malformed fake UTR must return null');
    });

    // Test 3: Insufficient amount detection
    await test('Real transaction with lower amount than expected is flagged as insufficientAmount', async () => {
      const res = await phonePeService.findMatchingTransaction({
        inquiryId: 'TEST-SECURITY-INQ',
        expectedAmount: 1500,
        utr: '662917709075'
      });
      assert(res !== null, 'Transaction should be found');
      assert.strictEqual(res.insufficientAmount, true, 'Must flag insufficient amount');
      assert.strictEqual(res.amount, 99900, 'Must reflect 99900 paise paid');
    });

    // Test 4: Real transaction with exact or higher amount is approved
    await test('Real transaction with matching amount is successfully matched', async () => {
      const res = await phonePeService.findMatchingTransaction({
        inquiryId: 'TEST-SECURITY-INQ',
        expectedAmount: 999,
        utr: '662917709075'
      });
      assert(res !== null, 'Transaction should be matched');
      assert.strictEqual(res.insufficientAmount, undefined, 'Must not be flagged as insufficient');
      assert.strictEqual(res.utr, '662917709075', 'Matched UTR must equal requested UTR');
    });

    // Test 5: Double-spend / already claimed UTR is excluded
    await test('Claimed transaction ID is rejected even if UTR exists', async () => {
      const claimedTxIds = new Set(['662917709075', 'T2609201542049011197691']);
      const res = await phonePeService.findMatchingTransaction({
        inquiryId: 'TEST-SECURITY-INQ',
        expectedAmount: 999,
        utr: '662917709075',
        claimedTxIds
      });
      assert.strictEqual(res, null, 'Already claimed transaction must return null');
    });

    console.log(`\nPhonePe UTR Security Results: ${passed} PASSED, ${failed} FAILED\n`);
    if (failed > 0) {
      throw new Error(`PhonePe UTR Security Test Suite had ${failed} failures.`);
    }
  } finally {
    phonePeService.setMockTransactions(null);
  }
}

// Auto-run if executed directly
if (process.argv[1]?.replace(/\\/g, '/').endsWith('tests/test_phonepe_utr_verification.js')) {
  runPhonePeUtrVerificationTests()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    });
}
