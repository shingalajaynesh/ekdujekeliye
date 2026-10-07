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

const statuses = await octDb.collection('submission').aggregate([
  { $group: { _id: '$status', count: { $sum: 1 } } }
]).toArray();
console.log('Statuses in ekdujekeliye_oct25.submission:');
console.log(statuses);

const passesByStatus = await octDb.collection('submissions').aggregate([
  { $group: { _id: '$status', count: { $sum: 1 } } }
]).toArray();
console.log('Statuses in ekdujekeliye_oct25.submissions:');
console.log(passesByStatus);

const sample = await octDb.collection('submission').findOne({ status: 'approved' });
console.log('Sample keys:', Object.keys(sample));
console.log('Sample data:', {
  tier: sample.tier,
  tierName: sample.tierName,
  tierId: sample.tierId,
  zone: sample.zone,
  selectedTier: sample.selectedTier,
  amount: sample.amount,
  totalAmount: sample.totalAmount,
  passAmount: sample.passAmount,
  paymentAmount: sample.paymentAmount,
  gate: sample.gate
});

const zoneBreakdown = await octDb.collection('submission').aggregate([
  { $match: { status: 'approved' } },
  { $group: { _id: { zoneId: '$zoneId', zoneName: '$zoneName', zonePrice: '$zonePrice', gate: '$gate' }, count: { $sum: 1 } } },
  { $sort: { count: -1 } }
]).toArray();
console.log('Approved by Zone breakdown:');
console.log(zoneBreakdown);

const paymentsCount = await octDb.collection('payments').countDocuments({ status: { $in: ['captured', 'authorized', 'verified', 'paid'] } });
console.log('Successful payments count:', paymentsCount);

process.exit(0);
