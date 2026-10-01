import '../src/config/env.js';
import mongoose from 'mongoose';

async function main() {
  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  const db = mongoose.connection.useDb('ekdujekeliye');
  
  const sub = await db.collection('submission').findOne({ inquiryId: 'CPL-1753' });
  console.log('Submission in ekdujekeliye.submission:', sub ? sub.inquiryId : null);

  const ma = await db.collection('media_archives').find({
    $or: [
      { registrationId: 'CPL-1753' },
      { inquiryId: 'CPL-1753' },
      { driveFileId: '1QNv6oGuMuHE9oNDc04cO60On6FaF3M6S' },
      { sourceUrl: /zfamclovrvlav5wrqixt/ },
      { originalUrl: /zfamclovrvlav5wrqixt/ }
    ]
  }).toArray();
  console.log('media_archives found count:', ma.length);
  for (const m of ma) {
    console.log(JSON.stringify(m, null, 2));
  }

  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
