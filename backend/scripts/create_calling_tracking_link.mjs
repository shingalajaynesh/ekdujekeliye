import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];

let envContent = '';
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, 'utf-8');
    break;
  }
}

const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
});

const mongoUri = env.PROD_MONGO_URI || env.MONGO_URI || process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!mongoUri) {
  console.error('No Mongo URI found!');
  process.exit(1);
}

console.log('Connecting to MongoDB...');
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
const priDb = conn.useDb('ekdujekeliye');
const octDb = conn.useDb('ekdujekeliye_oct25');

const trackingLinkData = {
  name: 'Calling EKDL',
  code: 'EKDL',
  phone: '',
  programId: 'prog-25oct-mega-seminar-2026',
  programName: 'Ek Duje Ke Liye - World Record Couple Seminar',
  targetZoneId: 'zone-heartbeat',
  targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
  targetPrice: 999,
  paymentMode: 'ONLINE_ONLY',
  status: 'ACTIVE',
  clickCount: 0,
  notes: 'Calling Team Official Campaign Link - Razorpay Online Only (₹999)',
  createdBy: 'superadmin'
};

console.log('Upserting tracking link in primary DB (ekdujekeliye)...');
const priRes = await priDb.collection('tracking_links').findOneAndUpdate(
  { code: trackingLinkData.code },
  {
    $setOnInsert: { createdAt: new Date() },
    $set: { ...trackingLinkData, updatedAt: new Date() }
  },
  { upsert: true, returnDocument: 'after' }
);
console.log('Primary DB result:', priRes ? priRes.code || 'Upserted' : 'Done');

console.log('Upserting tracking link in Oct 25 DB (ekdujekeliye_oct25)...');
const octRes = await octDb.collection('tracking_links').findOneAndUpdate(
  { code: trackingLinkData.code },
  {
    $setOnInsert: { createdAt: new Date() },
    $set: { ...trackingLinkData, updatedAt: new Date() }
  },
  { upsert: true, returnDocument: 'after' }
);
console.log('Oct 25 DB result:', octRes ? octRes.code || 'Upserted' : 'Done');

// Verify both
const priDoc = await priDb.collection('tracking_links').findOne({ code: 'EKDL' });
const octDoc = await octDb.collection('tracking_links').findOne({ code: 'EKDL' });

console.log('\n=== VERIFICATION ===');
console.log('Primary DB Link:', JSON.stringify(priDoc, null, 2));
console.log('Oct25 DB Link:', JSON.stringify(octDoc, null, 2));

await conn.close();
console.log('\nFinished successfully!');
