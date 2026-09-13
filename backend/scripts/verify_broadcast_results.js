import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function verify() {
  await mongoose.connect(env.PROD_MONGO_URI || env.MONGO_URI, { family: 4 });
  const col = mongoose.connection.db.collection('whatsapp_messages');
  
  const total = await col.countDocuments({
    templateName: 'edkl_13sep_special_evening_mkt_v1'
  });
  
  const statuses = await col.aggregate([
    { $match: { templateName: 'edkl_13sep_special_evening_mkt_v1' } },
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]).toArray();

  const campaignsAgg = await col.aggregate([
    { $match: { templateName: 'edkl_13sep_special_evening_mkt_v1' } },
    {
      $group: {
        _id: '$templateName',
        totalRecipients: { $sum: 1 },
        sentCount: { $sum: { $cond: [{ $in: ['$status', ['SENT', 'DELIVERED', 'READ']] }, 1, 0] } },
        deliveredCount: { $sum: { $cond: [{ $in: ['$status', ['SENT', 'DELIVERED', 'READ']] }, 1, 0] } },
        readCount: { $sum: { $cond: [{ $eq: ['$status', 'READ'] }, 1, 0] } },
        failedCount: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } }
      }
    }
  ]).toArray();
  console.log('Super Admin Campaign Summary:', JSON.stringify(campaignsAgg, null, 2));

  console.log('Sample Recent Record:');
  if (sample[0]) {
    console.log(`- Recipient: ${sample[0].recipientPhone} (${sample[0].recipientMasked})`);
    console.log(`- Customer: ${sample[0].templateParameters?.customerName}`);
    console.log(`- Status: ${sample[0].status}`);
    console.log(`- WAMID: ${sample[0].providerMessageId}`);
    console.log(`- Trigger: ${sample[0].trigger}`);
  }
  console.log('====================================================');

  await mongoose.disconnect();
}

verify().catch(console.error);
