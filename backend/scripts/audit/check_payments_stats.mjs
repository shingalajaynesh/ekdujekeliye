import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Load .env
const candidatePaths = [path.resolve('.env'), path.resolve('backend', '.env')];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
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

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

const octPmtStats = await octDb.collection('payments').aggregate([
  { $group: { _id: { provider: '$provider', status: '$status' }, count: { $sum: 1 }, totalAmt: { $sum: '$amount' } } }
]).toArray();

console.log('octDb payments breakdown:');
console.log(octPmtStats);

const priPmtStats = await priDb.collection('payments').aggregate([
  {
    $match: {
      $or: [{ eventId: 'prog-25oct-mega-seminar-2026' }, { eventId: 'couple-seminar-25-october-2026' }]
    }
  },
  { $group: { _id: { provider: '$provider', status: '$status' }, count: { $sum: 1 }, totalAmt: { $sum: '$amount' } } }
]).toArray();

console.log('priDb payments for Oct 25 breakdown:');
console.log(priPmtStats);

await conn.close();
