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
const priDb = conn.useDb('ekdujekeliye');

const passes = await priDb.collection('passes').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ],
  status: { $ne: 'CANCELLED' }
}).toArray();

const convs = await priDb.collection('whatsapp_conversations').find({}).toArray();
const convMap = new Map();
convs.forEach(c => {
  if (c.inquiryId) convMap.set(c.inquiryId, c);
  if (c.registrationId) convMap.set(c.registrationId.toString(), c);
});

const payments = await octDb.collection('payments').find({}).toArray();
const payMap = new Map();
payments.forEach(p => {
  if (p.inquiryId) payMap.set(p.inquiryId, p);
});

const noConvPasses = passes.filter(p => !convMap.has(p.inquiryId) && !convMap.has(p.registrationId?.toString()));
console.log(`Found ${noConvPasses.length} passes without conversation.`);

noConvPasses.forEach(p => {
  const pay = payMap.get(p.inquiryId);
  console.log(`- Pass: ${p.passId} | Inq: ${p.inquiryId} | RegId: ${p.registrationId} | Pay: ${pay ? `₹${pay.amount} (Contact: ${pay.contact || pay.rawResponse?.contact}, Email: ${pay.email || pay.rawResponse?.email}, VPA: ${pay.rawResponse?.vpa})` : 'NO_PAYMENT'}`);
});

await conn.close();
