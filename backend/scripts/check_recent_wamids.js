import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function check() {
  const uri = process.env.PROD_MONGO_URI || env.MONGO_URI;
  await mongoose.connect(uri);

  const targets = [
    'wamid.HBgMOTE4MzIwNTk0ODI5FQIAERgSNzIxODI1Q0IyMjRDNjQxQTVEAA==',
    'wamid.HBgMOTE4MzIwNTk0ODI5FQIAERgSRDU0MjUyNUU5QTRCM0Q2OTQxAA==',
    'wamid.HBgMOTE4MzIwNTk0ODI5FQIAERgSOTM4NzAzOERBMEY3OUVENzUzAA=='
  ];

  console.log('Querying DB for targets...');
  const found = await mongoose.connection.db.collection('whatsapp_messages').find({
    providerMessageId: { $in: targets }
  }).toArray();
  console.log('Found targeted messages:', JSON.stringify(found, null, 2));

  console.log('\nQuerying last 5 messages for recipient 8320594829...');
  const byPhone = await mongoose.connection.db.collection('whatsapp_messages').find({
    $or: [
      { recipientPhone: /8320594829/ },
      { recipientPhone: /83\*\*\*\*29/ }
    ]
  }).sort({ updatedAt: -1 }).limit(5).toArray();
  console.log('Found by phone:', JSON.stringify(byPhone, null, 2));

  await mongoose.disconnect();
}

check().catch(console.error);
