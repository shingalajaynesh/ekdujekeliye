import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function main() {
  const dbUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI || env.MONGO_URI;
  await mongoose.connect(dbUri);
  const col = mongoose.connection.db.collection('whatsapp_messages');

  const res = await col.updateMany(
    { templateName: 'edkl_surat_25oct_pro_video_v1', createdAt: { $exists: false } },
    [{ $set: { createdAt: '$sentAt' } }]
  );
  console.log(`Backfilled createdAt on ${res.modifiedCount} records.`);

  const remaining = await col.countDocuments({
    templateName: 'edkl_surat_25oct_pro_video_v1',
    createdAt: { $exists: false }
  });
  console.log(`Remaining without createdAt: ${remaining}`);

  // Also check if any other messages in collection lack createdAt
  const anyRemaining = await col.countDocuments({ createdAt: { $exists: false } });
  console.log(`Any messages in entire DB without createdAt: ${anyRemaining}`);
  if (anyRemaining > 0) {
    const res2 = await col.updateMany(
      { createdAt: { $exists: false } },
      [{ $set: { createdAt: { $ifNull: ['$sentAt', new Date()] } } }]
    );
    console.log(`Backfilled remaining ${res2.modifiedCount} records across all templates.`);
  }

  await mongoose.disconnect();
}

main().catch(console.error);
