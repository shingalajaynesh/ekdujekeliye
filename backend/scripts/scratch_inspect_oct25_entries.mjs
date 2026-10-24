import mongoose from 'mongoose';

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI || 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';

async function run() {
  const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye_oct25');
  
  const cols = await db.db.listCollections().toArray();
  console.log('Collections in ekdujekeliye_oct25:', cols.map(c => c.name));

  const countApproved = await db.collection('submission').countDocuments({ status: 'approved', isDeleted: { $ne: true } });
  console.log('Total approved submissions:', countApproved);

  const sampleSubs = await db.collection('submission').find({ status: 'approved', isDeleted: { $ne: true } }).limit(10).toArray();
  console.log('Sample submission fields:', sampleSubs.map(s => ({
    _id: s._id,
    inquiryId: s.inquiryId,
    zoneId: s.zoneId,
    selectedZoneId: s.selectedZoneId,
    freeSeatType: s.freeSeatType,
    phoneNumber: s.phoneNumber,
    husbandName: s.husbandName,
    partner1Name: s.partner1Name,
    createdAt: s.createdAt
  })));

  // Also check distinct inquiryId prefixes
  const allApproved = await db.collection('submission').find(
    { status: 'approved', isDeleted: { $ne: true } },
    { projection: { inquiryId: 1, zoneId: 1, freeSeatType: 1, createdAt: 1 } }
  ).toArray();

  function extractNum(inquiryId) {
    if (!inquiryId) return 0;
    const match = String(inquiryId).match(/(\d+)$/);
    return match ? parseInt(match[1], 10) : 0;
  }

  // Group by prefix
  const groups = {};
  for (const s of allApproved) {
    const id = s.inquiryId || 'NO_ID';
    const parts = id.split('-');
    const prefix = parts.length >= 2 ? parts.slice(0, 2).join('-') : 'OTHER';
    if (!groups[prefix]) groups[prefix] = [];
    groups[prefix].push(extractNum(id));
  }

  for (const [p, nums] of Object.entries(groups)) {
    nums.sort((a,b) => a - b);
    console.log(`Prefix: ${p}, count: ${nums.length}, min: ${nums[0]}, max: ${nums[nums.length-1]}`);
  }

  await conn.close();
}

run().catch(console.error);
