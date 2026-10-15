import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Parse env
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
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
const priDb = conn.useDb('ekdujekeliye');

const inqs = ['EKDL-WH-0001', 'EKDL-FL-010', 'EKDL-BL-004', 'EKDL-FL-131'];
for (const inq of inqs) {
  const p = await priDb.collection('passes').find({ inquiryId: inq }).toArray();
  console.log(`Passes for ${inq}:`, p.map(x => ({ id: x.passId, status: x.status, eventId: x.eventId, regId: x.registrationId })));
}

await conn.close();
