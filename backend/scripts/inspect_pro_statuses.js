import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function check() {
  const dbUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI || env.MONGO_URI;
  await mongoose.connect(dbUri);

  const statusCounts = await mongoose.connection.db.collection('whatsapp_messages').aggregate([
    { $match: { templateName: 'edkl_surat_25oct_pro_video_v1' } },
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]).toArray();

  console.log('Status breakdown for edkl_surat_25oct_pro_video_v1:');
  console.log(JSON.stringify(statusCounts, null, 2));

  // If there are FAILED records, inspect sample errors
  const failedSamples = await mongoose.connection.db.collection('whatsapp_messages').find({
    templateName: 'edkl_surat_25oct_pro_video_v1',
    status: 'FAILED'
  }).limit(5).toArray();

  if (failedSamples.length > 0) {
    console.log('\nSample Failed Records:');
    failedSamples.forEach(f => {
      console.log(`Phone: ${f.recipientPhone} | ErrorCode: ${f.providerErrorCode} | ErrorMsg: ${f.providerErrorMessage || f.error || f.status}`);
    });
  }

  await mongoose.disconnect();
}

check().catch(console.error);
