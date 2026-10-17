import fs from 'fs';
import path from 'path';

const rootDir = path.resolve('..');
const auditDir = path.join(rootDir, 'audit-output', '25-oct-2026');

const rawDb = JSON.parse(fs.readFileSync(path.join(auditDir, 'raw_db_snapshot.json'), 'utf-8'));
const stmts = JSON.parse(fs.readFileSync(path.join(auditDir, 'parsed_4_statements.json'), 'utf-8'));

const subs = rawDb.submissions;
const payments = rawDb.payments;
const team100Members = rawDb.team100Members;
const bobTxs = stmts.bob.transactions;
const eqTxs = stmts.equitas.transactions;

console.log('=== AUDIT ENGINE INITIALIZATION ===');
console.log(`Submissions loaded: ${subs.length}`);
console.log(`Payments loaded: ${payments.length}`);
console.log(`BOB deduplicated transactions: ${bobTxs.length}`);
console.log(`Equitas deduplicated transactions: ${eqTxs.length}`);
console.log(`Team100 members loaded: ${team100Members.length}`);

// Map UTRs from bank statements
const bobUtrMap = new Map();
bobTxs.filter(t => t.is_credit).forEach(t => {
  if (t.utr) bobUtrMap.set(t.utr, t);
});

const eqUtrMap = new Map();
eqTxs.filter(t => t.is_credit).forEach(t => {
  if (t.utr) eqUtrMap.set(t.utr, t);
});

console.log(`BOB credit UTRs mapped: ${bobUtrMap.size}`);
console.log(`Equitas credit UTRs mapped: ${eqUtrMap.size}`);

// Map payments by paymentId and inquiryId
const payById = new Map();
const payByInq = new Map();
payments.forEach(p => {
  const pId = p.paymentId || p._id;
  payById.set(pId, p);
  if (p.inquiryId) {
    if (!payByInq.has(p.inquiryId)) payByInq.set(p.inquiryId, []);
    payByInq.get(p.inquiryId).push(p);
  }
});

// Analyze Submissions
let approvedCount = 0;
let pendingCount = 0;
let rejectedCount = 0;

subs.forEach(s => {
  if (s.status === 'approved') approvedCount++;
  else if (s.status === 'pending') pendingCount++;
  else if (s.status === 'rejected') rejectedCount++;
});

console.log(`Submissions by status: Approved=${approvedCount}, Pending=${pendingCount}, Rejected=${rejectedCount}`);

// Check Razorpay Captured Payments
const rzpCaptured = payments.filter(p => p.provider === 'razorpay' && p.status === 'captured');
const rzpGross = rzpCaptured.reduce((a, b) => a + Number(b.amount || 0), 0);
console.log(`Razorpay Captured Payments: ${rzpCaptured.length} Txns, Total: ₹${rzpGross.toLocaleString('en-IN')}`);

// Check PhonePe Captured Payments
const phonepeCaptured = payments.filter(p => (p.provider === 'phonepe' || p.provider === 'equitas_phonepe_merchant') && p.status === 'captured' && Number(p.amount || 0) > 5);
const phonepeGross = phonepeCaptured.reduce((a, b) => a + Number(b.amount || 0), 0);
console.log(`PhonePe Captured Payments: ${phonepeCaptured.length} Txns, Total: ₹${phonepeGross.toLocaleString('en-IN')}`);

// Check BOB matches
let bobMatchedSubs = [];
let bobMatchedAmt = 0;
subs.forEach(s => {
  const utr = s.payment?.utr || s.utr || s.payment?.paymentId;
  if (utr && bobUtrMap.has(utr)) {
    const tx = bobUtrMap.get(utr);
    bobMatchedSubs.push({ sub: s, tx });
    bobMatchedAmt += Number(s.payment?.amount || tx.amount || 0);
  }
});
console.log(`Direct BOB Matched Submissions: ${bobMatchedSubs.length}, Total: ₹${bobMatchedAmt.toLocaleString('en-IN')}`);

// Check Equitas matches
let eqMatchedSubs = [];
let eqMatchedAmt = 0;
subs.forEach(s => {
  const utr = s.payment?.utr || s.utr || s.payment?.paymentId;
  if (utr && eqUtrMap.has(utr)) {
    const tx = eqUtrMap.get(utr);
    eqMatchedSubs.push({ sub: s, tx });
    eqMatchedAmt += Number(s.payment?.amount || tx.amount || 0);
  }
});
console.log(`Direct Equitas Matched Submissions: ${eqMatchedSubs.length}, Total: ₹${eqMatchedAmt.toLocaleString('en-IN')}`);

// Check Team100 & Cash
let cashSubs = [];
let cashAmt = 0;
subs.forEach(s => {
  const isTeam100 = Boolean(s.team100MemberId || s.team100MemberName || s.team100ReferralCode === 'HARDIK');
  const isCash = s.paymentMode === 'cash' || s.payment?.provider === 'cash' || (isTeam100 && (s.payment?.provider === 'offline' || !s.payment?.provider)) || (s.payment?.provider === 'offline' && s.status === 'approved');
  if (isCash && s.status === 'approved') {
    cashSubs.push(s);
    cashAmt += Number(s.payment?.amount || s.amount || 0);
  }
});
console.log(`Cash / Team 100 Approved Submissions: ${cashSubs.length}, Total: ₹${cashAmt.toLocaleString('en-IN')}`);
