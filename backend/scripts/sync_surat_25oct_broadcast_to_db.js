/**
 * Sync Surat 25-Oct Broadcast Campaign to MongoDB whatsapp_messages Collection
 * This ensures the broadcast and all 4,762 delivery logs appear in EventOS Super Admin WhatsApp Center.
 */

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

const STATE_FILE = path.resolve('CSV/broadcast_state_surat_25oct.json');
const NAME_MAP_FILE = path.resolve('CSV/phone_to_name_map.json');

const TEMPLATE_NAME = 'edkl_surat_25oct_couple_exp_v1';
const VIDEO_URL = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/campaigns/surat-25oct-couples-teaser.mp4';

async function syncToDatabase(dbUri, dbLabel) {
  if (!dbUri) return;
  console.log(`\n========================================================`);
  console.log(`SYNCING SURAT 25-OCT BROADCAST TO [${dbLabel}]`);
  console.log(`========================================================`);

  const conn = await mongoose.createConnection(dbUri, { family: 4 }).asPromise();
  const col = conn.collection('whatsapp_messages');

  const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  const phoneToName = fs.existsSync(NAME_MAP_FILE) ? JSON.parse(fs.readFileSync(NAME_MAP_FILE, 'utf8')) : {};

  const sentPhones = Object.keys(state.sent);
  console.log(`Found ${sentPhones.length} successfully sent messages in state file.`);

  const batchSize = 500;
  let totalInsertedOrUpdated = 0;

  for (let i = 0; i < sentPhones.length; i += batchSize) {
    const chunk = sentPhones.slice(i, i + batchSize);
    const ops = chunk.map((phone) => {
      const entry = state.sent[phone];
      const phone10 = phone.slice(-10);
      const fullPhone = `91${phone10}`;
      const masked = fullPhone.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2');
      const customerName = phoneToName[phone10] || 'Respected Couple';
      const sentTime = entry.sentAt ? new Date(entry.sentAt) : new Date();

      const doc = {
        messageId: entry.messageId,
        providerMessageId: entry.messageId,
        recipientPhone: fullPhone,
        recipientMasked: masked,
        templateName: TEMPLATE_NAME,
        templateCategory: 'MARKETING',
        templateLanguage: 'gu',
        trigger: 'surat_25oct_marketing_broadcast',
        type: 'MARKETING_INVITATION',
        status: 'SENT',
        idempotencyKey: `SURAT_25OCT_${phone10}`,
        templateParameters: { customerName },
        content: '❤️💫 એક તક… તમારા સંબંધને ફરી એકવાર ઉજવવાની! 💫❤️ (Surat 25 Oct Couple Seminar)',
        sentAt: sentTime,
        createdAt: sentTime,
        updatedAt: new Date(),
        payload: {
          videoUrl: VIDEO_URL,
          coupleName: customerName
        }
      };

      return {
        updateOne: {
          filter: { idempotencyKey: `SURAT_25OCT_${phone10}` },
          update: { $setOnInsert: doc },
          upsert: true
        }
      };
    });

    const res = await col.bulkWrite(ops, { ordered: false });
    totalInsertedOrUpdated += (res.upsertedCount + res.modifiedCount + res.matchedCount);
    console.log(`Processed chunk ${i + 1} - ${Math.min(i + batchSize, sentPhones.length)} / ${sentPhones.length}`);
  }

  const finalCount = await col.countDocuments({ templateName: TEMPLATE_NAME });
  console.log(`\n✅ Database [${dbLabel}] now has ${finalCount} records for template "${TEMPLATE_NAME}".`);

  // Show a sample record
  const sample = await col.findOne({ templateName: TEMPLATE_NAME });
  console.log('Sample record in DB:', {
    messageId: sample.messageId,
    recipient: sample.recipientMasked,
    coupleName: sample.templateParameters?.customerName,
    status: sample.status,
    trigger: sample.trigger
  });

  await conn.close();
}

async function main() {
  const prodUri = process.env.PROD_MONGO_URI;
  const devUri = process.env.MONGO_URI;

  if (prodUri) {
    await syncToDatabase(prodUri, 'PROD_MONGO_URI (ekdujekeliye)');
  }

  if (devUri && devUri !== prodUri) {
    await syncToDatabase(devUri, 'MONGO_URI (ekdujekeliye_test)');
  }

  console.log('\nAll databases synced successfully!');
}

main().catch(console.error);
