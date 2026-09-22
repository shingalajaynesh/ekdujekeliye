import assert from 'assert';
import { phonePeService } from '../src/integrations/phonepe/phonepe.service.js';

console.log('================================================================');
console.log('  TRUEUPI END-TO-END AUTOMATIC PAYMENT WORKFLOW SIMULATION');
console.log('================================================================\n');

async function runDemo() {
  // --------------------------------------------------------------------------
  // Scenario 1: Attendee pays via PhonePe / BHIM App (Note contains Inquiry ID)
  // --------------------------------------------------------------------------
  console.log('--- SCENARIO 1: PhonePe / BHIM App (App preserves custom note) ---');
  phonePeService.setMockTransactions([
    {
      transactionId: 'T260922001',
      unitId: 'T260922001',
      utr: '662917700001',
      amount: 150000, // ₹1,500
      paymentState: 'COMPLETED',
      transactionDate: Date.now() - 30 * 1000,
      transactionNote: 'EKDL-SEMINAR-201' // PhonePe kept the inquiry ID in note
    }
  ]);

  const match1 = await phonePeService.findMatchingTransaction({
    inquiryId: 'EKDL-SEMINAR-201',
    expectedAmount: 1500
  });

  console.log('Attendee Inquiry: EKDL-SEMINAR-201 | Expected: ₹1,500');
  console.log('Gateway Bank Record: ₹1,500 | Note: "EKDL-SEMINAR-201"');
  console.log('Result:', match1 ? '✅ AUTOMATICALLY MATCHED VIA NOTE (Pass 2)' : '❌ Failed');
  assert(match1 && match1.utr === '662917700001');

  // --------------------------------------------------------------------------
  // Scenario 2: Attendee pays via Google Pay (GPay strips note or puts "UPI")
  // --------------------------------------------------------------------------
  console.log('\n--- SCENARIO 2: Google Pay (GPay strips note / leaves blank) ---');
  const paymentTime = Date.now() - 45 * 1000;
  phonePeService.setMockTransactions([
    {
      transactionId: 'T260922002',
      unitId: 'T260922002',
      utr: '662917700002',
      amount: 250000, // ₹2,500
      paymentState: 'COMPLETED',
      transactionDate: paymentTime,
      transactionNote: 'UPI' // GPay strips custom notes and puts "UPI"
    }
  ]);

  const match2 = await phonePeService.findMatchingTransaction({
    inquiryId: 'EKDL-SEMINAR-202',
    expectedAmount: 2500,
    minTimestamp: paymentTime - 10000
  });

  console.log('Attendee Inquiry: EKDL-SEMINAR-202 | Expected: ₹2,500');
  console.log('Gateway Bank Record: ₹2,500 | Note: "UPI" (Google Pay generic note)');
  console.log('Result:', match2 ? '✅ SMART AUTO-MATCHED FOR GPAY (Pass 3 within 30 min window)' : '❌ Failed');
  assert(match2 && match2.utr === '662917700002');

  // --------------------------------------------------------------------------
  // Scenario 3: Attendee enters 12-digit UTR manually in the box
  // --------------------------------------------------------------------------
  console.log('\n--- SCENARIO 3: Attendee enters 12-digit UTR manually ---');
  phonePeService.setMockTransactions([
    {
      transactionId: 'T260922003',
      unitId: 'T260922003',
      utr: '662917700003',
      amount: 99900, // ₹999
      paymentState: 'COMPLETED',
      transactionDate: Date.now() - 10 * 1000,
      transactionNote: 'EKDL-SEMINAR-203'
    }
  ]);

  const match3 = await phonePeService.findMatchingTransaction({
    inquiryId: 'EKDL-SEMINAR-203',
    expectedAmount: 999,
    utr: '662917700003'
  });

  console.log('Entered UTR: 662917700003');
  console.log('Result:', match3 ? '✅ STRICT UTR MATCHED & VERIFIED (Pass 1)' : '❌ Failed');
  assert(match3 && match3.utr === '662917700003');

  // --------------------------------------------------------------------------
  // Scenario 4: Attendee tries Double-Spend (reuses an already claimed UTR)
  // --------------------------------------------------------------------------
  console.log('\n--- SCENARIO 4: Double-Spend Attack (Attendee reuses claimed UTR) ---');
  const claimedSet = new Set(['662917700003', 'T260922003']);
  const match4 = await phonePeService.findMatchingTransaction({
    inquiryId: 'EKDL-FRAUD-ATTEMPT',
    expectedAmount: 999,
    utr: '662917700003',
    claimedTxIds: claimedSet
  });

  console.log('Attacker tries to claim already used UTR: 662917700003');
  console.log('Result:', match4 === null ? '🛡️ BLOCKED & REJECTED: Double-spend strictly prevented' : '❌ Failed');
  assert(match4 === null);

  // --------------------------------------------------------------------------
  // Scenario 5: Insufficient Amount (Attendee pays less than ticket price)
  // --------------------------------------------------------------------------
  console.log('\n--- SCENARIO 5: Insufficient Amount (Attendee pays ₹500 for ₹1,500 pass) ---');
  phonePeService.setMockTransactions([
    {
      transactionId: 'T260922005',
      unitId: 'T260922005',
      utr: '662917700005',
      amount: 50000, // Only ₹500 paid
      paymentState: 'COMPLETED',
      transactionDate: Date.now() - 5 * 1000,
      transactionNote: 'EKDL-SEMINAR-205'
    }
  ]);

  const match5 = await phonePeService.findMatchingTransaction({
    inquiryId: 'EKDL-SEMINAR-205',
    expectedAmount: 1500,
    utr: '662917700005'
  });

  console.log('Ticket Cost: ₹1,500 | Attendee Paid: ₹500');
  console.log('Result:', match5?.insufficientAmount ? '🛡️ BLOCKED: Flagged insufficientAmount (requires ₹1,500)' : '❌ Failed');
  assert(match5 && match5.insufficientAmount === true);

  // Clean up
  phonePeService.setMockTransactions(null);
  console.log('\n================================================================');
  console.log('  ALL SCENARIOS PASSED WITH ZERO ERRORS');
  console.log('================================================================\n');
}

runDemo().catch((e) => {
  console.error(e);
  process.exit(1);
});
