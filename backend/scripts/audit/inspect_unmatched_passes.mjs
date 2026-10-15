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

const payments = await octDb.collection('payments').find({ status: 'captured' }).toArray();
const payMap = new Map();
payments.forEach(p => {
  if (p.inquiryId) payMap.set(p.inquiryId, p);
});

// Also check primary DB payments
const priPayments = await priDb.collection('payments').find({}).toArray();
const priPayMap = new Map();
priPayments.forEach(p => {
  if (p.inquiryId) priPayMap.set(p.inquiryId, p);
  if (p.orderId) priPayMap.set(p.orderId, p);
});

console.log('Inspecting 20 passes without octDb payment:');
for (const p of passes) {
  if (!payMap.has(p.inquiryId)) {
    const priPay = priPayMap.get(p.inquiryId);
    console.log(`  - Pass: ${p.passId} | Inquiry: ${p.inquiryId} | RegId: ${p.registrationId} | PriPay: ${priPay ? `Found (${priPay.paymentId}, ₹${priPay.amount})` : 'None'}`);
  }
}

console.log('\nInspecting 34 passes without conversation:');
let foundGlobalConv = 0;
let foundMsg = 0;
for (const p of passes) {
  const globalConv = await priDb.collection('whatsapp_conversations').findOne({
    $or: [{ inquiryId: p.inquiryId }, { registrationId: p.registrationId }]
  });
  if (globalConv) {
    foundGlobalConv++;
  } else {
    // Check whatsapp_messages
    const msg = await priDb.collection('whatsapp_messages').findOne({
      $or: [
        { 'metadata.inquiryId': p.inquiryId },
        { 'metadata.registrationId': p.registrationId?.toString() },
        { recipient: p.inquiryId }
      ]
    });
    if (msg) {
      foundMsg++;
      console.log(`  - Inquiry: ${p.inquiryId} found in messages: phone: ${msg.phone}, recipient: ${msg.recipient}`);
    } else {
      console.log(`  - Pass: ${p.passId} | Inquiry: ${p.inquiryId} NOT found in convs or msgs`);
    }
  }
}
console.log(`Total passes with conversation anywhere in priDb: ${foundGlobalConv} / ${passes.length}`);
console.log(`Total passes found in whatsapp_messages: ${foundMsg}`);

await conn.close();
