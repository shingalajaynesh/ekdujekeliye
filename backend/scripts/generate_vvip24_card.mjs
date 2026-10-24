import { invitationCardService } from '../src/services/invitationCard.service.js';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function generateCard() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const priDb = conn.useDb('ekdujekeliye');

  console.log('Generating official invitation card for EKDL-VVIP-24...');
  const cardRes = await invitationCardService.ensureInvitationCardImage('EKDL-VVIP-24');
  console.log('cardRes:', cardRes);

  if (cardRes && cardRes.cardUrl) {
    console.log('Card generated successfully:', cardRes.cardUrl);
    // Ensure both databases have the updated invitationCardUrl
    await priDb.collection('submission').updateOne(
      { inquiryId: 'EKDL-VVIP-24' },
      {
        $set: {
          invitationCardUrl: cardRes.cardUrl,
          invitationHash: cardRes.hash,
          invitationVersion: cardRes.version,
          invitationKey: cardRes.key,
          invitationGeneratedAt: new Date()
        }
      }
    );
    await octDb.collection('submission').updateOne(
      { inquiryId: 'EKDL-VVIP-24' },
      {
        $set: {
          invitationCardUrl: cardRes.cardUrl,
          invitationHash: cardRes.hash,
          invitationVersion: cardRes.version,
          invitationKey: cardRes.key,
          invitationGeneratedAt: new Date()
        }
      }
    );
    console.log('Updated invitationCardUrl in both databases.');
  }

  await conn.close();
}

generateCard().catch(console.error);
