import fs from 'fs';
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
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();

const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

const octSubs = await octDb.collection('submission').find({}).toArray();
console.log('oct25 DB submission count:', octSubs.length);

const priSubs25 = await priDb.collection('submission').find({
  $or: [
    { programId: 'prog-25oct-mega-seminar-2026' },
    { programId: 'couple-seminar-25-october-2026' },
    { programDate: '2026-10-25' },
    { date: '2026-10-25' }
  ]
}).toArray();
console.log('pri DB submissions for 25 Oct:', priSubs25.length);

// Check if any in priSubs25 are NOT in octSubs
const octInqs = new Set(octSubs.map(s => s.inquiryId));
const priNotInOct = priSubs25.filter(s => !octInqs.has(s.inquiryId));
console.log('pri DB submissions NOT in octSubs:', priNotInOct.length);

// Also check passes, payments, registrations
for (const coll of ['submissions', 'registrations', 'passes', 'payments']) {
  const c1 = await octDb.collection(coll).countDocuments();
  const c2 = await priDb.collection(coll).countDocuments();
  console.log(`Collection [${coll}]: oct25 = ${c1}, pri = ${c2}`);
}

process.exit(0);
