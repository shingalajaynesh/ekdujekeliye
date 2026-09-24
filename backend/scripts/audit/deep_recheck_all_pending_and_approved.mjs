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
const priDb = conn.useDb('ekdujekeliye');

console.log('--- 1. LOADING ALL REPOSITORIES OF PAYMENTS ---');

// 1. All submissions in oct25
const submissions = await octDb.collection('submission').find({}).toArray();
console.log(`Submissions in oct25: ${submissions.length}`);

// 2. All payments in oct25 and primary
const octPayments = await octDb.collection('payments').find({}).toArray();
const priPayments = await priDb.collection('payments').find({}).toArray();
console.log(`Payments in oct25: ${octPayments.length}, in primary: ${priPayments.length}`);

// Combine all payments into a unified list
const allDbPayments = [...octPayments, ...priPayments];

// 3. Bank Statements
const sData = JSON.parse(fs.readFileSync('C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/statements.json', 'utf-8'));
const bobCredits = sData.transactions.filter(t => t.account === '22670200000015' && t.is_credit);

const eqRecords = JSON.parse(fs.readFileSync('C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/equitas_parsed.json', 'utf-8'));
const equitasCredits = eqRecords.filter(r => r.type === 'CREDIT');

console.log(`BOB Credits: ${bobCredits.length}, Equitas Credits: ${equitasCredits.length}`);

// Build maps for quick lookup
const paymentByInquiry = new Map();
const paymentByUtr = new Map();
const paymentByPhone = new Map();

for (const p of allDbPayments) {
  if (p.inquiryId) {
    if (!paymentByInquiry.has(p.inquiryId)) paymentByInquiry.set(p.inquiryId, []);
    paymentByInquiry.get(p.inquiryId).push(p);
  }
  const utr = p.utr || p.paymentId || p.bankReferenceNo;
  if (utr) paymentByUtr.set(String(utr).trim(), p);
  
  // Extract phone numbers from rawResponse
  const rawStr = JSON.stringify(p.rawResponse || p);
  const phones = rawStr.match(/[6-9]\d{9}/g) || [];
  for (const ph of phones) {
    if (!paymentByPhone.has(ph)) paymentByPhone.set(ph, []);
    paymentByPhone.get(ph).push(p);
  }
}

console.log('\n--- 2. VERIFYING ALL APPROVED REGISTRATIONS (DOUBLE CHECK) ---');
const approvedSubmissions = submissions.filter(s => s.status === 'approved');
console.log(`Total Approved to verify: ${approvedSubmissions.length}`);

const approvedLackingPayment = [];
for (const sub of approvedSubmissions) {
  const pList = paymentByInquiry.get(sub.inquiryId) || [];
  const subP = sub.payment || {};
  const utr = subP.utr || pList[0]?.utr || subP.paymentId || pList[0]?.paymentId;
  
  let hasValidClue = false;
  let proofSource = '';

  if (pList.some(p => p.status === 'captured' || p.status === 'SUCCESS' || p.status === 'COMPLETED')) {
    hasValidClue = true;
    proofSource = 'DB_PAYMENT_LEDGER';
  } else if (utr && bobCredits.some(b => b.utr === utr)) {
    hasValidClue = true;
    proofSource = 'BOB_STATEMENT';
  } else if (utr && equitasCredits.some(e => e.utr === utr)) {
    hasValidClue = true;
    proofSource = 'EQUITAS_STATEMENT';
  } else if (utr && String(utr).startsWith('pay_')) {
    hasValidClue = true;
    proofSource = 'RAZORPAY_PAY_ID';
  } else if (subP.status === 'captured' && utr && String(utr).length >= 10) {
    hasValidClue = true;
    proofSource = 'REGISTRATION_UTR';
  }

  if (!hasValidClue) {
    approvedLackingPayment.push({
      inquiryId: sub.inquiryId,
      couple: `${sub.husbandName} & ${sub.wifeName} ${sub.surname}`,
      phone: sub.phoneNumber,
      tier: sub.zoneName,
      price: sub.zonePrice,
      paymentObj: subP
    });
  }
}

console.log(`Approved lacking verified payment proof: ${approvedLackingPayment.length}`);
if (approvedLackingPayment.length > 0) {
  console.log(JSON.stringify(approvedLackingPayment, null, 2));
}

console.log('\n--- 3. CHECKING ALL PENDING REGISTRATIONS AGAINST ALL SOURCES ---');
const pendingSubmissions = submissions.filter(s => s.status === 'pending');
console.log(`Total Pending to check: ${pendingSubmissions.length}`);

const pendingWithProof = [];

