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

console.log(`Loaded ${submissions.length} submissions and ${payments.length} payments.`);

// Load statement credits
const statementsPath = 'C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/statements.json';
let bobCredits = [];
let equitasCredits = [];
if (fs.existsSync(statementsPath)) {
  const sData = JSON.parse(fs.readFileSync(statementsPath, 'utf-8'));
  bobCredits = (sData.transactions || []).filter(t => t.account === '22670200000015' && t.is_credit);
  equitasCredits = (sData.transactions || []).filter(t => t.account === '209265378494' && t.is_credit);
}

const bobUtrMap = new Map();
bobCredits.forEach(b => { if (b.utr) bobUtrMap.set(b.utr, b); });

const equitasUtrMap = new Map();
equitasCredits.forEach(e => { if (e.utr) equitasUtrMap.set(e.utr, e); });

const paymentMap = new Map();
payments.forEach(p => { if (p.inquiryId) paymentMap.set(p.inquiryId, p); });

const methodSummary = {
  razorpay: { count: 0, amount: 0, label: 'Razorpay Payment Gateway' },
  phonepe: { count: 0, amount: 0, label: 'PhonePe TrueUPI & Merchant QR' },
  bank_of_baroda: { count: 0, amount: 0, label: 'Bank of Baroda Direct UPI / QR (22670200000015)' },
  equitas: { count: 0, amount: 0, label: 'Equitas Bank / PhonePe Merchant (209265378494)' },
  manual_other: { count: 0, amount: 0, label: 'Manual Admin / Offline / Other' }
};

const tierSummary = {};
let totalApprovedCount = 0;
let totalApprovedAmount = 0;
let totalPendingCount = 0;
let totalPendingAmount = 0;
const usedUtrs = new Set();

for (const sub of submissions) {
  const pLedger = paymentMap.get(sub.inquiryId);
  const pSub = sub.payment || {};
  const status = sub.status || 'pending';
  const tierName = sub.zoneName || 'Standard';
  const tierPrice = Number(sub.zonePrice || pSub.amount || 0);

  if (!tierSummary[tierName]) {
    tierSummary[tierName] = {
      name: tierName,
      unitPrice: tierPrice,
      approvedCount: 0,
      approvedAmount: 0,
      pendingCount: 0,
      pendingAmount: 0,
      totalCount: 0,
      totalAmount: 0
    };
  }

  tierSummary[tierName].totalCount += 1;
  tierSummary[tierName].totalAmount += tierPrice;

  let resolvedMethod = 'manual_other';
  let resolvedUtr = pSub.utr || pLedger?.utr || pSub.paymentId || pLedger?.paymentId || '';
  let paymentId = pSub.paymentId || pLedger?.paymentId || '';
  let rawProvider = (pSub.provider || pLedger?.provider || '').toLowerCase();

  if (resolvedUtr && bobUtrMap.has(resolvedUtr)) {
    resolvedMethod = 'bank_of_baroda';
    usedUtrs.add(resolvedUtr);
  } else if (resolvedUtr && equitasUtrMap.has(resolvedUtr)) {
    resolvedMethod = 'equitas';
    usedUtrs.add(resolvedUtr);
  } else if (rawProvider.includes('razor') || (paymentId && paymentId.startsWith('pay_')) || (resolvedUtr && resolvedUtr.startsWith('pay_'))) {
    resolvedMethod = 'razorpay';
  } else if (rawProvider.includes('phone') || rawProvider.includes('trueupi') || rawProvider.includes('ppp')) {
    resolvedMethod = 'phonepe';
  } else if (pLedger?.source === 'BOB_22670200000015_STATEMENT') {
    resolvedMethod = 'bank_of_baroda';
    if (resolvedUtr) usedUtrs.add(resolvedUtr);
  } else {
    resolvedMethod = 'manual_other';
  }

  const effectiveAmount = status === 'approved' ? (Number(pSub.amount || pLedger?.amount || tierPrice)) : tierPrice;

  if (status === 'approved') {
    totalApprovedCount += 1;
    totalApprovedAmount += effectiveAmount;
    tierSummary[tierName].approvedCount += 1;
    tierSummary[tierName].approvedAmount += effectiveAmount;
    methodSummary[resolvedMethod].count += 1;
    methodSummary[resolvedMethod].amount += effectiveAmount;
  } else {
    totalPendingCount += 1;
    totalPendingAmount += tierPrice;
    tierSummary[tierName].pendingCount += 1;
    tierSummary[tierName].pendingAmount += tierPrice;
  }
}

console.log('--- TEST LIVE FINANCE SERVICE OUTPUT ---');
console.log('Total Approved:', totalApprovedCount, `(₹${totalApprovedAmount})`);
console.log('Total Pending:', totalPendingCount, `(₹${totalPendingAmount})`);
console.log('By Method:');
for (const [k, v] of Object.entries(methodSummary)) {
  console.log(`  ${k}: ${v.count} txns, ₹${v.amount}`);
}
console.log('By Tier:');
for (const [k, v] of Object.entries(tierSummary)) {
  console.log(`  ${k}: Approved ${v.approvedCount} (₹${v.approvedAmount}), Pending ${v.pendingCount} (₹${v.pendingAmount})`);
}

await conn.close();
