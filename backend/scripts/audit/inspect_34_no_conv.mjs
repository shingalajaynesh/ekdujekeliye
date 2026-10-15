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
const octDb = conn.useDb('ekdujekeliye_oct25');

const sampleInqs = ['EKDL-BL-002', 'EKDL-WH-0013', 'EKDL-FL-012', 'EKDL-HB-0017'];
for (const inq of sampleInqs) {
  const p = await octDb.collection('payments').findOne({ inquiryId: inq });
  console.log(`Payment for ${inq}:`, {
    paymentId: p?.paymentId,
    orderId: p?.orderId,
    amount: p?.amount,
    contact: p?.contact || p?.rawResponse?.contact,
    email: p?.email || p?.rawResponse?.email,
    notes: p?.rawResponse?.notes,
    card: p?.rawResponse?.card,
    vpa: p?.rawResponse?.vpa,
    rawNotes: p?.notes
  });
}

await conn.close();
