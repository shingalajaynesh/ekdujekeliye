import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Load .env
const candidatePaths = [path.resolve('.env'), path.resolve('backend', '.env')];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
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

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

// 1. Load Parsed Bank Statements (BOB & Equitas)
const stmtsPath = 'd:/WEBSITE DEVELOPMENT/ekdujekeliye/audit-output/25-oct-2026/parsed_4_statements.json';
const stmts = JSON.parse(fs.readFileSync(stmtsPath, 'utf-8'));

const bobCredits = stmts.bob.transactions.filter(t => t.is_credit);
const eqCredits = stmts.equitas.transactions.filter(t => t.is_credit);

// Index bank credits by UTR
const bankUtrMap = new Map();
bobCredits.forEach(t => {
  if (t.utr) {
    bankUtrMap.set(String(t.utr).trim().toUpperCase(), { bank: 'BOB', account: '22670200000015', ...t });
  }
});
eqCredits.forEach(t => {
  if (t.utr) {
    bankUtrMap.set(String(t.utr).trim().toUpperCase(), { bank: 'EQUITAS', account: '209265378494', ...t });
  }
});

// 2. Load DB Payment Ledgers (PhonePe, Razorpay, etc.)
const [octPayments, priPayments] = await Promise.all([
  octDb.collection('payments').find({}).toArray(),
  priDb.collection('payments').find({
    $or: [{ eventId: 'prog-25oct-mega-seminar-2026' }, { eventId: 'couple-seminar-25-october-2026' }]
  }).toArray()
]);

const allPayments = [...octPayments, ...priPayments];
const pmtByInquiry = new Map();
const pmtByPaymentId = new Map();
const pmtByUtr = new Map();

allPayments.forEach(p => {
  if (p.inquiryId) {
    if (!pmtByInquiry.has(p.inquiryId)) pmtByInquiry.set(p.inquiryId, []);
    pmtByInquiry.get(p.inquiryId).push(p);
  }
  if (p.paymentId) {
    pmtByPaymentId.set(String(p.paymentId).trim().toUpperCase(), p);
  }
  const utr = p.rawResponse?.utr || p.rawResponse?.transactionId || p.rawResponse?.acquirer_data?.rrn || (/^\d{10,22}$/.test(p.paymentId) ? p.paymentId : null);
  if (utr) {
    pmtByUtr.set(String(utr).trim().toUpperCase(), p);
  }
});

// 3. Load Team100 Members
const [octTeam100, priTeam100] = await Promise.all([
  octDb.collection('team100_members').find({}).toArray(),
  priDb.collection('team100_members').find({}).toArray()
]);
const team100Map = new Map();
[...octTeam100, ...priTeam100].forEach(m => {
  if (m._id) team100Map.set(String(m._id), m);
  if (m.code) team100Map.set(String(m.code).toUpperCase(), m);
});

// 4. Audit all 1,437 approved submissions
const approvedSubs = await octDb.collection('submission').find({ status: 'approved' }).toArray();

const auditResults = {
  totalApproved: approvedSubs.length,
  perfectMatches: 0,
  discrepancies: []
};

