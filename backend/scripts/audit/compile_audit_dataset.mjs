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

const submissions = await octDb.collection('submission').find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 }).toArray();
const payments = await octDb.collection('payments').find({}).toArray();

// Load bank statements
const sData = JSON.parse(fs.readFileSync('C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/statements.json', 'utf-8'));
const bobCredits = sData.transactions.filter(t => t.account === '22670200000015' && t.is_credit);
const equitasCredits = sData.transactions.filter(t => t.account === '209265378494' && t.is_credit);

// Map payments by inquiryId
const paymentMap = new Map();
for (const p of payments) {
  if (p.inquiryId) paymentMap.set(p.inquiryId, p);
}

// Map BOB credits by UTR
const bobUtrMap = new Map();
for (const b of bobCredits) {
  if (b.utr) bobUtrMap.set(b.utr, b);
}

// Map Equitas credits by UTR
const equitasUtrMap = new Map();
for (const e of equitasCredits) {
  if (e.utr) equitasUtrMap.set(e.utr, e);
}

console.log(`Submissions loaded: ${submissions.length}`);
console.log(`Payments in ledger: ${payments.length}`);
console.log(`BOB Credits: ${bobCredits.length}, Equitas Credits: ${equitasCredits.length}`);

// Breakdown objects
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
let totalRejectedCount = 0;
let totalRejectedAmount = 0;

const itemizedList = [];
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
      rejectedCount: 0,
      rejectedAmount: 0,
      totalCount: 0,
      totalAmount: 0
    };
  }
  
  tierSummary[tierName].totalCount += 1;
  tierSummary[tierName].totalAmount += tierPrice;

  // Resolve method and UTR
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
  } else if (status === 'pending') {
    totalPendingCount += 1;
    totalPendingAmount += tierPrice;
    tierSummary[tierName].pendingCount += 1;
    tierSummary[tierName].pendingAmount += tierPrice;
  } else {
    totalRejectedCount += 1;
    totalRejectedAmount += tierPrice;
    tierSummary[tierName].rejectedCount = (tierSummary[tierName].rejectedCount || 0) + 1;
    tierSummary[tierName].rejectedAmount = (tierSummary[tierName].rejectedAmount || 0) + tierPrice;
  }

  const coupleName = `${sub.husbandName || sub.partner1?.name || ''} & ${sub.wifeName || sub.partner2?.name || ''} ${sub.surname || ''}`.trim();
  const phone = sub.phoneNumber || sub.husband?.phone || sub.wife?.phone || sub.contact?.phone || '';

  itemizedList.push({
    inquiryId: sub.inquiryId,
    customerToken: sub.customerToken,
    coupleName: coupleName || 'N/A',
    phone: phone,
    email: sub.husband?.email || sub.wife?.email || '',
    tier: tierName,
    gate: sub.gate || 'N/A',
    amount: effectiveAmount,
    status: status,
    paymentStatus: pSub.status || 'unknown',
    methodKey: resolvedMethod,
    methodLabel: methodSummary[resolvedMethod].label,
    utr: resolvedUtr,
    paymentId: paymentId,
    date: sub.createdAt ? new Date(sub.createdAt).toISOString() : '',
    paidAt: pSub.paidAt ? new Date(pSub.paidAt).toISOString() : ''
  });
}

// Unmatched statement credits from Bank of Baroda
const unmatchedCredits = [];
for (const b of bobCredits) {
  if (!usedUtrs.has(b.utr) && [1499, 1500, 3499, 4999, 5000, 6999, 7000].includes(Math.round(b.amount))) {
    unmatchedCredits.push({
      bank: 'Bank of Baroda (22670200000015)',
      date: b.date,
      amount: b.amount,
      utr: b.utr,
      payer: b.payer_name || 'Unknown',
      particulars: b.particulars
    });
  }
}

// Unmatched statement credits from Equitas Small Finance Bank
const equitasParsedPath = 'C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/equitas_parsed.json';
if (fs.existsSync(equitasParsedPath)) {
  const eqRecords = JSON.parse(fs.readFileSync(equitasParsedPath, 'utf-8'));
  for (const eq of eqRecords) {
    if (eq.type === 'CREDIT' && !usedUtrs.has(eq.utr)) {
      const amtRound = Math.round(eq.txn_amount);
      if ([999, 1499, 1500, 2999, 3000, 3499, 3500, 4999, 5000, 6999, 7000].includes(amtRound)) {
        // Extract payer from raw
        const pMatch = eq.raw.match(/P2M-\s*([^-\n]+)/i);
        const payerName = pMatch ? pMatch[1].trim() : 'Equitas UPI Customer';
        
        let matchNote = '';
        if (eq.utr === '129982957402' || payerName.toLowerCase().includes('champaneriya')) {
          matchNote = ' (Matches pending EKDL-WH-0019: Niki Kumar & Anjali Champaneriya)';
        }

        unmatchedCredits.push({
          bank: 'Equitas Bank (209265378494)',
          date: eq.date,
          amount: eq.txn_amount,
          utr: eq.utr || 'N/A',
          payer: payerName,
          particulars: eq.raw.substring(0, 110) + matchNote
        });
      }
    }
  }
}

const auditOutput = {
  generatedAt: new Date().toISOString(),
  event: {
    name: 'Ek Duje Ke Liye - World Record Couple Seminar',
    date: '25-10-2026',
    database: 'ekdujekeliye_oct25'
  },
  totals: {
    totalRegistrations: submissions.length,
    approvedCount: totalApprovedCount,
    approvedAmount: totalApprovedAmount,
    pendingCount: totalPendingCount,
    pendingAmount: totalPendingAmount,
    rejectedCount: totalRejectedCount,
    rejectedAmount: totalRejectedAmount,
    overallPotentialAmount: totalApprovedAmount + totalPendingAmount
  },
  methods: methodSummary,
  tiers: tierSummary,
  unmatchedStatementCredits: unmatchedCredits,
  itemized: itemizedList
};

const outPaths = [
  'C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/complete_audit_dataset.json',
  'C:/Users/jayne/.gemini/antigravity-ide/brain/e850c742-ab64-4c83-be6b-8fe7b85fd32e/scratch/complete_audit_dataset.json'
];
for (const p of outPaths) {
  if (!fs.existsSync(path.dirname(p))) fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(auditOutput, null, 2));
}

console.log('--- AUDIT TOTALS SUMMARY ---');
console.log(`Approved: ${totalApprovedCount} (₹${totalApprovedAmount})`);
console.log(`Pending: ${totalPendingCount} (₹${totalPendingAmount})`);
console.log(`Rejected: ${totalRejectedCount} (₹${totalRejectedAmount})`);
console.log('By Method:');
for (const [k, v] of Object.entries(methodSummary)) {
  console.log(`  ${v.label}: ${v.count} txns, ₹${v.amount}`);
}
console.log('By Tier:');
for (const [k, v] of Object.entries(tierSummary)) {
  console.log(`  ${k} (₹${v.unitPrice}): Approved ${v.approvedCount} (₹${v.approvedAmount}), Pending ${v.pendingCount} (₹${v.pendingAmount}), Rejected ${v.rejectedCount} (₹${v.rejectedAmount})`);
}

await conn.close();
