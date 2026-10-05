import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

// Read .env directly
const envPath = path.resolve('.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
});

async function check() {
  const dbUri = env.PROD_MONGO_URI || env.MONGO_URI;
  console.log('Connecting to database...');
  await mongoose.connect(dbUri);

  const statusCounts = await mongoose.connection.db.collection('whatsapp_messages').aggregate([
    { $match: { templateName: 'edkl_sponsorship_pro_v2' } },
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]).toArray();

  console.log('Status breakdown for edkl_sponsorship_pro_v2 in DB:');
  console.log(JSON.stringify(statusCounts, null, 2));

  const sampleMessages = await mongoose.connection.db.collection('whatsapp_messages').find({
    templateName: 'edkl_sponsorship_pro_v2'
  }).limit(10).toArray();

  console.log('\nSample 10 Records:');
  sampleMessages.forEach(m => {
    console.log(`Phone: ${m.recipientPhone} | Status: ${m.status} | ProviderMsgId: ${m.providerMessageId} | ErrorCode: ${m.providerErrorCode} | Error: ${m.providerErrorMessage || m.error}`);
  });

  const errorCounts = await mongoose.connection.db.collection('whatsapp_messages').aggregate([
    { $match: { templateName: 'edkl_sponsorship_pro_v2', status: 'FAILED' } },
    { $group: { _id: { code: '$providerErrorCode', msg: '$providerErrorMessage' }, count: { $sum: 1 } } },
    { $sort: { count: -1 } }
  ]).toArray();

  console.log('\nExact Breakdown of Failed Messages by Meta Error Code:');
  console.log(JSON.stringify(errorCounts, null, 2));

  await mongoose.disconnect();
}

check().catch(console.error);
