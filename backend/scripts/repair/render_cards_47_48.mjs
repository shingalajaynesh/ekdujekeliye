import mongoose from 'mongoose';
import fs from 'fs';
import { env } from '../../src/config/env.js';
import { invitationCardService } from '../../src/services/invitationCard.service.js';

async function run() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  await mongoose.connect(uri);
  console.log('Connected to MongoDB.');

  const priDb = mongoose.connection.useDb('ekdujekeliye');
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  for (const inquiryId of ['EKDL-VVIP-47', 'EKDL-VVIP-48']) {
    console.log(`\nRendering luxury VVIP invitation card for [${inquiryId}]...`);
    const cardRes = await invitationCardService.ensureInvitationCardImage(inquiryId);
    console.log(`Card result for ${inquiryId}:`, cardRes);

    if (cardRes && cardRes.cardUrl) {
      for (const db of [priDb, octDb]) {
        await db.collection('submission').updateOne(
          { inquiryId },
          {
            $set: {
              invitationCardUrl: cardRes.cardUrl,
              invitationHash: cardRes.hash,
              invitationVersion: cardRes.version || 1,
              invitationGeneratedAt: new Date()
            }
          }
        );
      }
      console.log(`Saved cardUrl to both DBs for ${inquiryId}!`);
    }
  }

  await mongoose.disconnect();
  console.log('Done.');
}

run().catch(console.error);
