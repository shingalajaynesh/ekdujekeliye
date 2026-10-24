import mongoose from 'mongoose';

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI || 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';

async function run() {
  const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');

  const totalWithCard = await octDb.collection('submission').countDocuments({
    status: 'approved',
    isDeleted: { $ne: true },
    invitationCardUrl: { $exists: true, $ne: null }
  });
  const totalApproved = await octDb.collection('submission').countDocuments({
    status: 'approved',
    isDeleted: { $ne: true }
  });
  console.log('Approved with invitationCardUrl:', totalWithCard, 'out of', totalApproved);

  const sample = await octDb.collection('submission').findOne({
    status: 'approved',
    isDeleted: { $ne: true },
    invitationCardUrl: { $exists: true, $ne: null }
  }, { projection: { inquiryId: 1, invitationCardUrl: 1 } });
  console.log('Sample card URL:', sample);

  await conn.close();
}

run().catch(console.error);
