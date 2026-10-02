import '../src/config/env.js';
import mongoose from 'mongoose';

async function main() {
  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  const db = mongoose.connection.useDb('ekdujekeliye');

  const rawCandidates = await db.collection('submission').countDocuments({
    'r2Media.status': { $ne: 'R2_PRIMARY' },
    couplePhoto: { $regex: 'cloudinary', $options: 'i' }
  });
  console.log('Non-R2 with Cloudinary:', rawCandidates);

  const purgedArchives = await db.collection('media_archives').find({
    cloudinaryOriginalStatus: 'DELETED'
  }).project({ registrationId: 1, inquiryId: 1 }).toArray();

  const purgedSet = new Set();
  for (const pa of purgedArchives) {
    if (pa.registrationId) purgedSet.add(pa.registrationId);
    if (pa.inquiryId) purgedSet.add(pa.inquiryId);
  }
  console.log('Purged archives count in set:', purgedSet.size);

  const liveCandidates = await db.collection('submission').countDocuments({
    'r2Media.status': { $ne: 'R2_PRIMARY' },
    couplePhoto: { $regex: 'cloudinary', $options: 'i' },
    inquiryId: { $nin: Array.from(purgedSet) }
  });
  console.log('Live Cloudinary candidates ready to migrate:', liveCandidates);

  const r2Submissions = await db.collection('submission').countDocuments({
    'r2Media.status': 'R2_PRIMARY'
  });
  console.log('R2_PRIMARY submissions:', r2Submissions);

  // Group by programId and r2 status
  const byProgram = await db.collection('submission').aggregate([
    {
      $group: {
        _id: { program: '$programId', r2Status: '$r2Media.status' },
        count: { $sum: 1 }
      }
    },
    { $sort: { '_id.program': 1 } }
  ]).toArray();

  console.log('\nBreakdown by Program and R2 Status:');
  for (const b of byProgram) {
    console.log(` - Program: ${b._id.program || '(empty)'}, R2 Status: ${b._id.r2Status || 'NONE'}, Count: ${b.count}`);
  }

  // Also check mega event db if exists
  try {
    const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
    const octTotal = await octDb.collection('submission').countDocuments();
    const octR2 = await octDb.collection('submission').countDocuments({
      $or: [
        { 'r2Media.status': 'R2_PRIMARY' },
        { couplePhoto: { $regex: 'r2|/api/media' } }
      ]
    });
    console.log(`\nOct25 Mega DB: Total ${octTotal}, R2: ${octR2}`);
  } catch (e) {
    console.log('Oct25 DB check error:', e.message);
  }

  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
