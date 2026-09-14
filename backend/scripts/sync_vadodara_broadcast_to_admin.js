import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function syncVadodaraBroadcast() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const col = mongoose.connection.db.collection('whatsapp_messages');

  const count = await col.countDocuments({ templateName: 'edkl_vadodara_photos_utility_v1' });
  console.log(`Found ${count} messages with template "edkl_vadodara_photos_utility_v1".`);

  const res = await col.updateMany(
    { templateName: 'edkl_vadodara_photos_utility_v1' },
    {
      $set: {
        trigger: 'broadcast_13sep_advisory'
      }
    }
  );

  console.log(`Updated ${res.modifiedCount} records to trigger: "broadcast_13sep_advisory".`);

  // Verify sample
  const sample = await col.findOne({ templateName: 'edkl_vadodara_photos_utility_v1' });
  console.log('Sample updated record:', {
    messageId: sample.messageId,
    recipient: sample.recipientMasked,
    customerName: sample.templateParameters?.customerName,
    template: sample.templateName,
    trigger: sample.trigger,
    status: sample.status
  });

  await mongoose.disconnect();
}

syncVadodaraBroadcast().catch(console.error);
