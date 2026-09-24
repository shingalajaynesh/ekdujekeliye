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

const fl010 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-FL-010' });
console.log('EKDL-FL-010:', JSON.stringify({
  inquiryId: fl010?.inquiryId,
  names: fl010?.husbandName + ' & ' + fl010?.wifeName + ' ' + fl010?.surname,
  phones: [fl010?.phoneNumber, fl010?.husband?.phone, fl010?.wife?.phone],
  tier: fl010?.zoneName,
  price: fl010?.zonePrice,
  status: fl010?.status,
  payment: fl010?.payment
}, null, 2));

const bl010 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-BL-010' });
console.log('EKDL-BL-010:', JSON.stringify({
  inquiryId: bl010?.inquiryId,
  names: bl010?.husbandName + ' & ' + bl010?.wifeName + ' ' + bl010?.surname,
  phones: [bl010?.phoneNumber, bl010?.husband?.phone, bl010?.wife?.phone],
  tier: bl010?.zoneName,
  price: bl010?.zonePrice,
  status: bl010?.status,
  payment: bl010?.payment
}, null, 2));

await conn.close();
