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

console.log('--- Checking all pending registrations for Equitas payer names ---');
const pending = await octDb.collection('submission').find({ status: 'pending' }).toArray();
for (const p of pending) {
  const text = JSON.stringify(p).toLowerCase();
  for (const kw of ['champaneriya', 'anjali', 'ragini', 'rajput', 'dodiya', 'jaysri', 'jayshree', 'trupti', 'kamlesh', 'sipai', 'amin', 'hetal']) {
    if (text.includes(kw)) {
      console.log(`Keyword '${kw}' matched in pending: ${p.inquiryId} | ${p.husbandName} & ${p.wifeName} ${p.surname} | Phone: ${p.phoneNumber} | Tier: ${p.zoneName} (₹${p.zonePrice})`);
    }
  }
}

await conn.close();
