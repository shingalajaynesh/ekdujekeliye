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

const octCols = await octDb.db.listCollections().toArray();
console.log('oct25 collections:');
for (const c of octCols) {
  const count = await octDb.collection(c.name).countDocuments();
  console.log(`  - ${c.name}: ${count} docs`);
}

const priCols = await priDb.db.listCollections().toArray();
console.log('\nprimary collections:');
for (const c of priCols) {
  const count = await priDb.collection(c.name).countDocuments();
  console.log(`  - ${c.name}: ${count} docs`);
}

// Check sample whatsapp message
const sampleMsg = await priDb.collection('whatsapp_messages').findOne({
  $or: [
    { templateName: { $regex: /pass/i } },
    { content: { $regex: /pass/i } },
    { 'metadata.inquiryId': { $exists: true } }
  ]
});
console.log('\nSample whatsapp message:', sampleMsg ? {
  recipient: sampleMsg.recipient,
  phone: sampleMsg.phone,
  templateName: sampleMsg.templateName,
  variables: sampleMsg.variables,
  metadata: sampleMsg.metadata,
  contentSnippet: sampleMsg.content?.substring(0, 150)
} : 'none');

// Check sample whatsapp conversation
const sampleConv = await priDb.collection('whatsapp_conversations').findOne({
  eventId: 'prog-25oct-mega-seminar-2026'
});
console.log('\nSample whatsapp conversation:', sampleConv ? {
  customerName: sampleConv.customerName,
  phone: sampleConv.phone,
  inquiryId: sampleConv.inquiryId,
  registrationId: sampleConv.registrationId,
  metadata: sampleConv.metadata
} : 'none');

// Check if there are other databases on this cluster
const adminDb = conn.useDb('admin');
try {
  const dbs = await adminDb.db.admin().listDatabases();
  console.log('\nAll databases on cluster:', dbs.databases.map(d => `${d.name} (${(d.sizeOnDisk/1024/1024).toFixed(2)} MB)`));
} catch (e) {
  console.log('Cannot list databases:', e.message);
}

await conn.close();
