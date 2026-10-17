import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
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
console.log('Connecting to MongoDB Atlas...');
await mongoose.connect(mongoUri, { family: 4, serverSelectionTimeoutMS: 8000 });
console.log('Connected.');

const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
const priDb = mongoose.connection.useDb('ekdujekeliye');

// Projection excluding large image/photo payloads
const projection = {
  photos: 0,
  photo: 0,
  photoUrl: 0,
  husbandPhoto: 0,
  wifePhoto: 0,
  couplePhoto: 0,
  selfie: 0,
  image: 0,
  media: 0
};

console.log('Fetching octSubs (excluding photo buffers)...');
const t1 = Date.now();
const octSubs = await octDb.collection('submission').find({}, { projection }).toArray();
console.log(`Fetched ${octSubs.length} octSubs in ${Date.now() - t1}ms`);

console.log('Fetching octPayments...');
const t2 = Date.now();
const octPayments = await octDb.collection('payments').find({}).toArray();
console.log(`Fetched ${octPayments.length} octPayments in ${Date.now() - t2}ms`);

console.log('Fetching priSubs for 25 Oct...');
const t3 = Date.now();
const priSubs = await priDb.collection('submission').find({
  $or: [
    { programId: 'prog-25oct-mega-seminar-2026' },
    { programId: 'couple-seminar-25-october-2026' },
    { programDate: '2026-10-25' }
  ]
}, { projection }).toArray();
console.log(`Fetched ${priSubs.length} priSubs in ${Date.now() - t3}ms`);

console.log('Fetching priPayments for 25 Oct...');
const t4 = Date.now();
const priPayments = await priDb.collection('payments').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ]
}).toArray();
console.log(`Fetched ${priPayments.length} priPayments in ${Date.now() - t4}ms`);

console.log('Fetching Team 100 members...');
const team100 = await priDb.collection('team100_members').find({}).toArray();
console.log(`Fetched ${team100.length} Team100 members`);

// Merge
const subsMap = new Map();
priSubs.forEach(s => subsMap.set(s.inquiryId, { ...s, _dbSource: 'ekdujekeliye' }));
octSubs.forEach(s => subsMap.set(s.inquiryId, { ...s, _dbSource: 'ekdujekeliye_oct25' }));
const allSubs = Array.from(subsMap.values());

const paymentsMap = new Map();
priPayments.forEach(p => paymentsMap.set(p.paymentId || p._id.toString(), { ...p, _dbSource: 'ekdujekeliye' }));
octPayments.forEach(p => paymentsMap.set(p.paymentId || p._id.toString(), { ...p, _dbSource: 'ekdujekeliye_oct25' }));
const allPayments = Array.from(paymentsMap.values());

console.log(`\nTOTAL UNIQUE 25 OCT SUBMISSIONS: ${allSubs.length}`);
console.log(`TOTAL UNIQUE 25 OCT PAYMENTS: ${allPayments.length}`);

const snapshot = {
  metadata: {
    auditEvent: 'EK DUJE KE LIYE — 25 OCTOBER 2026',
    extractedAt: new Date().toISOString(),
    auditCutoff: new Date().toISOString(),
    mongoCluster: 'Production MongoDB Atlas',
    dbs: ['ekdujekeliye_oct25', 'ekdujekeliye']
  },
  submissions: allSubs,
  payments: allPayments,
  team100Members: team100
};

const outDir = 'd:/WEBSITE DEVELOPMENT/ekdujekeliye/audit-output/25-oct-2026';
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'raw_db_snapshot.json'), JSON.stringify(snapshot, null, 2), 'utf-8');
console.log(`\nSuccessfully saved complete snapshot to ${outDir}/raw_db_snapshot.json`);

process.exit(0);
