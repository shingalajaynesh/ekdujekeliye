import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';

// 1. Load environment variables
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

console.log('Connected to MongoDB. Loading data...');

// 2. Fetch all submissions from oct25
const submissions = await octDb.collection('submission').find({}).toArray();
console.log(`Submissions in oct25: ${submissions.length}`);

// 3. Fetch all payments from oct25 and primary
const octPayments = await octDb.collection('payments').find({}).toArray();
const priPayments = await priDb.collection('payments').find({}).toArray();
console.log(`Payments in oct25: ${octPayments.length}, in primary: ${priPayments.length}`);

// 4. Fetch Razorpay live payments
const octRzpKeyId = process.env.OCT25_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;
const octRzpSecret = process.env.OCT25_RAZORPAY_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET;
let rzpPayments = [];
if (octRzpKeyId && octRzpSecret) {
  try {
    const rzp = new Razorpay({ key_id: octRzpKeyId, key_secret: octRzpSecret });
    const rzpRes = await rzp.payments.all({ count: 100 });
    rzpPayments = rzpRes.items || [];
    console.log(`Razorpay API payments fetched: ${rzpPayments.length}`);
  } catch (err) {
    console.warn('Razorpay API fetch error:', err.message);
  }
}

// 5. Fetch PhonePe TrueUPI transactions
let trueUpiTxns = [];
const phonePeBaseUrl = process.env.PHONEPE_BASE_URL || 'https://prod.trueupi.me';
const phonePeApiKey = process.env.PHONEPE_API_KEY || 'cmuca482w0001nsmkilt7tpiu';
const phonePePhone = process.env.PHONEPE_PHONE || '9924904555';
const phonePeMerchantId = process.env.PHONEPE_MERCHANT_ID || 'M23S03VHZSCXE';

try {
  const pRes = await fetch(`${phonePeBaseUrl}/api/v1/transactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-KEY': phonePeApiKey
    },
    body: JSON.stringify({
      phoneNumber: phonePePhone,
      merchantId: phonePeMerchantId,
      size: 100
    }),
    signal: AbortSignal.timeout(8000)
  });
  if (pRes.ok) {
    const pData = await pRes.json();
    trueUpiTxns = Array.isArray(pData.data) ? pData.data : (pData.data?.transactions || []);
    console.log(`TrueUPI transactions fetched: ${trueUpiTxns.length}`);
  } else {
    console.warn('TrueUPI fetch status:', pRes.status);
  }
} catch (err) {
  console.warn('TrueUPI fetch error:', err.message);
}

// 6. Load Bank Statements from scratch/statements.json
const statementsPath = 'C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/statements.json';
let statementTxs = [];
if (fs.existsSync(statementsPath)) {
  const sData = JSON.parse(fs.readFileSync(statementsPath, 'utf-8'));
  statementTxs = sData.transactions || [];
  console.log(`Statement transactions loaded: ${statementTxs.length} (BOB: ${statementTxs.filter(t => t.account === '22670200000015').length}, Equitas: ${statementTxs.filter(t => t.account === '209265378494').length})`);
}

// Write compiled raw live verification snapshot
const snapshot = {
  timestamp: new Date().toISOString(),
  submissionsCount: submissions.length,
  octPaymentsCount: octPayments.length,
  priPaymentsCount: priPayments.length,
  rzpCount: rzpPayments.length,
  trueUpiCount: trueUpiTxns.length,
  statementTxsCount: statementTxs.length,
  rzpPayments: rzpPayments.map(p => ({
    id: p.id,
    amount: p.amount / 100,
    status: p.status,
    method: p.method,
    email: p.email,
    contact: p.contact,
    acquirer_data: p.acquirer_data,
    created_at: new Date(p.created_at * 1000).toISOString()
  })),
  trueUpiTxns: trueUpiTxns.map(t => ({
    id: t.id || t.transactionId,
    amount: t.amount,
    status: t.status,
    rrn: t.rrn || t.bankReferenceNo || t.utr,
    payerVpa: t.payerVpa,
    createdAt: t.createdAt || t.timestamp
  }))
};

fs.writeFileSync(
  'C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/live_verification_snapshot.json',
  JSON.stringify(snapshot, null, 2)
);
console.log('Saved live verification snapshot.');

await conn.close();
