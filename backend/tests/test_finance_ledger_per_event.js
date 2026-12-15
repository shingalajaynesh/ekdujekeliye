/**
 * Finance Ledger — test DB only.
 * Every event in scope is counted (not only 25 Oct), each event row carries its own totals,
 * inquiry leads are not counted as rejected, and a recorded Rs 0 (free seat) stays Rs 0.
 */
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Registration } from '../src/models/Registration.js';
import { Event } from '../src/models/Event.js';
import { financeService, clearFinanceCache } from '../src/modules/finance/finance.service.js';
import { downloadAuditPdf } from '../src/modules/finance/finance.controller.js';

/** Minimal Express-like response that records status, headers and the body. */
const mockRes = () => {
  const res = { statusCode: 200, headers: {}, body: null, locals: {} };
  res.status = (c) => { res.statusCode = c; return res; };
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.getHeader = (k) => res.headers[k.toLowerCase()];
  res.json = (b) => { res.body = b; return res; };
  res.send = (b) => { res.body = b; return res; };
  res.on = () => res;
  return res;
};

if (env.APP_ENV === 'production') {
  console.error('Refusing to run finance tests against production.');
  process.exit(1);
}

let passed = 0;
let failed = 0;
const check = (ok, msg) => { if (ok) { passed++; console.log(`  ✅ ${msg}`); } else { failed++; console.error(`  ❌ FAIL: ${msg}`); } };

const RUN = `FIN_TEST_${Date.now()}`;
const EV_A = `prog-fin-a-${Date.now()}`;
const EV_B = `prog-fin-b-${Date.now()}`;
let n = 0;
const reg = (programId, overrides) => {
  n += 1;
  return {
    inquiryId: `EK94-INQ-${n}-${RUN.slice(-5)}`,
    husbandName: 'F', wifeName: 'L', surname: `S${n}`,
    phoneNumber: `92000${String(n).padStart(5, '0')}`,
    programId, testRunId: RUN, ...overrides
  };
};

async function run() {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  if (!/test/i.test(mongoose.connection.db.databaseName)) throw new Error('Refusing to run on a non-test database');

  await Event.collection.insertMany([
    { id: EV_A, name: 'Finance Test A', date: '2099-01-01', city: 'Rajkot', price: 1000, status: 'upcoming', testRunId: RUN },
    { id: EV_B, name: 'Finance Test B', date: '2099-02-01', price: 1500, status: 'upcoming', testRunId: RUN }
  ]);
  const paid = (amount, extra = {}) => ({ status: 'approved', payment: { status: 'captured', amount, provider: 'razorpay', paymentId: `pay_${n}` }, ...extra });
  await Registration.insertMany([
    reg(EV_A, paid(1000)),
    reg(EV_A, paid(1000)),
    reg(EV_A, paid(0, { freeSeatType: 'GUEST', zonePrice: 1000 })),       // free seat: Rs 0, not Rs 1000
    reg(EV_A, { status: 'pending', zonePrice: 1000 }),
    reg(EV_A, { status: 'inquiry' }),                                      // lead: not rejected
    reg(EV_A, { status: 'rejected', zonePrice: 1000 }),
    reg(EV_B, paid(1500)),
    reg(EV_B, { status: 'approved', zonePrice: 1500 })                     // nothing recorded: tier price
  ]);

  try {
    clearFinanceCache();
    const a = await financeService.getFinancialOverview(EV_A);
    check(a.approvedCouples === 3, `Event A paid couples = 3 (got ${a.approvedCouples})`);
    check(a.grossRevenue === 2000, `Event A revenue = Rs 2000, free seat counted as Rs 0 (got ${a.grossRevenue})`);
    check(a.pendingCouples === 1 && a.pendingAmount === 1000, `Event A pending = 1 / Rs 1000 (got ${a.pendingCouples} / ${a.pendingAmount})`);
    check(a.rejectedCount === 1, `Event A rejected = 1, inquiry lead not counted as rejected (got ${a.rejectedCount})`);
    check(a.inquiryCount === 1, `Event A inquiry leads = 1 (got ${a.inquiryCount})`);
    check(a.eventBreakdown.length === 1 && a.eventBreakdown[0].name === 'Finance Test A' && a.eventBreakdown[0].city === 'Rajkot',
      'Event A breakdown row uses the event name and city');
    check(a.verifiedTransactions.every((t) => t.eventId === EV_A), 'Event A ledger rows belong to event A only');

    const b = await financeService.getFinancialOverview(EV_B);
    check(b.grossRevenue === 3000, `Event B revenue = Rs 3000, unrecorded amount uses tier price (got ${b.grossRevenue})`);
    check(b.eventBreakdown[0].city === '', 'Event without a city shows no invented city');

    clearFinanceCache();
    const all = await financeService.getFinancialOverview('all', [EV_A, EV_B]);
    const rowA = all.eventBreakdown.find((r) => r.eventId === EV_A);
    const rowB = all.eventBreakdown.find((r) => r.eventId === EV_B);
    check(rowA?.grossRevenue === 2000 && rowB?.grossRevenue === 3000, `All-events rows carry their own totals (A ${rowA?.grossRevenue}, B ${rowB?.grossRevenue})`);
    check(all.grossRevenue === 5000 && all.approvedCouples === 5, `All-events total = Rs 5000 from 5 couples (got ${all.grossRevenue} / ${all.approvedCouples})`);
    check(!all.eventBreakdown.some((r) => r.eventId === 'prog-25oct-mega-seminar-2026'), 'Scoped admin does not see the 25 Oct event');

    // Audit PDF download: built live, scoped to the caller's events.
    const admin = { role: 'EVENT_ADMIN', assignedEvents: [EV_A], name: 'Finance Tester' };
    const okRes = mockRes();
    await downloadAuditPdf({ query: { programId: EV_A, type: 'direct' }, path: '/audit-pdf', user: admin, headers: {}, ip: '127.0.0.1', get: () => '' }, okRes);
    check(okRes.statusCode === 200 && Buffer.isBuffer(okRes.body) && okRes.body.subarray(0, 5).toString() === '%PDF-',
      `Audit PDF for an assigned event is built live (status ${okRes.statusCode})`);
    check(String(okRes.headers['content-disposition'] || '').includes(`${EV_A}_Direct_`), 'PDF file name names the event and the direct scope');
    const denied = mockRes();
    await downloadAuditPdf({ query: { programId: EV_B }, path: '/audit-pdf', user: admin, headers: {}, ip: '127.0.0.1', get: () => '' }, denied);
    check(denied.statusCode === 403, `Audit PDF for an event outside the admin's access is refused (status ${denied.statusCode})`);
  } finally {
    await Registration.deleteMany({ testRunId: RUN });
    await Event.collection.deleteMany({ testRunId: RUN });
    await mongoose.disconnect();
  }
  console.log(`\nFinance ledger tests: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

run().catch(async (err) => { console.error(err); await mongoose.disconnect().catch(() => {}); process.exit(1); });
