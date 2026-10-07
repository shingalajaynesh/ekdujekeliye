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

// Load bank statements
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

const approvedSubs = submissions.filter(s => s.status === 'approved');

const directItems = [];
const usedUtrs = new Set();
const channelSummary = {
  phonepe: {
    channelKey: 'phonepe',
    label: 'PhonePe TrueUPI & Merchant QR',
    accountRef: 'prod.trueupi.me / PhonePe QR Gateway',
    count: 0,
    amount: 0,
    items: []
  },
  bank_of_baroda: {
    channelKey: 'bank_of_baroda',
    label: 'Bank of Baroda Direct UPI / QR',
    accountRef: 'A/C: 22670200000015 (Vishwas Trading - BGGB)',
    count: 0,
    amount: 0,
    items: []
  },
  equitas: {
    channelKey: 'equitas',
    label: 'Equitas Small Finance Bank',
    accountRef: 'A/C: 209265378494 (Vishwas Trading / PhonePe Merchant)',
    count: 0,
    amount: 0,
    items: []
  }
};

const tierSummary = {};
let totalApprovedAll = approvedSubs.length;
let totalApprovedAllAmount = 0;
let razorpayCount = 0;
let razorpayAmount = 0;

for (const sub of approvedSubs) {
  const pLedger = paymentMap.get(sub.inquiryId);
  const pSub = sub.payment || {};
  const amt = Number(pSub.amount || pLedger?.amount || sub.zonePrice || 1500);
  const utr = pSub.utr || pLedger?.utr || pSub.paymentId || pLedger?.paymentId || '';
  const paymentId = pSub.paymentId || pLedger?.paymentId || '';
  const rawProvider = (pSub.provider || pLedger?.provider || '').toLowerCase();

  totalApprovedAllAmount += amt;

  let method = null;
  if (utr && bobUtrMap.has(utr)) {
    method = 'bank_of_baroda';
    usedUtrs.add(utr);
  } else if (utr && equitasUtrMap.has(utr)) {
    method = 'equitas';
    usedUtrs.add(utr);
  } else if (rawProvider.includes('razor') || (paymentId && paymentId.startsWith('pay_')) || (utr && utr.startsWith('pay_'))) {
    razorpayCount++;
    razorpayAmount += amt;
    continue; // Exclude Razorpay from direct collection dataset!
  } else if (rawProvider.includes('phone') || rawProvider.includes('trueupi') || rawProvider.includes('ppp')) {
    method = 'phonepe';
  } else if (pLedger?.source === 'BOB_22670200000015_STATEMENT') {
    method = 'bank_of_baroda';
    if (utr) usedUtrs.add(utr);
  }

  if (method && channelSummary[method]) {
    channelSummary[method].count++;
    channelSummary[method].amount += amt;

    const tierName = sub.zoneName || 'Standard';
    if (!tierSummary[tierName]) {
      tierSummary[tierName] = {
        name: tierName,
        unitPrice: Number(sub.zonePrice || amt),
        count: 0,
        amount: 0
      };
    }
    tierSummary[tierName].count++;
    tierSummary[tierName].amount += amt;

    const item = {
      inquiryId: sub.inquiryId,
      customerToken: sub.customerToken,
      coupleName: `${sub.husbandName || sub.partner1?.name || ''} & ${sub.wifeName || sub.partner2?.name || ''} ${sub.surname || ''}`.trim() || 'N/A',
      phone: sub.phoneNumber || sub.husband?.phone || sub.wife?.phone || '',
      email: sub.husband?.email || sub.wife?.email || '',
      tier: tierName,
      gate: sub.gate || 'A',
      amount: amt,
      method,
      methodLabel: channelSummary[method].label,
      utr: utr || paymentId || 'VERIFIED',
      paidAt: pSub.paidAt || sub.createdAt
    };

    channelSummary[method].items.push(item);
    directItems.push(item);
  }
}

// Sort directItems by inquiryId
directItems.sort((a, b) => a.inquiryId.localeCompare(b.inquiryId));

const totalDirectCount = directItems.length;
const totalDirectAmount = directItems.reduce((acc, i) => acc + i.amount, 0);

// Calculate channel shares within Direct Collection
for (const k of Object.keys(channelSummary)) {
  const c = channelSummary[k];
  c.share = totalDirectAmount > 0 ? Number(((c.amount / totalDirectAmount) * 100).toFixed(1)) : 0;
}

// Unmatched statement credits in BOB and Equitas matching ticket amounts
const unmatchedCredits = [];
for (const b of bobCredits) {
  if (!usedUtrs.has(b.utr) && [999, 1499, 1500, 2999, 3000, 3499, 3500, 4999, 5000].includes(Math.round(b.amount))) {
    unmatchedCredits.push({
      bank: 'Bank of Baroda (22670200000015)',
      accountNo: '22670200000015',
      date: b.date,
      amount: b.amount,
      utr: b.utr,
      payer: b.payer_name || 'Direct UPI Payer',
      particulars: b.particulars
    });
  }
}

