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

const inqs = ['EKDL-BL-001', 'EKDL-HB-0512'];
for (const inq of inqs) {
  const pass = await priDb.collection('passes').findOne({ inquiryId: inq });
  console.log(`\nPass for ${inq}:`, pass);
  const conv = await priDb.collection('whatsapp_conversations').findOne({ inquiryId: inq });
  console.log(`Conv for ${inq}:`, conv);
  
  // Search webhook_events
  const wh = await priDb.collection('webhook_events').find({
    $or: [
      { 'payload.payment.entity.notes.inquiryId': inq },
      { 'payload.payment.entity.notes.registrationId': pass?.registrationId?.toString() }
    ]
  }).toArray();
  console.log(`Webhook events for ${inq}: ${wh.length}`);
}

// Let's also check all passes in passes collection: how many passes have inquiryId?
const allPasses = await priDb.collection('passes').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ]
}).toArray();
console.log(`\nTotal passes for Oct 25: ${allPasses.length}`);
const passStatusCounts = {};
allPasses.forEach(p => {
  passStatusCounts[p.status] = (passStatusCounts[p.status] || 0) + 1;
});
console.log('Pass statuses:', passStatusCounts);

await conn.close();
