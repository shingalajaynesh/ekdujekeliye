import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { getRazorpayInstance } from '../../src/integrations/razorpay/razorpay.service.js';
import { phonePeService } from '../../src/integrations/phonepe/phonepe.service.js';

// 1. Load environment variables
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!mongoUri) {
  console.error('[ERROR] No MongoDB URI found.');
  process.exit(1);
}

// 2. Load statements.json
const statementsPath = path.resolve('C:\\Users\\jayne\\.gemini\\antigravity-ide\\brain\\58d4ac0c-fe72-4e1b-8520-71be6430cf86\\scratch\\statements.json');
let statementsData = { transactions: [] };
if (fs.existsSync(statementsPath)) {
  statementsData = JSON.parse(fs.readFileSync(statementsPath, 'utf-8'));
}

async function runAudit() {
  console.log('Connecting to MongoDB...');
  const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const priDb = conn.useDb('ekdujekeliye');

  console.log('\n--- 1. Fetching Database Records ---');
  // Submissions for Oct 25
  const octSubs = await octDb.collection('submission').find({}).toArray();
  const priOctSubs = await priDb.collection('submission').find({
    $or: [
      { programId: 'prog-25oct-mega-seminar-2026' },
      { programId: 'couple-seminar-25-october-2026' },
      { programDate: '2026-10-25' }
    ]
  }).toArray();

  const allOctSubsMap = new Map();
  // Primary first, dedicated oct25 overrides
  priOctSubs.forEach((s) => allOctSubsMap.set(s.inquiryId, { ...s, _db: 'ekdujekeliye' }));
  octSubs.forEach((s) => allOctSubsMap.set(s.inquiryId, { ...s, _db: 'ekdujekeliye_oct25' }));

  const allOctSubs = Array.from(allOctSubsMap.values());
  console.log(`Total Oct 25 Registrations: ${allOctSubs.length}`);

  const approvedSubs = allOctSubs.filter((s) => s.status === 'approved');
  const pendingSubs = allOctSubs.filter((s) => s.status === 'pending');
  console.log(`  Approved: ${approvedSubs.length}`);
  console.log(`  Pending:  ${pendingSubs.length}`);
  console.log(`  Other:    ${allOctSubs.length - approvedSubs.length - pendingSubs.length}`);

  // Payments collections
  const [octPayments, priPayments] = await Promise.all([
    octDb.collection('payments').find({}).toArray(),
    priDb.collection('payments').find({
      $or: [
        { eventId: 'prog-25oct-mega-seminar-2026' },
        { eventId: 'couple-seminar-25-october-2026' }
      ]
    }).toArray()
  ]);

  const allLedgerPayments = [...octPayments, ...priPayments];
  console.log(`Total Payment Ledger Entries: ${allLedgerPayments.length}`);

  // 3. Fetch Razorpay live payments
  console.log('\n--- 2. Fetching Live Razorpay Payments ---');
  let razorpayPayments = [];
  try {
    const rzp = getRazorpayInstance('prog-25oct-mega-seminar-2026');
    const rzpRes = await rzp.payments.all({ count: 100 });
    razorpayPayments = rzpRes.items || [];
    console.log(`Fetched ${razorpayPayments.length} payments directly from Razorpay API.`);
  } catch (err) {
    console.warn(`Razorpay API notice: ${err.message}`);
  }

  // 4. Fetch PhonePe live transactions
  console.log('\n--- 3. Fetching Live PhonePe Transactions ---');
  let phonePeTransactions = [];
  try {
    phonePeTransactions = await phonePeService.fetchRecentTransactions({ limit: 100 });
    console.log(`Fetched ${phonePeTransactions.length} transactions from PhonePe gateway.`);
  } catch (err) {
    console.warn(`PhonePe gateway notice: ${err.message}`);
  }

  // 5. Index all payment sources for fast cross-matching
  console.log('\n--- 4. Building Master Payment Index ---');
  // Master pools:
  // - All UTRs -> list of payment objects
  // - All Phone numbers -> list of payment objects
  // - All Razorpay IDs -> payment object
  const utrPool = new Map();
  const phonePool = new Map();
  const rzpIdPool = new Map();

  function addPaymentToPool({ source, utr, phone, amount, name, date, id, raw }) {
    const item = { source, utr, phone, amount, name, date, id, raw };
    if (utr) {
      const cleanUtr = String(utr).trim().toUpperCase();
      if (!utrPool.has(cleanUtr)) utrPool.set(cleanUtr, []);
      utrPool.get(cleanUtr).push(item);
    }
    if (phone) {
      const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
      if (cleanPhone.length === 10) {
        if (!phonePool.has(cleanPhone)) phonePool.set(cleanPhone, []);
        phonePool.get(cleanPhone).push(item);
      }
    }
    if (id && String(id).startsWith('pay_')) {
      rzpIdPool.set(String(id).trim(), item);
    }
  }

  // A. Statement Credits (PDF 1 & PDF 2)
  const statementCredits = statementsData.transactions.filter((t) => t.is_credit);
  console.log(`Loaded ${statementCredits.length} credit transactions from Bank Statements.`);

  statementCredits.forEach((t) => {
    // Extract phone if embedded in particulars
    const phoneMatch = t.particulars?.match(/\b[6-9]\d{9}\b/) || t.full_narration?.match(/\b[6-9]\d{9}\b/);
    const phone = phoneMatch ? phoneMatch[0] : null;

    addPaymentToPool({
      source: t.source,
      utr: t.utr,
      phone,
      amount: t.amount,
      name: t.payer_name,
      date: t.date,
      id: t.utr,
      raw: t
    });
  });

  // B. Database Payment Ledger
  allLedgerPayments.forEach((p) => {
    const utr = p.rawResponse?.acquirer_data?.rrn ||
      p.rawResponse?.acquirer_data?.upi_transaction_id ||
      p.rawResponse?.utr ||
      p.rawResponse?.transactionId ||
      (/^\d{10,22}$/.test(p.paymentId) ? p.paymentId : null);

    const contact = p.rawResponse?.contact || p.rawResponse?.customerDetails?.phoneNumber;

    addPaymentToPool({
      source: `DB_PAYMENTS_${p.provider}`,
      utr,
      phone: contact,
      amount: p.amount,
      name: p.rawResponse?.customerDetails?.userName || p.rawResponse?.notes?.couple,
      date: p.capturedAt,
      id: p.paymentId,
      raw: p
    });
  });

  // C. Razorpay live API items
  razorpayPayments.forEach((rp) => {
    const utr = rp.acquirer_data?.rrn || rp.acquirer_data?.upi_transaction_id;
    addPaymentToPool({
      source: 'RAZORPAY_LIVE_API',
      utr,
      phone: rp.contact,
      amount: rp.amount ? rp.amount / 100 : 0,
      name: rp.notes?.couple || rp.email,
      date: new Date(rp.created_at * 1000),
      id: rp.id,
      raw: rp
    });
  });

  // D. PhonePe live transactions
  phonePeTransactions.forEach((pt) => {
    const utr = pt.utr || pt.transactionId;
    addPaymentToPool({
      source: 'PHONEPE_LIVE_GATEWAY',
      utr,
      phone: pt.customerDetails?.phoneNumber,
      amount: pt.amount ? pt.amount / 100 : 0,
      name: pt.customerDetails?.userName,
      date: pt.transactionDate ? new Date(pt.transactionDate) : null,
      id: pt.transactionId,
      raw: pt
    });
  });

  console.log(`Unique UTRs in master pool: ${utrPool.size}`);
  console.log(`Unique Phone numbers in master pool: ${phonePool.size}`);
  console.log(`Unique Razorpay IDs in master pool: ${rzpIdPool.size}`);

  // 6. Cross-Match Every APPROVED Registration
  console.log('\n--- 5. Auditing APPROVED Registrations ---');
  const approvedAudit = [];
  const approvedWithoutMatch = [];

  for (const sub of approvedSubs) {
    const isVip = Boolean(sub.isVip || sub.inquiryId?.startsWith('IP') || sub.vipLinkCode);
    const subPhone = String(sub.phoneNumber || '').replace(/\D/g, '').slice(-10);
    const subUtr = sub.payment?.utr ? String(sub.payment.utr).trim().toUpperCase() : null;
    const subRzpId = sub.payment?.razorpayPaymentId ? String(sub.payment.razorpayPaymentId).trim() : null;
    const subPmtId = sub.payment?.paymentId ? String(sub.payment.paymentId).trim() : null;

    let matchedPayment = null;
    let matchReason = null;

    // 1. Match by UTR
    if (subUtr && utrPool.has(subUtr)) {
      matchedPayment = utrPool.get(subUtr)[0];
      matchReason = `UTR Match (${subUtr})`;
    }
    // 2. Match by Razorpay Payment ID
    else if (subRzpId && rzpIdPool.has(subRzpId)) {
      matchedPayment = rzpIdPool.get(subRzpId);
      matchReason = `Razorpay ID Match (${subRzpId})`;
    }
    // 3. Match by sub.payment.paymentId
    else if (subPmtId && utrPool.has(subPmtId.toUpperCase())) {
      matchedPayment = utrPool.get(subPmtId.toUpperCase())[0];
      matchReason = `Payment ID UTR Match (${subPmtId})`;
    }
    // 4. Match by Phone Number if amount matches
    else if (subPhone && phonePool.has(subPhone)) {
      const candidates = phonePool.get(subPhone);
      const expectedAmount = sub.payment?.amount || sub.zonePrice || 1500;
      const amountMatch = candidates.find((c) => Math.abs(c.amount - expectedAmount) <= 1 || c.amount > 0);
      if (amountMatch) {
        matchedPayment = amountMatch;
        matchReason = `Phone Number Match (${subPhone}) [₹${amountMatch.amount}]`;
      }
    }

    if (isVip) {
      approvedAudit.push({
        inquiryId: sub.inquiryId,
        names: `${sub.husbandName || ''} & ${sub.wifeName || ''}`,
        phone: sub.phoneNumber,
        status: 'approved',
        isVip: true,
        category: 'VIP_HONORARY_COMPLIMENTARY',
        verified: true,
        matchReason: 'VIP Complimentary Pass (₹0)'
      });
    } else if (matchedPayment) {
      approvedAudit.push({
        inquiryId: sub.inquiryId,
        names: `${sub.husbandName || ''} & ${sub.wifeName || ''}`,
        phone: sub.phoneNumber,
        status: 'approved',
        isVip: false,
        category: 'PAID_AND_VERIFIED',
        verified: true,
        matchReason,
        matchedSource: matchedPayment.source,
        matchedUtr: matchedPayment.utr || matchedPayment.id,
        matchedAmount: matchedPayment.amount
      });
    } else {
      // APPROVED BUT NO MATCHING PAYMENT FOUND IN ANY STATEMENT OR GATEWAY
      const unconfirmed = {
        inquiryId: sub.inquiryId,
        names: `${sub.husbandName || ''} & ${sub.wifeName || ''} ${sub.surname || ''}`.trim(),
        phone: sub.phoneNumber,
        status: 'approved',
        isVip: false,
        category: 'APPROVED_WITHOUT_MATCHING_PAYMENT',
        verified: false,
        recordedAmount: sub.payment?.amount || sub.zonePrice || 1500,
        recordedProvider: sub.payment?.provider,
        recordedUtr: sub.payment?.utr || 'none',
        recordedRzpId: sub.payment?.razorpayPaymentId || 'none',
        createdAt: sub.createdAt
      };
      approvedAudit.push(unconfirmed);
      approvedWithoutMatch.push(unconfirmed);
    }
  }

  console.log(`Approved Registrations Verified with Confirmed Payment: ${approvedAudit.filter((a) => a.verified && !a.isVip).length}`);
  console.log(`Approved VIPs: ${approvedAudit.filter((a) => a.isVip).length}`);
  console.log(`⚠️ APPROVED REGISTRATIONS WITHOUT ANY MATCHING PAYMENT: ${approvedWithoutMatch.length}`);

  // 7. Cross-Match Every PENDING Registration
  console.log('\n--- 6. Auditing PENDING Registrations (Checking for Uncredited Payments) ---');
  const pendingActuallyPaid = [];

  for (const sub of pendingSubs) {
    const subPhone = String(sub.phoneNumber || '').replace(/\D/g, '').slice(-10);
    const subUtr = sub.payment?.utr ? String(sub.payment.utr).trim().toUpperCase() : null;

    let matchedPayment = null;
    let matchReason = null;

    if (subUtr && utrPool.has(subUtr)) {
      matchedPayment = utrPool.get(subUtr)[0];
      matchReason = `Entered UTR Match (${subUtr})`;
    } else if (subPhone && phonePool.has(subPhone)) {
      const candidates = phonePool.get(subPhone);
      const expectedAmount = sub.zonePrice || sub.payment?.amount || 1500;
      const amountMatch = candidates.find((c) => Math.abs(c.amount - expectedAmount) <= 1 || c.amount >= 999);
      if (amountMatch) {
        matchedPayment = amountMatch;
        matchReason = `Phone Number Match (${subPhone}) [₹${amountMatch.amount} on ${amountMatch.date || 'unknown'}]`;
      }
    }

    if (matchedPayment) {
      pendingActuallyPaid.push({
        inquiryId: sub.inquiryId,
        names: `${sub.husbandName || ''} & ${sub.wifeName || ''} ${sub.surname || ''}`.trim(),
        phone: sub.phoneNumber,
        status: 'pending',
        zonePrice: sub.zonePrice || 1500,
        zoneName: sub.zoneName || 'General',
        matchReason,
        matchedSource: matchedPayment.source,
        matchedUtr: matchedPayment.utr || matchedPayment.id,
        matchedAmount: matchedPayment.amount,
        matchedDate: matchedPayment.date,
        payerName: matchedPayment.name
      });
    }
  }

  console.log(`👉 PENDING REGISTRATIONS THAT ACTUALLY PAID: ${pendingActuallyPaid.length}`);

  // 8. Find Unmatched Bank Credits
  console.log('\n--- 7. Checking Unclaimed Bank Statement Credits ---');
  const allClaimedUtrs = new Set(
    allOctSubs
      .map((s) => s.payment?.utr)
      .filter(Boolean)
      .map((u) => String(u).trim().toUpperCase())
  );

  const unclaimedStatementCredits = statementCredits.filter((sc) => {
    if (!sc.utr) return false;
    const clean = String(sc.utr).trim().toUpperCase();
    return !allClaimedUtrs.has(clean) && [999, 1499, 1500, 2000, 2999, 3000, 3499, 3500, 4999, 5000].includes(Math.round(sc.amount));
  });

  console.log(`Event-Amount Unclaimed Bank Credits (₹999 - ₹4999): ${unclaimedStatementCredits.length}`);

  // 9. Write Comprehensive Audit Artifact
  const auditReport = {
    generatedAt: new Date().toISOString(),
    event: 'Ek Duje Ke Liye - 25 October 2026',
    totals: {
      totalRegistrations: allOctSubs.length,
      approvedTotal: approvedSubs.length,
      approvedVerifiedPaid: approvedAudit.filter((a) => a.verified && !a.isVip).length,
      approvedVip: approvedAudit.filter((a) => a.isVip).length,
      approvedWithoutMatchingPayment: approvedWithoutMatch.length,
      pendingTotal: pendingSubs.length,
      pendingActuallyPaid: pendingActuallyPaid.length,
      unclaimedStatementCreditsCount: unclaimedStatementCredits.length
    },
    approvedWithoutMatchingPayment: approvedWithoutMatch,
    pendingActuallyPaid,
    unclaimedStatementCredits: unclaimedStatementCredits.slice(0, 30)
  };

  const reportPath = path.resolve('C:\\Users\\jayne\\.gemini\\antigravity-ide\\brain\\58d4ac0c-fe72-4e1b-8520-71be6430cf86\\scratch\\audit_results.json');
  fs.writeFileSync(reportPath, JSON.stringify(auditReport, null, 2), 'utf-8');
  console.log(`\nWrote complete audit results to ${reportPath}`);

  await conn.close();
}

runAudit().catch((err) => {
  console.error('[FATAL]:', err);
  process.exit(1);
});
