import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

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
console.log('Connecting to MongoDB Atlas (read-only snapshot)...');
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();

const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

console.log('Fetching oct25 collections...');
const octSubs = await octDb.collection('submission').find({}).toArray();
const octPayments = await octDb.collection('payments').find({}).toArray();
const octProgram = await octDb.collection('program').find({}).toArray();
const octPromo = await octDb.collection('promo_codes').find({}).toArray();
const octTracking = await octDb.collection('tracking_links').find({}).toArray();

console.log(`oct25 counts: Submissions=${octSubs.length}, Payments=${octPayments.length}, Programs=${octProgram.length}`);

console.log('Fetching primary DB collections for 25 Oct...');
const priSubs = await priDb.collection('submission').find({
  $or: [
    { programId: 'prog-25oct-mega-seminar-2026' },
    { programId: 'couple-seminar-25-october-2026' },
    { programDate: '2026-10-25' },
    { date: '2026-10-25' }
  ]
}).toArray();

const priPayments = await priDb.collection('payments').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ]
}).toArray();

const team100Members = await priDb.collection('team100_members').find({}).toArray();
console.log(`pri counts for 25 Oct: Submissions=${priSubs.length}, Payments=${priPayments.length}, Team100Members=${team100Members.length}`);

// Merge submissions safely
const subsMap = new Map();
priSubs.forEach(s => subsMap.set(s.inquiryId, { ...s, _dbSource: 'ekdujekeliye' }));
octSubs.forEach(s => subsMap.set(s.inquiryId, { ...s, _dbSource: 'ekdujekeliye_oct25' }));
const allSubs = Array.from(subsMap.values());

// Merge payments safely
const paymentsMap = new Map();
priPayments.forEach(p => paymentsMap.set(p.paymentId || p._id.toString(), { ...p, _dbSource: 'ekdujekeliye' }));
octPayments.forEach(p => paymentsMap.set(p.paymentId || p._id.toString(), { ...p, _dbSource: 'ekdujekeliye_oct25' }));
const allPayments = Array.from(paymentsMap.values());

console.log(`Merged Total Unique Submissions: ${allSubs.length}`);
console.log(`Merged Total Unique Payments: ${allPayments.length}`);

const snapshot = {
  metadata: {
    auditEvent: 'EK DUJE KE LIYE — 25 OCTOBER 2026',
    extractedAt: new Date().toISOString(),
    auditCutoff: new Date().toISOString(),
    mongoCluster: 'Production MongoDB Atlas',
    dbs: ['ekdujekeliye_oct25', 'ekdujekeliye']
  },
  eventProgram: octProgram[0] || null,
  submissions: allSubs,
  payments: allPayments,
  team100Members: team100Members,
  promoCodes: octPromo,
  trackingLinks: octTracking
};

const outDir = 'd:/WEBSITE DEVELOPMENT/ekdujekeliye/audit-output/25-oct-2026';
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'raw_db_snapshot.json'), JSON.stringify(snapshot, null, 2), 'utf-8');
console.log(`Successfully saved snapshot to ${outDir}/raw_db_snapshot.json`);

process.exit(0);
