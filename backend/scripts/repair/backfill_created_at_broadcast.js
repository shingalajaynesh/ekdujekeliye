import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function backfill() {
  const dbUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI || env.MONGO_URI;
  await mongoose.connect(dbUri);

  const res = await mongoose.connection.db.collection('whatsapp_messages').updateMany(
    { trigger: 'surat_25oct_pro_broadcast', createdAt: { $exists: false } },
    [{ $set: { createdAt: '$sentAt' } }]
  );
  console.log(`Backfilled createdAt on ${res.modifiedCount} records.`);

  // Also verify first 3 records sorted by createdAt desc
  const latest = await mongoose.connection.db.collection('whatsapp_messages').find({})
    .sort({ createdAt: -1 })
    .limit(3)
    .toArray();

  console.log('\nTop 3 records by createdAt:');
  latest.forEach(m => {
    console.log(`- ${m.recipientPhone} | Template: ${m.templateName} | CreatedAt: ${m.createdAt} | SentAt: ${m.sentAt}`);
  });

  await mongoose.disconnect();
}

backfill().catch(console.error);
