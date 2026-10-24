import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function checkCard() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI).asPromise();
  const oct = conn.useDb('ekdujekeliye_oct25');
  const reg = await oct.collection('submission').findOne({ inquiryId: 'EKDL-PL-219' });
  console.log('invitation fields:', {
    invitationCardUrl: reg?.invitationCardUrl,
    invitationHash: reg?.invitationHash,
    invitationVersion: reg?.invitationVersion,
    invitationGeneratedAt: reg?.invitationGeneratedAt,
    passCode: reg?.passCode,
    passId: reg?.passId,
    couplePhoto: reg?.couplePhoto,
    r2Media: reg?.r2Media
  });
  await conn.close();
}

checkCard().catch(console.error);
