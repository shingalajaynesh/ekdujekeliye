import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function verify() {
  await mongoose.connect(env.PROD_MONGO_URI || env.MONGO_URI, { family: 4 });
  const col = mongoose.connection.db.collection('whatsapp_messages');
  
  const total = await col.countDocuments({
    templateName: 'edkl_vadodara_photos_utility_v1'
  });
  
  const statuses = await col.aggregate([
    { $match: { templateName: 'edkl_vadodara_photos_utility_v1' } },
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]).toArray();

  const campaignsAgg = await col.aggregate([
    { $match: { templateName: 'edkl_vadodara_photos_utility_v1' } },
    {
      $group: {
        _id: '$templateName',
        totalRecipients: { $sum: 1 },
        sentCount: { $sum: { $cond: [{ $in: ['$status', ['SENT', 'DELIVERED', 'READ']] }, 1, 0] } },
        deliveredCount: { $sum: { $cond: [{ $in: ['$status', ['DELIVERED', 'READ']] }, 1, 0] } },
        readCount: { $sum: { $cond: [{ $eq: ['$status', 'READ'] }, 1, 0] } },
        failedCount: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } }
      }
    }
  ]).toArray();

  const sample = await col.find({ templateName: 'edkl_vadodara_photos_utility_v1' })
    .sort({ createdAt: -1 })
    .limit(3)
    .toArray();

  console.log('====================================================');
  console.log('VADODARA PHOTO GALLERY BROADCAST AUDIT & SUPER ADMIN STATUS');
  console.log('====================================================');
  console.log(`Total Records in DB: ${total}`);
  console.log('Status Breakdown   :', JSON.stringify(statuses, null, 2));
  console.log('Campaign Metrics   :', JSON.stringify(campaignsAgg, null, 2));
  console.log('\nLatest 3 Records:');
  sample.forEach((s, idx) => {
    console.log(`[${idx + 1}] Recipient: ${s.recipientMasked} | Name: ${s.templateParameters?.customerName} | Status: ${s.status} | WAMID: ${s.providerMessageId}`);
  });
  console.log('====================================================');

  await mongoose.disconnect();
}

verify().catch(console.error);
