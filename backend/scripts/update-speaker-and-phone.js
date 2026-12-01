import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';
import { Setting } from '../src/models/Setting.js';
import { OFFICIAL_HELPLINE } from '../src/config/helpline.js';

async function updateDb() {
  await mongoose.connect(env.MONGO_URI, { dbName: env.DB_NAME });
  console.log(`Connected to database: ${env.DB_NAME}`);

  // 1. Update all events
  const eventUpdate = await Event.updateMany({}, {
    $set: {
      speakerName: 'Mr. Manish Vaghasiya',
      contactPhone: OFFICIAL_HELPLINE.raw10,
      contactWhatsapp: OFFICIAL_HELPLINE.wa
    }
  });
  console.log(`✓ Updated events: ${eventUpdate.modifiedCount} modified`);

  // 2. Upsert Setting
  const settingUpdate = await Setting.findOneAndUpdate(
    { key: 'global' },
    {
      $set: {
        supportPhone: OFFICIAL_HELPLINE.display,
        supportWhatsapp: OFFICIAL_HELPLINE.display,
        defaultSpeakerName: 'Mr. Manish Vaghasiya'
      }
    },
    { upsert: true, returnDocument: 'after' }
  );
  console.log('✓ Updated setting:', {
    supportPhone: settingUpdate.supportPhone,
    supportWhatsapp: settingUpdate.supportWhatsapp,
    speaker: settingUpdate.defaultSpeakerName
  });

  await mongoose.disconnect();
  console.log('Disconnected cleanly.');
}

updateDb().catch(err => {
  console.error('Error updating DB:', err);
  process.exit(1);
});
