import fs from 'fs';
import path from 'path';
import { MongoClient } from 'mongodb';

const envContent = fs.readFileSync(path.resolve('.env'), 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim().replace(/^"|"$/g, '');
  }
});

const uri = env.PROD_MONGO_URI || env.MONGO_URI;
const client = new MongoClient(uri);
await client.connect();
const db = client.db('ekdujekeliye');

const count = await db.collection('whatsapp_messages').countDocuments({
  idempotencyKey: { $regex: '^BHAVNAGAR_08OCT_1DAY_' }
});
console.log('Verified Broadcast count in MongoDB:', count);

const sample = await db.collection('whatsapp_messages').findOne({
  idempotencyKey: { $regex: '^BHAVNAGAR_08OCT_1DAY_' }
});
console.log('Sample record:', {
  customerName: sample?.customerName,
  maskedPhone: sample?.maskedPhone,
  status: sample?.status,
  templateName: sample?.templateName,
  providerMessageId: sample?.providerMessageId,
  sentAt: sample?.sentAt
});

await client.close();
