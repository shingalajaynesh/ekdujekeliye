import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function check() {
  const dbUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI || env.MONGO_URI;
  await mongoose.connect(dbUri);

  const countOld = await mongoose.connection.db.collection('whatsapp_messages').countDocuments({
    templateName: 'edkl_surat_25oct_couple_exp_v1'
  });

  const countNew = await mongoose.connection.db.collection('whatsapp_messages').countDocuments({
    templateName: 'edkl_surat_25oct_pro_video_v1'
  });

  const countProTrigger = await mongoose.connection.db.collection('whatsapp_messages').countDocuments({
    trigger: 'surat_25oct_pro_broadcast'
  });

  console.log('=== DATABASE VERIFICATION REPORT ===');
  console.log('Old Template (edkl_surat_25oct_couple_exp_v1) Total Sent:', countOld);
  console.log('New Template (edkl_surat_25oct_pro_video_v1) Total Sent:', countNew);
  console.log('Campaign Trigger (surat_25oct_pro_broadcast) Total Sent:', countProTrigger);

  // Check the last 3 messages sent
  const last3 = await mongoose.connection.db.collection('whatsapp_messages').find({
    trigger: 'surat_25oct_pro_broadcast'
  }).sort({ sentAt: -1 }).limit(3).toArray();

  console.log('\nLast 3 Sent Records:');
  last3.forEach(m => {
    console.log(`- Recipient: ${m.recipientPhone} (${m.customerName}) | Template: ${m.templateName} | MsgId: ${m.providerMessageId} | SentAt: ${m.sentAt}`);
  });

  await mongoose.disconnect();
}

check().catch(console.error);
