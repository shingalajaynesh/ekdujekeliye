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

const fl050 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-FL-050' });
console.log('=== EKDL-FL-050 ===');
console.log(JSON.stringify(fl050?.payment, null, 2));

const fl131 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-FL-131' });
console.log('\n=== EKDL-FL-131 ===');
console.log('Status:', fl131?.status);
console.log('Zone:', fl131?.zoneName, fl131?.zonePrice);
console.log('Payment:', JSON.stringify(fl131?.payment, null, 2));
console.log('Upgrades:', JSON.stringify(fl131?.upgradeHistory, null, 2));

await conn.close();
