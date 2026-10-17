import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

// Load .env
const envLines = fs.readFileSync('.env', 'utf-8').split('\n');
const env = {};
for (const line of envLines) {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
}

const mongoUri = env.PROD_MONGO_URI || env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();

const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

console.log('=== 1. EK01 INVESTIGATION ===');
const ek01Oct = await octDb.collection('submission').find({ inquiryId: /^EK01/i }).toArray();
const ek01Pri = await priDb.collection('submission').find({ inquiryId: /^EK01/i }).toArray();
console.log('octDb EK01 count:', ek01Oct.length);
console.log('priDb EK01 count:', ek01Pri.length);
[...ek01Oct, ...ek01Pri].forEach(s => {
  console.log(`  Inquiry: ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | Phone: ${s.phoneNumber} | Status: ${s.status} | Program: ${s.programId} | Created: ${s.createdAt}`);
  console.log('    Payment object:', JSON.stringify(s.payment));
});

console.log('\n=== 2. APPROVED SUBMISSIONS FORENSIC AUDIT ===');
const allSubs = await octDb.collection('submission').find({ status: 'approved' }).toArray();
console.log(`Total approved submissions in ekdujekeliye_oct25: ${allSubs.length}`);

const allPayments = await octDb.collection('payments').find({}).toArray();
console.log(`Total payments in ekdujekeliye_oct25: ${allPayments.length}`);

// Load Bank statements parsed JSON
const stmts = JSON.parse(fs.readFileSync('C:/Users/jayne/.gemini/antigravity-ide/brain/fae68bfd-41fc-47bb-acc2-5077d92e773e/scratch/parsed_statements.json', 'utf-8'));
const bobCredits = stmts.bob.transactions.filter(t => t.is_credit);
const eqCredits = stmts.equitas.transactions.filter(t => t.is_credit);

const bobUtrMap = new Map();
bobCredits.forEach(b => { if (b.utr) bobUtrMap.set(b.utr.trim().toUpperCase(), b); });

const eqUtrMap = new Map();
eqCredits.forEach(e => { if (e.utr) eqUtrMap.set(e.utr.trim().toUpperCase(), e); });

// Index payments collection
const pByInq = new Map();
const pById = new Map();
const pByUtr = new Map();
const pByPhone = new Map();

allPayments.forEach(p => {
  if (p.inquiryId) {
    if (!pByInq.has(p.inquiryId)) pByInq.set(p.inquiryId, []);
    pByInq.get(p.inquiryId).push(p);
  }
  if (p.paymentId) pById.set(String(p.paymentId).trim(), p);
  const utr = p.rawResponse?.acquirer_data?.rrn || 
              p.rawResponse?.acquirer_data?.upi_transaction_id || 
              p.rawResponse?.utr || 
              p.utr || 
              (String(p.paymentId).length >= 12 && /^\d+$/.test(p.paymentId) ? p.paymentId : null);
  if (utr) pByUtr.set(String(utr).trim().toUpperCase(), p);
  
  const phone = p.rawResponse?.contact || p.rawResponse?.customerDetails?.phoneNumber;
  if (phone) {
    const cl = String(phone).replace(/\D/g, '').slice(-10);
    if (cl.length === 10) {
      if (!pByPhone.has(cl)) pByPhone.set(cl, []);
      pByPhone.get(cl).push(p);
    }
  }
});

const fullyVerified = [];
const unverifiedApproved = [];

