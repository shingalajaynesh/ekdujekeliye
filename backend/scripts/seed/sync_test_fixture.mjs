import mongoose from 'mongoose';

async function syncLocalTest() {
  const uri = 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/?retryWrites=true&w=majority';
  const prodConn = await mongoose.createConnection(`${uri}&dbName=ekdujekeliye`).asPromise();
  const testConn = await mongoose.createConnection(`${uri}&dbName=ekdujekeliye_test`).asPromise();

  const sub = await prodConn.db.collection('submission').findOne({ inquiryId: 'EK08-355' });
  const prog = await prodConn.db.collection('program').findOne({ id: sub?.programId });

  if (prog) {
    await testConn.db.collection('program').updateOne({ id: prog.id }, { $set: prog }, { upsert: true });
    console.log('✓ Synced program to test DB:', prog.id, prog.name);
  }

  if (sub) {
    await testConn.db.collection('submission').updateOne({ inquiryId: sub.inquiryId }, { $set: sub }, { upsert: true });
    console.log('✓ Synced submission to test DB:', sub.inquiryId);
  }

  await prodConn.close();
  await testConn.close();
}

syncLocalTest().catch(console.error);
