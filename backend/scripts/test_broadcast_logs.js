import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function test() {
  const dbUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI || env.MONGO_URI;
  await mongoose.connect(dbUri);

  const filter = {
    $or: [
      { trigger: { $in: ['marketing_broadcast', 'bhavnagar_marketing_broadcast', 'surat_25oct_marketing_broadcast', 'surat_25oct_pro_broadcast', 'jamnagar_hall_pass_broadcast', 'jamnagar_hall_pass_broadcast_retry', 'broadcast_13sep_advisory', 'vadodara_gallery_broadcast'] } },
      { templateCategory: 'MARKETING' },
      { templateName: { $in: ['edkl_jamnagar_hall_pass_v1', 'edkl_13sep_special_evening_v1', 'edkl_13sep_special_evening_mkt_v1', 'edkl_vadodara_photos_utility_v1', 'edkl_bhavnagar_19sep_invite_v1', 'edkl_surat_25oct_couple_exp_v1', 'edkl_surat_25oct_pro_video_v1'] } },
      { idempotencyKey: { $regex: '^(MKT_BROADCAST|JAMNAGAR|BROADCAST_13SEP|VADODARA_GALLERY|BHAVNAGAR|SURAT|broadcast-surat)' } }
    ]
  };

  const logs = await mongoose.connection.db.collection('whatsapp_messages').find(filter)
    .sort({ sentAt: -1, createdAt: -1 })
    .limit(10)
    .toArray();

  console.log('Top 10 broadcast logs when sorted by sentAt desc:');
  logs.forEach(l => {
    console.log(`- ${l.customerName} | ${l.recipientPhone} | ${l.templateName} | Status: ${l.status} | SentAt: ${l.sentAt}`);
  });

  await mongoose.disconnect();
}

test().catch(console.error);
