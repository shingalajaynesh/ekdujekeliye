import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function inspectDetails() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  const conn = await mongoose.createConnection(uri).asPromise();
  
  for (const dbName of ['ekdujekeliye', 'ekdujekeliye_oct25']) {
    console.log(`\n=================== DB: ${dbName} ===================`);
    const db = conn.useDb(dbName);
    
    // Check EKDL-PL-219 full document
    const plReg = await db.collection('submission').findOne({ inquiryId: 'EKDL-PL-219' });
    console.log('EKDL-PL-219 full document keys and values:');
    console.dir(plReg, { depth: null });

    // Check EKDL-VVIP-23 full document for comparison
    const vvipReg = await db.collection('submission').findOne({ inquiryId: 'EKDL-VVIP-23' });
    console.log('\nEKDL-VVIP-23 full document keys and values:');
    console.dir(vvipReg, { depth: null });

    // Check pass collection
    const colls = (await db.db.listCollections().toArray()).map(c => c.name);
    const passColl = colls.find(c => c.includes('pass'));
    console.log(`Pass collection name: ${passColl}`);
    if (passColl) {
      const plPass = await db.collection(passColl).findOne({
        $or: [{ inquiryId: 'EKDL-PL-219' }, { registrationId: plReg?._id }]
      });
      console.log('EKDL-PL-219 pass:', plPass);
      const vvipPass = await db.collection(passColl).findOne({
        $or: [{ inquiryId: 'EKDL-VVIP-23' }, { registrationId: vvipReg?._id }]
      });
      console.log('EKDL-VVIP-23 pass:', vvipPass);
    }

    // Check communication / whatsapp messages
    const msgColl = colls.find(c => c.includes('communication') || c.includes('message'));
    console.log(`Msg collections: ${colls.filter(c => c.includes('message') || c.includes('communication'))}`);
    for (const mc of colls.filter(c => c.includes('message') || c.includes('communication'))) {
      const msgs = await db.collection(mc).find({
        $or: [
          { inquiryId: 'EKDL-PL-219' },
          { phoneNumber: /9099099999/ },
          { recipientPhone: /9099099999/ }
        ]
      }).toArray();
      console.log(`Messages in ${mc} for 9099099999:`, msgs.map(m => ({
        id: m._id,
        inquiryId: m.inquiryId,
        status: m.status,
        templateName: m.templateName,
        createdAt: m.createdAt
      })));
    }

    // Check free_seat_links exact doc for vvip and influencer
    const vvipLink = await db.collection('free_seat_links').findOne({ code: 'vvip' });
    const infLink = await db.collection('free_seat_links').findOne({ code: 'influencer' });
    console.log('vvipLink:', vvipLink);
    console.log('influencerLink:', infLink);
  }

  // Also check test databases just to see if they exist or need sync
  for (const dbName of ['ekdujekeliye_test', 'ekdujekeliye_test_oct25']) {
    const db = conn.useDb(dbName);
    const colls = (await db.db.listCollections().toArray()).map(c => c.name);
    if (colls.includes('submission')) {
      const pl = await db.collection('submission').findOne({ inquiryId: 'EKDL-PL-219' });
      console.log(`[${dbName}] EKDL-PL-219 exists:`, !!pl);
    }
  }

  await conn.close();
}

inspectDetails().catch(console.error);