for (const sub of pendingSubmissions) {
  const regPhones = [
    sub.phoneNumber,
    sub.husband?.phone,
    sub.wife?.phone,
    sub.contact?.phone
  ].filter(Boolean).map(p => p.replace(/\D/g, '').slice(-10));

  const names = [
    sub.husbandName,
    sub.wifeName,
    sub.surname,
    sub.husband?.name,
    sub.wife?.name
  ].filter(Boolean).map(n => n.toLowerCase().trim()).filter(n => n.length >= 4);

  const price = Number(sub.zonePrice || 0);

  // Check 1: In DB Payments by inquiryId
  const inqPayments = (paymentByInquiry.get(sub.inquiryId) || []).filter(p => p.status === 'captured' || p.status === 'SUCCESS');
  if (inqPayments.length > 0) {
    pendingWithProof.push({
      inquiryId: sub.inquiryId,
      couple: `${sub.husbandName} & ${sub.wifeName} ${sub.surname}`,
      phone: sub.phoneNumber,
      tier: sub.zoneName,
      price: price,
      matchedSource: 'DB_PAYMENTS_BY_INQUIRY',
      details: inqPayments[0]
    });
    continue;
  }

  // Check 2: In DB Payments by Phone
  let phoneMatchFound = false;
  for (const ph of regPhones) {
    const pmts = (paymentByPhone.get(ph) || []).filter(p => p.status === 'captured' || p.status === 'SUCCESS');
    if (pmts.length > 0) {
      pendingWithProof.push({
        inquiryId: sub.inquiryId,
        couple: `${sub.husbandName} & ${sub.wifeName} ${sub.surname}`,
        phone: sub.phoneNumber,
        tier: sub.zoneName,
        price: price,
        matchedSource: 'DB_PAYMENTS_BY_PHONE',
        details: pmts[0]
      });
      phoneMatchFound = true;
      break;
    }
  }
  if (phoneMatchFound) continue;

  // Check 3: In Bank of Baroda Credits
  let bobMatchFound = false;
  for (const b of bobCredits) {
    const part = (b.particulars || '').toLowerCase();
    const raw = (b.raw_line || '').toLowerCase();
    const bAmt = Math.round(Number(b.amount || 0));

    // Must match amount within 1
    if (Math.abs(bAmt - price) > 1 && !(price === 4999 && bAmt === 5000) && !(price === 1499 && bAmt === 1500)) continue;

    // Check phone match
    const pMatch = regPhones.some(ph => ph.length === 10 && (part.includes(ph) || raw.includes(ph)));
    // Check surname / name match (must be specific, not just "patel")
    const specificNames = names.filter(n => n !== 'patel' && n !== 'kumar' && n !== 'bhai' && n !== 'ben');
    const nMatch = specificNames.some(n => part.includes(n) || raw.includes(n));

    if (pMatch || nMatch) {
      pendingWithProof.push({
        inquiryId: sub.inquiryId,
        couple: `${sub.husbandName} & ${sub.wifeName} ${sub.surname}`,
        phone: sub.phoneNumber,
        tier: sub.zoneName,
        price: price,
        matchedSource: 'BANK_OF_BARODA_STATEMENT',
        details: {
          date: b.date,
          amount: b.amount,
          utr: b.utr,
          particulars: b.particulars,
          matchedPhone: pMatch,
          matchedName: nMatch
        }
      });
      bobMatchFound = true;
      break;
    }
  }
  if (bobMatchFound) continue;

  // Check 4: In Equitas Credits
  let eqMatchFound = false;
  for (const eq of equitasCredits) {
    const raw = (eq.raw || '').toLowerCase();
    const eqAmt = Math.round(Number(eq.txn_amount || 0));

    if (Math.abs(eqAmt - price) > 1 && !(price === 4999 && eqAmt === 5000) && !(price === 1499 && eqAmt === 1500)) continue;

    const pMatch = regPhones.some(ph => ph.length === 10 && raw.includes(ph));
    const specificNames = names.filter(n => n !== 'patel' && n !== 'kumar' && n !== 'bhai' && n !== 'ben');
    const nMatch = specificNames.some(n => raw.includes(n));

    if (pMatch || nMatch) {
      pendingWithProof.push({
        inquiryId: sub.inquiryId,
        couple: `${sub.husbandName} & ${sub.wifeName} ${sub.surname}`,
        phone: sub.phoneNumber,
        tier: sub.zoneName,
        price: price,
        matchedSource: 'EQUITAS_STATEMENT',
        details: {
          date: eq.date,
          amount: eq.txn_amount,
          utr: eq.utr,
          raw: eq.raw,
          matchedPhone: pMatch,
          matchedName: nMatch
        }
      });
      eqMatchFound = true;
      break;
    }
  }
}

console.log('\n--- MATCHES FOUND FOR PENDING REGISTRATIONS ---');
console.log(`Found ${pendingWithProof.length} pending registrations with payment proof:`);
console.log(JSON.stringify(pendingWithProof, null, 2));

await conn.close();