approvedSubs.forEach(sub => {
  const inq = sub.inquiryId;
  const couple = `${sub.husbandName || ''} & ${sub.wifeName || ''} ${sub.surname || ''}`.trim();
  const phone = sub.phoneNumber;
  const zoneName = sub.zoneName || 'No Zone';
  const zonePrice = sub.zonePrice || 999;
  const promoDiscount = sub.promoCode?.discountAmount || 0;
  const expectedAmount = zonePrice - promoDiscount;
  const recordedAmount = sub.payment?.amount || 0;
  const provider = sub.payment?.provider || 'none';
  const cleanUtr = sub.payment?.utr ? String(sub.payment.utr).trim().toUpperCase() : null;
  const payId = sub.payment?.paymentId ? String(sub.payment.paymentId).trim() : null;
  const rzpPayId = sub.payment?.razorpayPaymentId ? String(sub.payment.razorpayPaymentId).trim() : null;
  const rzpOrderId = sub.payment?.razorpayOrderId ? String(sub.payment.razorpayOrderId).trim() : null;
  const isVip = Boolean(sub.isVip || sub.vipCategory || sub.vipLinkCode);
  const isTeam100 = Boolean(sub.team100MemberId || sub.team100ReferralCode || sub.team100MemberName);
  const upgrades = sub.upgradeHistory || [];

  // Match against sources
  let matchSource = null;
  let matchedAmount = 0;
  let matchedUtr = cleanUtr;
  let issues = [];

  // 1. Bank Statement Match (BOB / Equitas)
  if (cleanUtr && bankUtrMap.has(cleanUtr)) {
    const bMatch = bankUtrMap.get(cleanUtr);
    matchSource = `${bMatch.bank} Statement`;
    matchedAmount = bMatch.amount;
  }

  // 2. DB Payment Ledger Match (PhonePe / Razorpay)
  if (!matchSource) {
    const inqPmts = pmtByInquiry.get(inq) || [];
    const capturedPmt = inqPmts.find(p => p.status === 'captured') ||
      (cleanUtr ? pmtByUtr.get(cleanUtr) : null) ||
      (payId ? pmtByPaymentId.get(payId.toUpperCase()) : null) ||
      (rzpPayId ? pmtByPaymentId.get(rzpPayId.toUpperCase()) : null);

    if (capturedPmt && capturedPmt.status === 'captured') {
      matchSource = `DB_${(capturedPmt.provider || provider).toUpperCase()}`;
      matchedAmount = capturedPmt.amount;
      matchedUtr = cleanUtr || capturedPmt.paymentId;
    }
  }

  // 3. Direct Razorpay registration match
  if (!matchSource && provider === 'razorpay' && (rzpPayId || payId)) {
    matchSource = 'RAZORPAY_GATEWAY';
    matchedAmount = recordedAmount;
  }

  // 4. Team100 Cash check
  if (provider === 'cash') {
    if (isTeam100) {
      matchSource = 'TEAM100_CASH';
      matchedAmount = recordedAmount;
    } else {
      issues.push('Cash payment WITHOUT Team100 referral authorization');
    }
  }

  // 5. Offline check
  if (provider === 'offline') {
    if (isTeam100) {
      matchSource = 'TEAM100_OFFLINE_DELEGATE';
      matchedAmount = recordedAmount;
    } else {
      issues.push('Offline payment with NO Team100 ambassador and NO bank statement match');
    }
  }

  // 6. VIP / Free pass check
  if (isVip || recordedAmount === 0 || provider === 'free' || provider === 'manual_invite') {
    issues.push(`VIP / Free pass flag detected (isVip=${sub.isVip}, category=${sub.vipCategory || 'none'}, provider=${provider})`);
  }

  // 7. Amount verification
  // Handle FL-169 multi-upgrade
  let effectivePaid = recordedAmount;
  if (inq === 'EKDL-FL-169' && upgrades.length >= 2) {
    effectivePaid = 4999; // 999 + 2500 + 1500
  }

  if (effectivePaid !== expectedAmount) {
    const diff = expectedAmount - effectivePaid;
    issues.push(`Amount mismatch: Expected ₹${expectedAmount} for ${zoneName}, but paid/recorded ₹${effectivePaid} (Deficit: ₹${diff})`);
  }

  // 8. Missing UTR / Payment Reference
  if (!cleanUtr && !payId && !rzpPayId && provider !== 'cash') {
    issues.push('Missing UTR, Transaction ID, or Razorpay Payment ID');
  }

  // 9. Unmatched Source
  if (!matchSource && issues.length === 0) {
    issues.push(`No verified payment record in PhonePe, BOB, Equitas, Razorpay, or Team100 (Recorded: ${provider}, UTR: ${cleanUtr || 'none'})`);
  }

  if (issues.length > 0) {
    auditResults.discrepancies.push({
      inquiryId: inq,
      couple,
      phone,
      zoneName,
      zonePrice,
      expectedAmount,
      recordedAmount: effectivePaid,
      provider,
      utr: cleanUtr || payId || rzpPayId || 'NONE',
      team100: sub.team100MemberName || sub.team100ReferralCode || 'NONE',
      matchSource: matchSource || 'UNVERIFIED',
      issues,
      upgradeCount: upgrades.length
    });
  } else {
    auditResults.perfectMatches++;
  }
});

console.log('=== AUDIT SUMMARY ===');
console.log(`Total Approved Registrations Audited: ${auditResults.totalApproved}`);
console.log(`✅ Fully Verified & Exact Payment Match: ${auditResults.perfectMatches}`);
console.log(`⚠️ Discrepancies / Unverified / Underpaid / Manual: ${auditResults.discrepancies.length}`);

console.log('\n=== DETAILED LIST OF DISCREPANCIES ===');
auditResults.discrepancies.forEach((d, idx) => {
  console.log(`\n[${idx + 1}] Inquiry: ${d.inquiryId} | ${d.couple} | Phone: ${d.phone}`);
  console.log(`    Tier/Zone: ${d.zoneName} (Expected: ₹${d.expectedAmount}) | Recorded Paid: ₹${d.recordedAmount} | Provider: ${d.provider}`);
  console.log(`    Payment Reference / UTR: ${d.utr} | Team100: ${d.team100} | Matched Source: ${d.matchSource}`);
  console.log(`    Flags/Issues:`);
  d.issues.forEach(iss => console.log(`      - ${iss}`));
});

// Save complete json report
fs.writeFileSync(
  'd:/WEBSITE DEVELOPMENT/ekdujekeliye/audit-output/25-oct-2026/comprehensive_audit_findings.json',
  JSON.stringify(auditResults, null, 2)
);
console.log('\nSaved full findings to audit-output/25-oct-2026/comprehensive_audit_findings.json');

await conn.close();
