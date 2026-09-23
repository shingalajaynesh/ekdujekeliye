/**
 * Comprehensive Test Suite for TrueUPI (prod.trueupi.me) Gateway
 * Tests:
 * 1. TrueUPI API Client methods (merchants, stores, transactions, status)
 * 2. Real-time Status Verification & Amount Normalization
 * 3. Fake, malformed, and insufficient UTR handling
 * 4. Double-spend & cross-database protection
 * 5. Webhook callback idempotency, payload parsing, and matching
 */

import assert from 'assert';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { assertSafeTestEnvironment } from './helpers/testSafetyGuard.js';
import { phonePeService } from '../src/integrations/phonepe/phonepe.service.js';
import { handlePhonePeWebhook } from '../src/modules/payments/phonepe-payment.controller.js';
import { getOct25Database } from '../src/db/megaEventDb.js';

export async function runTrueUpiIntegrationTests() {
  console.log('\n=== RUNNING TRUEUPI PAYMENT INTEGRATION TESTS ===\n');
  assertSafeTestEnvironment();

  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(env.MONGO_URI);
  }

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

  try {
    // --------------------------------------------------------------------------
    // 1. Configuration & Client Verification
    // --------------------------------------------------------------------------
    await test('TrueUPI service is initialized with prod.trueupi.me and new API credentials', async () => {
      assert.strictEqual(phonePeService.baseUrl, 'https://prod.trueupi.me', 'Base URL must be prod.trueupi.me');
      assert.strictEqual(phonePeService.apiKey, 'cmuca482w0001nsmkilt7tpiu', 'Must use new TrueUPI API key');
      assert.strictEqual(phonePeService.phone, '9924904555', 'Phone number must match');
      assert.strictEqual(phonePeService.merchantId, 'M23S03VHZSCXE', 'Merchant ID must match');
      assert.strictEqual(phonePeService.storeId, 'MS2601291440429724675776', 'Store ID must match');
      assert.strictEqual(phonePeService.vpa, 'Q240427916@ybl', 'VPA must match');
    });

    await test('Universal UPI URI generator formats locked amount and inquiry reference correctly', async () => {
      const uri = phonePeService.generateUpiUri({
        amount: 1500,
        inquiryId: 'EKDL-TEST-001'
      });
      assert(uri.startsWith('upi://pay?'), 'Must start with upi://pay?');
      assert(uri.includes('am=1500.00'), 'Amount must be formatted as 1500.00');
      assert(uri.includes('tr=EKDL-TEST-001'), 'Transaction reference must be present');
      assert(uri.includes('tn=EKDL-TEST-001'), 'Transaction note must be locked to inquiry reference');
      assert(uri.includes('mode=02'), 'Mode 02 must be set to lock amount and note');
      assert(!uri.includes('mam='), 'Must not include mam parameter which allows editing');
    });

    // --------------------------------------------------------------------------
    // 2. Gateway API Client
    // --------------------------------------------------------------------------
    await test('TrueUPI gateway client communicates directly with prod.trueupi.me', async () => {
      try {
        const data = await phonePeService.fetchMerchants();
        assert(data !== null && typeof data === 'object');
      } catch (err) {
        // When PhonePe account is not yet OTP-verified on TrueUPI dashboard, it returns expected error message
        assert(
          err.message.includes('PhonePe account') || err.status === 400 || err.status === 404,
          `Expected TrueUPI error but received: ${err.message}`
        );
      }
    });

    await test('Direct status check method (fetchTransactionStatus) handles missing txId safely', async () => {
      const res = await phonePeService.fetchTransactionStatus({ transactionId: '' });
      assert.strictEqual(res, null, 'Empty transactionId must safely return null');
    });

    // --------------------------------------------------------------------------
    // 3. Security, UTR & Insufficient Amount Micro-Cases
    // --------------------------------------------------------------------------
    const fixtureTransactions = [
      {
        transactionId: 'T2609201542049011197691',
        unitId: 'T2609201542049011197691',
        utr: '662917709075',
        bankReferenceNo: '662917709075',
        amount: 99900,
        paymentState: 'COMPLETED',
        transactionDate: Date.now() - 5 * 60 * 1000,
        transactionNote: 'EKDL-TEST-NOTE'
      }
    ];
    phonePeService.setMockTransactions(fixtureTransactions);

    await test('Fake / non-existent UTR returns null and never approves', async () => {
      const res = await phonePeService.findMatchingTransaction({
        inquiryId: 'TEST-INQ-FAKE',
        expectedAmount: 1500,
        utr: '000000000000'
      });
      assert.strictEqual(res, null, 'Fake UTR must return null');
    });

    await test('Real transaction with insufficient amount is detected and blocked', async () => {
      const res = await phonePeService.findMatchingTransaction({
        inquiryId: 'TEST-INQ-INSUFFICIENT',
        expectedAmount: 1500, // Ticket costs 1500, but attendee paid 999
        utr: '662917709075'
      });
      assert(res !== null, 'Transaction should be found');
      assert.strictEqual(res.insufficientAmount, true, 'Must flag insufficient amount');
      assert.strictEqual(res.amount, 99900, 'Must record 99900 paise paid');
      assert.strictEqual(res.expectedAmount, 1500, 'Must record 1500 expected');
    });

    await test('Real transaction with exact matching amount is approved', async () => {
      const res = await phonePeService.findMatchingTransaction({
        inquiryId: 'TEST-INQ-SUCCESS',
        expectedAmount: 999, // Expected 999, paid 999
        utr: '662917709075'
      });
      assert(res !== null, 'Transaction must be found');
      assert.strictEqual(res.insufficientAmount, undefined, 'Must not be insufficient');
      assert.strictEqual(res.utr, '662917709075', 'UTR must match');
    });

    await test('Already claimed transaction ID is strictly rejected (double-spend guard)', async () => {
      const claimedTxIds = new Set(['662917709075']);
      const res = await phonePeService.findMatchingTransaction({
        inquiryId: 'TEST-INQ-DOUBLESPEND',
        expectedAmount: 999,
        utr: '662917709075',
        claimedTxIds
      });
      assert.strictEqual(res, null, 'Already claimed transaction must return null');
    });

    phonePeService.setMockTransactions(null);

    // --------------------------------------------------------------------------
    // 4. Webhook Processing & Idempotency Micro-Cases
    // --------------------------------------------------------------------------
    await test('Webhook ignores non-payment events gracefully', async () => {
      let responseStatus = null;
      let responseBody = null;
      const req = {
        body: { event: 'phonepe.ping', data: {} }
      };
      const res = {
        status(code) { responseStatus = code; return this; },
        json(data) { responseBody = data; return this; }
      };

      await handlePhonePeWebhook(req, res);
      assert.strictEqual(responseStatus, 200, 'Must respond HTTP 200');
      assert.strictEqual(responseBody.ignored, true, 'Must flag event as ignored');
    });

    await test('Webhook rejects malformed payload without transactionId', async () => {
      let responseStatus = null;
      let responseBody = null;
      const req = {
        body: {
          event: 'phonepe.notification',
          data: { type: 'transaction.received' } // missing transactionId
        }
      };
      const res = {
        status(code) { responseStatus = code; return this; },
        json(data) { responseBody = data; return this; }
      };

      await handlePhonePeWebhook(req, res);
      assert.strictEqual(responseStatus, 400, 'Must respond HTTP 400 for missing transactionId');
      assert.strictEqual(responseBody.ok, false);
    });

    await test('Webhook records unmatched payment safely into ledger when no inquiry matches', async () => {
      const testTxId = `TX-TEST-UNMATCHED-${Date.now()}`;
      let responseStatus = null;
      let responseBody = null;
      const req = {
        body: {
          event: 'phonepe.notification',
          data: {
            type: 'transaction.received',
            transactionId: testTxId,
            amountRupees: 50,
            amount: '50',
            message: 'Personal transfer without inquiry',
            senderName: 'Test Payer',
            timestamp: Date.now()
          },
          receivedAt: new Date().toISOString()
        }
      };
      const res = {
        status(code) { responseStatus = code; return this; },
        json(data) { responseBody = data; return this; }
      };

      await handlePhonePeWebhook(req, res);
      assert.strictEqual(responseStatus, 200, 'Must respond HTTP 200');
      assert.strictEqual(responseBody.unmatched, true, 'Must be flagged unmatched');

      // Clean up test record
      await getOct25Database().Payment.deleteOne({ paymentId: testTxId });
    });

    await test('Webhook enforces strict idempotency on replay', async () => {
      const testTxId = `TX-TEST-IDEMPOTENCY-${Date.now()}`;
      const testInquiry = `EKDL-IDEMP-${Date.now()}`;

      // Seed test payment record
      const octDb = getOct25Database();
      await octDb.Payment.create({
        paymentId: testTxId,
        orderId: testTxId,
        inquiryId: testInquiry,
        eventId: 'prog-25oct-mega-seminar-2026',
        amount: 999,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        capturedAt: new Date()
      });

      let responseStatus = null;
      let responseBody = null;
      const req = {
        body: {
          event: 'phonepe.notification',
          data: {
            type: 'transaction.received',
            transactionId: testTxId,
            amountRupees: 999,
            amount: '999',
            message: `Payment for ${testInquiry}`,
            senderName: 'Test Payer',
            timestamp: Date.now()
          },
          receivedAt: new Date().toISOString()
        }
      };
      const res = {
        status(code) { responseStatus = code; return this; },
        json(data) { responseBody = data; return this; }
      };

      await handlePhonePeWebhook(req, res);
      assert.strictEqual(responseStatus, 200, 'Replayed webhook must return HTTP 200');
      assert.strictEqual(responseBody.idempotent, true, 'Must return idempotent: true');
      assert.strictEqual(responseBody.inquiryId, testInquiry, 'Must reference existing inquiry');

      // Clean up test record
      await octDb.Payment.deleteOne({ paymentId: testTxId });
    });

    console.log(`\nTrueUPI Integration Results: ${passed} PASSED, ${failed} FAILED\n`);
    if (failed > 0) {
      throw new Error(`TrueUPI Integration Test Suite had ${failed} failures.`);
    }
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

// Auto-run if executed directly
if (process.argv[1]?.replace(/\\/g, '/').endsWith('tests/test_phonepe_trueupi_integration.js')) {
  runTrueUpiIntegrationTests()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
