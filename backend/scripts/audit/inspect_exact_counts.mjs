import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const candidatePaths = [
  path.resolve('.env'),
  path.resolve('backend', '.env')
];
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

const mainDb = conn.useDb('ekdujekeliye');
const octDb = conn.useDb('ekdujekeliye_oct25');

const mainSubCount = await mainDb.collection('submission').countDocuments();
const octSubCount = await octDb.collection('submission').countDocuments();
const mainProgCount = await mainDb.collection('program').countDocuments();
const octProgCount = await octDb.collection('program').countDocuments();
const staffCount = await mainDb.collection('staff_users').countDocuments();

const subBreakdown = await mainDb.collection('submission').aggregate([
  { $group: { _id: '$programId', count: { $sum: 1 } } },
  { $sort: { count: -1 } }
]).toArray();

const existingProgs = await mainDb.collection('program').find({}).toArray();
const octProgs = await octDb.collection('program').find({}).toArray();

console.log(JSON.stringify({
  mainSubCount,
  octSubCount,
  mainProgCount,
  octProgCount,
  staffCount,
  subBreakdown,
  existingProgs: existingProgs.map(p => ({ id: p.id, name: p.name, date: p.date })),
  octProgs: octProgs.map(p => ({ id: p.id, name: p.name, date: p.date }))
}, null, 2));

await conn.close();
