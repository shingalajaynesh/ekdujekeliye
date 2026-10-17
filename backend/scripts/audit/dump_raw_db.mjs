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

// Load parsed statements
const statementsPath = 'C:/Users/jayne/.gemini/antigravity-ide/brain/fae68bfd-41fc-47bb-acc2-5077d92e773e/scratch/parsed_statements.json';
const statementsData = JSON.parse(fs.readFileSync(statementsPath, 'utf-8'));
const bobCredits = statementsData.bob.transactions.filter(t => t.is_credit);
const eqCredits = statementsData.equitas.transactions.filter(t => t.is_credit);

console.log(`Loaded ${bobCredits.length} BOB credits, ${eqCredits.length} Equitas credits.`);

// Submissions
const octSubs = await octDb.collection('submission').find({}).toArray();
const priOctSubs = await priDb.collection('submission').find({
  $or: [
    { programId: 'prog-25oct-mega-seminar-2026' },
    { programId: 'couple-seminar-25-october-2026' },
    { programDate: '2026-10-25' }
  ]
}).toArray();

const allSubsMap = new Map();
priOctSubs.forEach(s => allSubsMap.set(s.inquiryId, { ...s, _db: 'ekdujekeliye' }));
octSubs.forEach(s => allSubsMap.set(s.inquiryId, { ...s, _db: 'ekdujekeliye_oct25' }));
const allSubs = Array.from(allSubsMap.values());

// Payments
const octPayments = await octDb.collection('payments').find({}).toArray();
const priPayments = await priDb.collection('payments').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ]
}).toArray();

console.log(`Total unique Oct 25 Submissions: ${allSubs.length}`);
console.log(`Total payments in oct25 DB: ${octPayments.length}`);
console.log(`Total payments in pri DB for Oct 25: ${priPayments.length}`);

// Let's inspect all payments in detail
const allPaymentsMap = new Map();
[...octPayments, ...priPayments].forEach(p => {
  const pId = p.paymentId || String(p._id);
  allPaymentsMap.set(pId, p);
});
const allPayments = Array.from(allPaymentsMap.values());
console.log(`Total unique payment records: ${allPayments.length}`);

// Save summary of submissions & payments to scratch
fs.writeFileSync('C:/Users/jayne/.gemini/antigravity-ide/brain/fae68bfd-41fc-47bb-acc2-5077d92e773e/scratch/raw_db_dump.json', JSON.stringify({
  submissionsCount: allSubs.length,
  paymentsCount: allPayments.length,
  submissions: allSubs,
  payments: allPayments
}, null, 2));

console.log('Saved raw_db_dump.json.');

await conn.close();
