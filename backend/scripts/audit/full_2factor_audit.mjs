import fs from 'fs';
import path from 'path';

const scratchDir = 'C:/Users/jayne/.gemini/antigravity-ide/brain/fae68bfd-41fc-47bb-acc2-5077d92e773e/scratch';
const rawDb = JSON.parse(fs.readFileSync(path.join(scratchDir, 'raw_db_dump.json'), 'utf-8'));
const stmts = JSON.parse(fs.readFileSync(path.join(scratchDir, 'parsed_statements.json'), 'utf-8'));

const subs = rawDb.submissions;
const payments = rawDb.payments;
const bobCredits = stmts.bob.transactions.filter(t => t.is_credit);
const eqCredits = stmts.equitas.transactions.filter(t => t.is_credit);

console.log(`Submissions: ${subs.length}`);
console.log(`Payments in dump: ${payments.length}`);

// Map payments by inquiryId and paymentId
const pByInq = new Map();
const pById = new Map();
payments.forEach(p => {
  if (p.inquiryId) pByInq.set(p.inquiryId, p);
  if (p.paymentId) pById.set(p.paymentId, p);
});

// Map statements UTRs
const bobUtrMap = new Map();
bobCredits.forEach(t => {
  const m = t.particulars.match(/\/(\d{12})\//) || t.particulars.match(/(\d{12})/);
  if (m) bobUtrMap.set(m[1], t);
});

const eqUtrMap = new Map();
eqCredits.forEach(t => {
  const p = t.particulars || t.narration || '';
  const m = p.match(/\/(\d{12})\//) || p.match(/(\d{12})/);
  if (m) eqUtrMap.set(m[1], t);
});

const categories = {
  razorpay_verified: [],
  phonepe_verified: [],
  bob_verified: [],
  equitas_verified: [],
  cash_ambassador_verified: [],
  vip_free_invite: [],
  unverified_pending_or_no_payment: []
};

subs.forEach(s => {
  const p = pByInq.get(s.inquiryId) || (s.payment?.paymentId ? pById.get(s.payment.paymentId) : null);
  const status = s.status || 'pending';
  const utr = s.payment?.utr || s.utr || p?.utr || '';
  const paymentId = s.payment?.paymentId || s.paymentId || p?.paymentId || '';
  const provider = (s.payment?.provider || p?.provider || '').toLowerCase();
  const isTeam100 = Boolean(s.team100MemberId || s.team100MemberName || s.team100ReferralCode === 'HARDIK');

  // Check BOB
  if (utr && bobUtrMap.has(utr)) {
    categories.bob_verified.push({ s, p, utr, bankTx: bobUtrMap.get(utr) });
    return;
  }

  // Check Equitas
  if (utr && eqUtrMap.has(utr)) {
    categories.equitas_verified.push({ s, p, utr, bankTx: eqUtrMap.get(utr) });
    return;
  }

  // Check Razorpay
  if (
    (paymentId && paymentId.startsWith('pay_') && !paymentId.startsWith('pay_EKDL')) ||
    (provider === 'razorpay' && s.payment?.status === 'captured') ||
    (p && p.provider === 'razorpay' && p.status === 'captured')
  ) {
    if (status === 'approved' || (p && p.status === 'captured')) {
      categories.razorpay_verified.push({ s, p, paymentId });
      return;
    }
  }

  // Check PhonePe
  if (
    provider === 'phonepe' ||
    provider === 'equitas_phonepe_merchant' ||
    (paymentId && (paymentId.startsWith('T26') || paymentId.startsWith('trueupi_')))
  ) {
    if (status === 'approved' || (p && p.status === 'captured')) {
      categories.phonepe_verified.push({ s, p, paymentId, utr });
      return;
    }
  }

  // Check Cash / Team 100 Ambassador
  if (
    s.paymentMode === 'cash' ||
    s.payment?.provider === 'cash' ||
    (isTeam100 && (provider === 'offline' || provider === 'cash' || !provider)) ||
    (provider === 'offline' && status === 'approved')
  ) {
    if (status === 'approved') {
      categories.cash_ambassador_verified.push({ s, p, isTeam100, provider });
      return;
    }
  }

  // Check VIP Free / Invite
  if (s.inquiryId && s.inquiryId.includes('-IP-')) {
    categories.vip_free_invite.push({ s, p });
    return;
  }

  // Otherwise Unverified / Pending / Failed
  categories.unverified_pending_or_no_payment.push({ s, p, status, provider, utr, paymentId });
});

console.log('\n=== RECONCILIATION COUNTS ===');
console.log('1. Razorpay Verified:', categories.razorpay_verified.length);
console.log('2. PhonePe Verified:', categories.phonepe_verified.length);
console.log('3. Bank of Baroda Verified:', categories.bob_verified.length);
console.log('4. Equitas Bank Verified:', categories.equitas_verified.length);
console.log('5. Cash / Ambassador Verified:', categories.cash_ambassador_verified.length);
console.log('6. VIP Free / Invitation Passes:', categories.vip_free_invite.length);
console.log('7. UNVERIFIED / PENDING / NO PAYMENT PROOF:', categories.unverified_pending_or_no_payment.length);

const sumSubs = categories.razorpay_verified.length +
  categories.phonepe_verified.length +
  categories.bob_verified.length +
  categories.equitas_verified.length +
  categories.cash_ambassador_verified.length +
  categories.vip_free_invite.length +
  categories.unverified_pending_or_no_payment.length;

console.log('Total categorized submissions:', sumSubs, 'vs Total submissions:', subs.length);

// Let's inspect the Cash / Ambassador Verified group in detail
console.log('\n=== CASH / AMBASSADOR BREAKDOWN ===');
categories.cash_ambassador_verified.forEach((item, idx) => {
  const s = item.s;
  console.log(`${idx+1}. Inq: ${s.inquiryId} | Name: ${s.husband?.name} & ${s.wife?.name} | Phone: ${s.phoneNumber} | Tier: ${s.tierName || s.ticketType} | Ref: ${s.team100ReferralCode || 'ADMIN'} | Member: ${s.team100MemberName || 'OFFLINE_ADMIN'}`);
});

// Let's inspect UNVERIFIED / PENDING / NO PAYMENT PROOF
console.log('\n=== UNVERIFIED / PENDING / NO PAYMENT PROOF ===');
categories.unverified_pending_or_no_payment.forEach((item, idx) => {
  const s = item.s;
  console.log(`${idx+1}. Inq: ${s.inquiryId} | Name: ${s.husband?.name} & ${s.wife?.name} | Phone: ${s.phoneNumber} | Status: ${s.status} | Provider: ${item.provider} | PayId: ${item.paymentId}`);
});