for (const s of allSubs) {
  const inq = s.inquiryId;
  const sPmt = s.payment || {};
  const sPid = sPmt.paymentId || sPmt.razorpayPaymentId;
  const sUtr = sPmt.utr;
  const sPhone = String(s.phoneNumber || '').replace(/\D/g, '').slice(-10);
  const isVip = Boolean(s.isVip || (inq && inq.startsWith('IP')) || s.vipLinkCode);

  let matchProof = null;

  // 1. Check ledger by inquiryId
  if (pByInq.has(inq)) {
    const list = pByInq.get(inq);
    matchProof = { source: 'PAYMENT_LEDGER_INQ', pmt: list[0] };
  }
  // 2. Check ledger by paymentId
  else if (sPid && pById.has(String(sPid).trim())) {
    matchProof = { source: 'PAYMENT_LEDGER_PID', pmt: pById.get(String(sPid).trim()) };
  }
  // 3. Check ledger by UTR
  else if (sUtr && pByUtr.has(String(sUtr).trim().toUpperCase())) {
    matchProof = { source: 'PAYMENT_LEDGER_UTR', pmt: pByUtr.get(String(sUtr).trim().toUpperCase()) };
  }
  // 4. Check BOB Statement by UTR
  else if (sUtr && bobUtrMap.has(String(sUtr).trim().toUpperCase())) {
    matchProof = { source: 'BOB_STATEMENT', stmt: bobUtrMap.get(String(sUtr).trim().toUpperCase()) };
  }
  // 5. Check Equitas Statement by UTR
  else if (sUtr && eqUtrMap.has(String(sUtr).trim().toUpperCase())) {
    matchProof = { source: 'EQUITAS_STATEMENT', stmt: eqUtrMap.get(String(sUtr).trim().toUpperCase()) };
  }
  // 6. Direct Razorpay pay_id
  else if (sPid && String(sPid).startsWith('pay_')) {
    matchProof = { source: 'RAZORPAY_DIRECT_PAY_ID', payId: sPid };
  }
  // 7. VIP Honorary Complimentary
  else if (isVip) {
    matchProof = { source: 'VIP_COMPLIMENTARY', note: 'Honorary Pass (₹0)' };
  }
  // 8. Team 100 Cash / Ambassador
  else if (s.team100MemberId || s.team100MemberName || (sPmt.provider && sPmt.provider.includes('cash'))) {
    matchProof = { source: 'TEAM100_CASH', collector: s.team100MemberName || 'Ambassador' };
  }

  if (matchProof) {
    fullyVerified.push({ sub: s, proof: matchProof });
  } else {
    unverifiedApproved.push(s);
  }
}

console.log(`\n--- Verification Results ---`);
console.log(`Total Approved: ${allSubs.length}`);
console.log(`Fully 2-Factor Verified: ${fullyVerified.length}`);
console.log(`UNVERIFIED / FLAGGED APPROVED: ${unverifiedApproved.length}`);

if (unverifiedApproved.length > 0) {
  console.log('\n!!! DETAILED LIST OF UNVERIFIED APPROVED REGISTRATIONS !!!');
  unverifiedApproved.forEach((s, idx) => {
    console.log(`[#${idx + 1}] Inquiry: ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | Phone: ${s.phoneNumber}`);
    console.log(`     Tier: ${s.zoneName} (₹${s.zonePrice || s.payment?.amount}) | Gate: ${s.gate}`);
    console.log(`     Payment field in sub:`, JSON.stringify(s.payment));
    console.log(`     Created At: ${s.createdAt} | Updated At: ${s.updatedAt}`);
    console.log(`     Notes/Remarks: ${s.notes || s.remarks || 'None'}`);
    console.log('----------------------------------------------------');
  });
}

console.log('\n=== 3. PHONEPE PAYMENTS WITH NULL INQUIRYID OR GENERIC NAMES ===');
const phonepePayments = allPayments.filter(p => 
  (p.provider || '').toLowerCase().includes('phone') || 
  (p.provider || '').toLowerCase().includes('trueupi')
);

const phonepeWithoutInq = phonepePayments.filter(p => !p.inquiryId || p.inquiryId === 'null');
console.log(`Total PhonePe payments: ${phonepePayments.length}`);
console.log(`PhonePe payments with missing/null inquiryId: ${phonepeWithoutInq.length}`);

// Try matching them to submissions by phone, name, or UTR!
phonepeWithoutInq.forEach((p, idx) => {
  const raw = p.rawResponse || {};
  const phone = raw.contact || raw.customerDetails?.phoneNumber;
  const name = raw.customerDetails?.userName || raw.senderName;
  const utr = raw.utr || p.utr || p.paymentId;
  const amt = p.amount;
  const date = p.capturedAt || p.createdAt;

  // Search in submissions
  let matchedSub = null;
  if (phone) {
    const cleanPh = String(phone).replace(/\D/g, '').slice(-10);
    matchedSub = allSubs.find(s => {
      const sPh = String(s.phoneNumber || '').replace(/\D/g, '').slice(-10);
      const hPh = String(s.husband?.phone || '').replace(/\D/g, '').slice(-10);
      const wPh = String(s.wife?.phone || '').replace(/\D/g, '').slice(-10);
      return sPh === cleanPh || hPh === cleanPh || wPh === cleanPh;
    });
  }

  console.log(`[#${idx + 1}] PhonePe ID: ${p.paymentId} | ₹${amt} | Date: ${date}`);
  console.log(`     Payer: ${name || 'N/A'} | Phone: ${phone || 'N/A'} | UTR: ${utr}`);
  if (matchedSub) {
    console.log(`     MATCHED TO SUBMISSION: [${matchedSub.inquiryId}] ${matchedSub.husbandName} & ${matchedSub.wifeName} (${matchedSub.phoneNumber})`);
  } else {
    console.log(`     ⚠️ NO SUBMISSION MATCH FOUND FOR THIS PHONE NUMBER!`);
  }
});

await conn.close();