// Equitas unmatched credits
const eqParsedPath = 'C:/Users/jayne/.gemini/antigravity-ide/brain/e850c742-ab64-4c83-be6b-8fe7b85fd32e/scratch/equitas_parsed.json';
if (fs.existsSync(eqParsedPath)) {
  const eqRecords = JSON.parse(fs.readFileSync(eqParsedPath, 'utf-8'));
  for (const eq of eqRecords) {
    if (eq.type === 'CREDIT' && !usedUtrs.has(eq.utr)) {
      const amtRound = Math.round(eq.txn_amount);
      if ([999, 1499, 1500, 2999, 3000, 3499, 3500, 4999, 5000].includes(amtRound)) {
        const pMatch = eq.raw.match(/P2M-\s*([^-\n]+)/i);
        const payerName = pMatch ? pMatch[1].trim() : 'Equitas UPI Customer';
        unmatchedCredits.push({
          bank: 'Equitas Bank (209265378494)',
          accountNo: '209265378494',
          date: eq.date,
          amount: eq.txn_amount,
          utr: eq.utr || 'N/A',
          payer: payerName,
          particulars: eq.raw.substring(0, 100)
        });
      }
    }
  }
}

const directAuditDataset = {
  generatedAt: new Date().toISOString(),
  reportType: 'DIRECT_BANKS_AND_PHONEPE_AUDIT',
  title: 'Ek Duje Ke Liye - Direct Bank & PhonePe Financial Audit Report (Excluding Razorpay)',
  database: 'ekdujekeliye_oct25',
  summary: {
    totalDirectRegistrations: totalDirectCount,
    totalDirectRevenue: totalDirectAmount,
    phonePeCount: channelSummary.phonepe.count,
    phonePeAmount: channelSummary.phonepe.amount,
    bobCount: channelSummary.bank_of_baroda.count,
    bobAmount: channelSummary.bank_of_baroda.amount,
    equitasCount: channelSummary.equitas.count,
    equitasAmount: channelSummary.equitas.amount,
    twoBanksCombinedCount: channelSummary.bank_of_baroda.count + channelSummary.equitas.count,
    twoBanksCombinedAmount: channelSummary.bank_of_baroda.amount + channelSummary.equitas.amount,
    unmatchedCreditsCount: unmatchedCredits.length,
    unmatchedCreditsAmount: unmatchedCredits.reduce((acc, c) => acc + Number(c.amount || 0), 0)
  },
  contextWithRazorpay: {
    totalEventApprovedCouples: totalApprovedAll,
    totalEventRevenue: totalApprovedAllAmount,
    razorpayCount,
    razorpayAmount,
    razorpayShare: Number(((razorpayAmount / totalApprovedAllAmount) * 100).toFixed(1)),
    directCollectionShare: Number(((totalDirectAmount / totalApprovedAllAmount) * 100).toFixed(1))
  },
  channels: channelSummary,
  tiers: Object.values(tierSummary),
  unmatchedCredits,
  items: directItems
};

const outPath = 'C:/Users/jayne/.gemini/antigravity-ide/brain/e850c742-ab64-4c83-be6b-8fe7b85fd32e/scratch/direct_audit_dataset.json';
fs.writeFileSync(outPath, JSON.stringify(directAuditDataset, null, 2));

console.log('--- DIRECT FINANCIAL AUDIT SUMMARY (EXCLUDING RAZORPAY) ---');
console.log(`PhonePe TrueUPI: ${channelSummary.phonepe.count} registrations, ₹${channelSummary.phonepe.amount}`);
console.log(`Bank of Baroda (...0015): ${channelSummary.bank_of_baroda.count} registrations, ₹${channelSummary.bank_of_baroda.amount}`);
console.log(`Equitas Bank (...8494): ${channelSummary.equitas.count} registrations, ₹${channelSummary.equitas.amount}`);
console.log('------------------------------------------------------------');
console.log(`Two Banks Combined (BOB + Equitas): ${channelSummary.bank_of_baroda.count + channelSummary.equitas.count} registrations, ₹${channelSummary.bank_of_baroda.amount + channelSummary.equitas.amount}`);
console.log(`TOTAL DIRECT COLLECTION (PhonePe + 2 Banks): ${totalDirectCount} registrations, ₹${totalDirectAmount}`);
console.log('------------------------------------------------------------');
console.log(`Unmatched Statement Credits in Banks: ${unmatchedCredits.length} credits, ₹${unmatchedCredits.reduce((a, c) => a + Number(c.amount || 0), 0)}`);
console.log('Dataset written to:', outPath);

await conn.close();
