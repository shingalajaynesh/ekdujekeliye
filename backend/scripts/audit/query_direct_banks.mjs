import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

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
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');

const submissions = await octDb.collection('submission').find({ isDeleted: { $ne: true } }).toArray();
const payments = await octDb.collection('payments').find({}).toArray();

const stmtPath = 'C:/Users/jayne/.gemini/antigravity-ide/brain/e850c742-ab64-4c83-be6b-8fe7b85fd32e/scratch/statements.json';
const stmtData = JSON.parse(fs.readFileSync(stmtPath, 'utf-8'));
const bobCredits = (stmtData.transactions || []).filter(t => t.account === '22670200000015' && t.is_credit);
const equitasCredits = (stmtData.transactions || []).filter(t => t.account === '209265378494' && t.is_credit);

const bobUtrMap = new Map();
bobCredits.forEach(b => { if (b.utr) bobUtrMap.set(b.utr, b); });

const equitasUtrMap = new Map();
equitasCredits.forEach(e => { if (e.utr) equitasUtrMap.set(e.utr, e); });

const paymentMap = new Map();
payments.forEach(p => { if (p.inquiryId) paymentMap.set(p.inquiryId, p); });

const counts = { razorpay: 0, phonepe: 0, bank_of_baroda: 0, equitas: 0, manual_other: 0 };
const sums = { razorpay: 0, phonepe: 0, bank_of_baroda: 0, equitas: 0, manual_other: 0 };
const itemsByMethod = { razorpay: [], phonepe: [], bank_of_baroda: [], equitas: [], manual_other: [] };

const approvedSubs = submissions.filter(s => s.status === 'approved');

for (const sub of approvedSubs) {
  const pLedger = paymentMap.get(sub.inquiryId);
  const pSub = sub.payment || {};
  const amt = Number(pSub.amount || pLedger?.amount || sub.zonePrice || 1500);
  const utr = pSub.utr || pLedger?.utr || pSub.paymentId || pLedger?.paymentId || '';
  const paymentId = pSub.paymentId || pLedger?.paymentId || '';
  const rawProvider = (pSub.provider || pLedger?.provider || '').toLowerCase();

  let method = 'manual_other';
  if (utr && bobUtrMap.has(utr)) {
    method = 'bank_of_baroda';
  } else if (utr && equitasUtrMap.has(utr)) {
    method = 'equitas';
  } else if (rawProvider.includes('razor') || (paymentId && paymentId.startsWith('pay_')) || (utr && utr.startsWith('pay_'))) {
    method = 'razorpay';
  } else if (rawProvider.includes('phone') || rawProvider.includes('trueupi') || rawProvider.includes('ppp')) {
    method = 'phonepe';
  } else if (pLedger?.source === 'BOB_22670200000015_STATEMENT') {
    method = 'bank_of_baroda';
  }

  counts[method]++;
  sums[method] += amt;
  itemsByMethod[method].push({
    inquiryId: sub.inquiryId,
    coupleName: `${sub.husbandName || sub.partner1?.name || ''} & ${sub.wifeName || sub.partner2?.name || ''} ${sub.surname || ''}`.trim(),
    phone: sub.phoneNumber || sub.husband?.phone || sub.wife?.phone || '',
    tier: sub.zoneName || 'Standard',
    gate: sub.gate || 'A',
    amount: amt,
    utr,
    paidAt: pSub.paidAt || sub.createdAt,
    method
  });
}

console.log('--- APPROVED BREAKDOWN BY METHOD ---');
console.log('Razorpay Gateway:', counts.razorpay, 'txns, ₹' + sums.razorpay);
console.log('PhonePe TrueUPI:', counts.phonepe, 'txns, ₹' + sums.phonepe);
console.log('Bank of Baroda (...0015):', counts.bank_of_baroda, 'txns, ₹' + sums.bank_of_baroda);
console.log('Equitas Bank (...8494):', counts.equitas, 'txns, ₹' + sums.equitas);
console.log('Manual / Other:', counts.manual_other, 'txns, ₹' + sums.manual_other);

const directCount = counts.phonepe + counts.bank_of_baroda + counts.equitas + counts.manual_other;
const directSum = sums.phonepe + sums.bank_of_baroda + sums.equitas + sums.manual_other;
console.log('\n======================================================');
console.log('TOTAL DIRECT COLLECTION (PhonePe + 2 Banks):');
console.log(`Transactions / Registrations: ${directCount}`);
console.log(`Total Direct Revenue: ₹${directSum}`);
console.log('======================================================\n');

// Also analyze raw bank statements
console.log(`Bank of Baroda Statement Total Credits: ${bobCredits.length}, Total ₹: ${bobCredits.reduce((a, b) => a + Number(b.amount || 0), 0)}`);
console.log(`Equitas Bank Statement Total Credits: ${equitasCredits.length}, Total ₹: ${equitasCredits.reduce((a, b) => a + Number(b.amount || 0), 0)}`);

await conn.close();
