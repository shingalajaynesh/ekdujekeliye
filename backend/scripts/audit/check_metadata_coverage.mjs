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

// Get all active passes for oct 25
const passes = await priDb.collection('passes').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ],
  status: { $ne: 'CANCELLED' }
}).toArray();

console.log(`Total active passes: ${passes.length}`);

// Get all captured payments
const payments = await octDb.collection('payments').find({ status: 'captured' }).toArray();
const payMap = new Map();
payments.forEach(p => {
  if (p.inquiryId) payMap.set(p.inquiryId, p);
});

// Get all whatsapp conversations
const convs = await priDb.collection('whatsapp_conversations').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ]
}).toArray();
const convMap = new Map();
convs.forEach(c => {
  if (c.inquiryId) convMap.set(c.inquiryId, c);
  if (c.registrationId) convMap.set(c.registrationId.toString(), c);
});

// Check coverage
let missingPayment = 0;
let missingConv = 0;
let missingName = 0;
let missingPhone = 0;

passes.forEach(p => {
  const pay = payMap.get(p.inquiryId);
  if (!pay) missingPayment++;
  const conv = convMap.get(p.inquiryId) || convMap.get(p.registrationId?.toString());
  if (!conv) {
    missingConv++;
  } else {
    if (!conv.customerName) missingName++;
    if (!conv.phone) missingPhone++;
  }
});

console.log(`Passes count: ${passes.length}`);
console.log(`Missing payment: ${missingPayment}`);
console.log(`Missing conversation: ${missingConv}`);
console.log(`Missing customerName in conversation: ${missingName}`);
console.log(`Missing phone in conversation: ${missingPhone}`);

// Also sample a few conversations to see format of customerName
console.log('\nSample conversation customerNames:');
convs.slice(0, 15).forEach(c => {
  console.log(`  - ${c.inquiryId}: "${c.customerName}" | phone: ${c.phone}`);
});

await conn.close();
