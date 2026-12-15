/**
 * Finance audit PDF — no database needed.
 * Builds the full and direct PDFs from a ledger summary (with Gujarati names and a long list
 * that spans pages) and checks they are real PDFs; writes them to tests/output for a visual check.
 */
import fs from 'fs';
import path from 'path';
import { buildFinanceAuditPdf, splitScriptRuns } from '../src/modules/finance/financeAuditPdf.service.js';

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };

const pageCount = (buf) => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const row = (i, methodKey, method, amount) => ({
  eventId: 'prog-test', inquiryId: `EK90-TS-${String(i).padStart(3, '0')}`,
  coupleName: i % 7 === 0 ? 'રમેશ & સીમા પટેલ' : `Husband ${i} & Wife ${i} Surname`,
  tier: i % 5 === 0 ? 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)' : 'Warm Hug',
  method, methodKey, utr: methodKey === 'razorpay' ? `pay_${i}ABCDEF` : `UTR${400000000000 + i}`,
  amount, paidAt: new Date(Date.UTC(2026, 11, 1, 10, i)).toISOString()
});

const verified = [];
for (let i = 1; i <= 90; i++) {
  verified.push(i % 3 === 0
    ? row(i, 'bank_of_baroda', 'Bank of Baroda Direct UPI / QR', 1499)
    : row(i, 'razorpay', 'Razorpay Payment Gateway', 1499));
}
const summary = {
  approvedCouples: 90, grossRevenue: 90 * 1499, pendingCouples: 4, pendingAmount: 5996, rejectedCount: 2,
  methods: {
    razorpay: { count: 60, amount: 60 * 1499, label: 'Razorpay Payment Gateway' },
    bank_of_baroda: { count: 30, amount: 30 * 1499, label: 'Bank of Baroda Direct UPI / QR' },
    cash: { count: 0, amount: 0, label: 'Team 100 Cash' }
  },
  tiers: [{ name: 'Warm Hug', approvedCount: 72, approvedAmount: 72 * 1499, pendingCount: 4, pendingAmount: 5996 },
    { name: 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)', approvedCount: 18, approvedAmount: 18 * 1499, pendingCount: 0, pendingAmount: 0 }],
  eventBreakdown: [
    { eventId: 'prog-test', name: 'Test Seminar', date: '2099-01-01', city: 'Rajkot', paidRegistrations: 90, grossRevenue: 90 * 1499, pendingRegistrations: 4 },
    { eventId: 'prog-other', name: 'Other Seminar', date: '2099-02-01', paidRegistrations: 0, grossRevenue: 0, pendingRegistrations: 0 }
  ],
  verifiedTransactions: verified,
  unmatchedStatementCredits: [{ bank: 'Bank of Baroda', date: '2026-12-01', utr: 'UTR999', payer: 'Unknown Payer', amount: 1499 }]
};

async function run() {
  const runs = splitScriptRuns('Ramesh & રમેશ ₹1,499');
  check(runs.length === 5 && runs[1].gu && !runs[2].gu && runs[3].text === '₹' && runs[3].gu && !runs[4].gu,
    'Mixed text splits into Latin / Gujarati runs, ₹ uses the Gujarati font');

  const full = await buildFinanceAuditPdf(summary, { scopeLabel: 'Test Seminar · 2099-01-01 · Rajkot', generatedBy: 'test' });
  const direct = await buildFinanceAuditPdf(summary, { directOnly: true, scopeLabel: 'Test Seminar', generatedBy: 'test' });

  check(full.subarray(0, 5).toString() === '%PDF-', 'Full audit is a PDF');
  check(direct.subarray(0, 5).toString() === '%PDF-', 'Direct audit is a PDF');
  check(pageCount(full) >= 3, `90 paid couples run over several pages (full: ${pageCount(full)} pages)`);
  check(pageCount(direct) < pageCount(full), `Direct PDF leaves Razorpay rows out (direct ${pageCount(direct)} < full ${pageCount(full)} pages)`);

  const empty = await buildFinanceAuditPdf({ methods: {}, verifiedTransactions: [] }, { scopeLabel: 'Empty' });
  check(empty.subarray(0, 5).toString() === '%PDF-' && pageCount(empty) === 1, 'An event with no payments still gives a one-page PDF');

  const out = path.resolve('tests/output');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'finance_audit_full.pdf'), full);
  fs.writeFileSync(path.join(out, 'finance_audit_direct.pdf'), direct);
  console.log(`\nWrote ${path.join(out, 'finance_audit_full.pdf')}`);
  console.log(`\nFinance audit PDF tests: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

run().catch((err) => { console.error(err); process.exit(1); });
