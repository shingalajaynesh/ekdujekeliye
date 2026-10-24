import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function checkPassAndMsgs() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI).asPromise();
  const db = conn.useDb('ekdujekeliye');
  
  const pass = await db.collection('passes').findOne({
    $or: [
      { inquiryId: 'EKDL-PL-219' },
      { registrationId: 'EKDL-PL-219' },
      { phone: /9099099999/ },
      { phoneNumber: /9099099999/ }
    ]
  });
  console.log('\n--- Pass in ekdujekeliye ---');
  console.dir(pass, { depth: null });

  const msgs = await db.collection('whatsapp_messages').find({
    $or: [
      { inquiryId: 'EKDL-PL-219' },
      { recipientPhone: /9099099999/ }
    ]
  }).toArray();
  console.log(`\n--- ${msgs.length} whatsapp_messages in ekdujekeliye ---`);
  msgs.forEach(m => console.log({
    id: m._id,
    inquiryId: m.inquiryId,
    type: m.type,
    templateName: m.templateName,
    status: m.status,
    createdAt: m.createdAt
  }));

  const conv = await db.collection('whatsapp_conversations').findOne({
    $or: [
      { inquiryId: 'EKDL-PL-219' },
      { phoneNumber: /9099099999/ }
    ]
  });
  console.log('\n--- whatsapp_conversations in ekdujekeliye ---');
  console.log({
    id: conv?._id,
    phoneNumber: conv?.phoneNumber,
    inquiryId: conv?.inquiryId,
    customerName: conv?.customerName
  });

  await conn.close();
}

checkPassAndMsgs().catch(console.error);
