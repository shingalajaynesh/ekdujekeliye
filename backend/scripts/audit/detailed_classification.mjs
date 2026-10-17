import fs from 'fs';
import path from 'path';

const scratchDir = 'C:/Users/jayne/.gemini/antigravity-ide/brain/fae68bfd-41fc-47bb-acc2-5077d92e773e/scratch';
const rawDb = JSON.parse(fs.readFileSync(path.join(scratchDir, 'raw_db_dump.json'), 'utf-8'));
const stmts = JSON.parse(fs.readFileSync(path.join(scratchDir, 'parsed_statements.json'), 'utf-8'));
const subs = rawDb.submissions;
const payments = rawDb.payments;

const pByInq = new Map();
const pById = new Map();
payments.forEach(p => {
  if (p.inquiryId) pByInq.set(p.inquiryId, p);
  if (p.paymentId) pById.set(p.paymentId, p);
});

const bobCredits = stmts.bob.transactions.filter(t => t.is_credit);
const eqCredits = stmts.equitas.transactions.filter(t => t.is_credit);

const bobUtrMap = new Map();
bobCredits.forEach(t => {
  const p = t.particulars || '';
  const m = p.match(/\/(\d{12})\//) || p.match(/(\d{12})/);
  if (m) bobUtrMap.set(m[1], t);
});

const eqUtrMap = new Map();
eqCredits.forEach(t => {
  const p = t.particulars || t.narration || '';
  const m = p.match(/\/(\d{12})\//) || p.match(/(\d{12})/);
  if (m) eqUtrMap.set(m[1], t);
});

console.log('--- Submissions Categorization ---');

let rzpCount = 0, rzpSum = 0;
let phonepeCount = 0, phonepeSum = 0;
let bobCount = 0, bobSum = 0;
let eqCount = 0, eqSum = 0;
let cashCount = 0, cashSum = 0;
let freeCount = 0;
let unverifiedPendingCount = 0;
let unverifiedApprovedCount = 0;
let rejectedCount = 0;

const unverifiedList = [];

subs.forEach(s => {
  const p = pByInq.get(s.inquiryId) || (s.payment?.paymentId ? pById.get(s.payment.paymentId) : null);
  const utr = String(s.payment?.utr || s.utr || p?.utr || '').trim();
  const paymentId = String(s.payment?.paymentId || s.paymentId || p?.paymentId || '').trim();
  const provider = (s.payment?.provider || p?.provider || s.paymentProvider || '').toLowerCase();
  const amt = Number(s.payment?.amount || p?.amount || s.amount || 0);
  const status = s.status || 'pending';
  const isTeam100 = Boolean(s.team100MemberId || s.team100MemberName || s.team100ReferralCode === 'HARDIK');

  if (status === 'rejected') {
    rejectedCount++;
    unverifiedList.push({ s, reason: 'REJECTED_BY_ADMIN', amt });
    return;
  }

  // 1. Check if it's a real Razorpay payment
  const isRealRzp = (
    (paymentId.startsWith('pay_') && !paymentId.startsWith('pay_EKDL')) ||
    (utr.startsWith('pay_') && !utr.startsWith('pay_EKDL')) ||
    (p && p.provider === 'razorpay' && p.status === 'captured')
  );
  if (isRealRzp && status === 'approved') {
    rzpCount++;
    rzpSum += amt;
    return;
  }

  // 2. Check BOB direct match
  if (utr && bobUtrMap.has(utr)) {
    bobCount++;
    bobSum += amt;
    return;
  }

  // 3. Check Equitas direct match
  if (utr && eqUtrMap.has(utr)) {
    eqCount++;
    eqSum += amt;
    return;
  }

  // 4. Check PhonePe / TrueUPI
  const isPhonePe = (
    provider === 'phonepe' ||
    provider === 'equitas_phonepe_merchant' ||
    paymentId.startsWith('T26') ||
    paymentId.startsWith('trueupi_')
  );
  if (isPhonePe && status === 'approved') {
    phonepeCount++;
    phonepeSum += amt;
    return;
  }

  // 5. Check Cash / Ambassador (Team 100 Hardik Goti or Explicit Cash or Admin Offline Approved)
  const isCash = (
    s.paymentMode === 'cash' ||
    provider === 'cash' ||
    (isTeam100 && (provider === 'offline' || !provider || provider === 'cash')) ||
    (provider === 'offline' && status === 'approved')
  );
  if (isCash && status === 'approved') {
    cashCount++;
    cashSum += amt;
    return;
  }

  // 6. Check VIP Free / Invite
  if (s.inquiryId && s.inquiryId.includes('-IP-')) {
    freeCount++;
    return;
  }

  // 7. Otherwise Unverified
  if (status === 'approved') {
    unverifiedApprovedCount++;
    unverifiedList.push({ s, reason: 'APPROVED_WITHOUT_PAYMENT_PROOF', amt, utr, paymentId, provider });
  } else {
    unverifiedPendingCount++;
    unverifiedList.push({ s, reason: 'PENDING_NO_PAYMENT', amt, utr, paymentId, provider });
  }
});

console.log(`Razorpay Verified: ${rzpCount} couples (₹${rzpSum.toLocaleString('en-IN')})`);
console.log(`PhonePe Verified: ${phonepeCount} couples (₹${phonepeSum.toLocaleString('en-IN')})`);
console.log(`Bank of Baroda Verified: ${bobCount} couples (₹${bobSum.toLocaleString('en-IN')})`);
console.log(`Equitas Bank Verified: ${eqCount} couples (₹${eqSum.toLocaleString('en-IN')})`);
console.log(`Cash / Ambassador Verified: ${cashCount} couples (₹${cashSum.toLocaleString('en-IN')})`);
console.log(`VIP Free / Invitation Passes: ${freeCount} passes (₹0)`);
console.log(`--------------------------------------------------------`);
const totalVerifiedCouples = rzpCount + phonepeCount + bobCount + eqCount + cashCount;
const totalVerifiedAmount = rzpSum + phonepeSum + bobSum + eqSum + cashSum;
console.log(`GRAND TOTAL VERIFIED COUPLES: ${totalVerifiedCouples}`);
console.log(`GRAND TOTAL VERIFIED INFLOW: ₹${totalVerifiedAmount.toLocaleString('en-IN')}`);
console.log(`--------------------------------------------------------`);
console.log(`Unverified Approved (Needs proof): ${unverifiedApprovedCount}`);
console.log(`Unverified Pending: ${unverifiedPendingCount}`);
console.log(`Rejected: ${rejectedCount}`);
console.log(`Total Unverified / Non-Verified: ${unverifiedList.length}`);
console.log(`Total Submissions: ${totalVerifiedCouples + freeCount + unverifiedList.length} (Check against ${subs.length})`);

console.log('\n--- Details of Unverified Submissions ---');
unverifiedList.forEach((u, i) => {
  console.log(`${i+1}. [${u.reason}] Inq: ${u.s.inquiryId} | ${u.s.husband?.name} & ${u.s.wife?.name} | Phone: ${u.s.phoneNumber} | Amt: ₹${u.amt} | UTR: "${u.utr || ''}" | PayId: "${u.paymentId || ''}" | Prov: "${u.provider || ''}"`);
});
