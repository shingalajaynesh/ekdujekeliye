import '../src/config/env.js';
import mongoose from 'mongoose';

async function main() {
  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  const db = mongoose.connection.useDb('ekdujekeliye');

  const total = await db.collection('submission').countDocuments();
  const withPhoto = await db.collection('submission').countDocuments({ couplePhoto: { $exists: true, $ne: '' } });
  const cloudinary = await db.collection('submission').countDocuments({ couplePhoto: /cloudinary/ });
  const r2 = await db.collection('submission').countDocuments({ couplePhoto: /r2|\/api\/media/ });
  const archives = await db.collection('media_archives').countDocuments();
  const archivesVerified = await db.collection('media_archives').countDocuments({ status: 'VERIFIED' });
  const archivesDeletedCloudinary = await db.collection('media_archives').countDocuments({ cloudinaryOriginalStatus: 'DELETED' });

  console.log('Total submissions:', total);
  console.log('With couplePhoto:', withPhoto);
  console.log('Cloudinary URLs:', cloudinary);
  console.log('R2 URLs:', r2);
  console.log('Total Media Archives:', archives);
  console.log('Verified Drive Archives:', archivesVerified);
  console.log('Deleted Cloudinary Archives:', archivesDeletedCloudinary);

  // Sample check on active Cloudinary URLs to see if they are still alive
  const sampleCloudinary = await db.collection('submission').find({ couplePhoto: /cloudinary/ }).limit(5).toArray();
  console.log('\nChecking 5 random Cloudinary URLs:');
  for (const s of sampleCloudinary) {
    try {
      const res = await fetch(s.couplePhoto, { method: 'HEAD' });
      console.log(` - [${s.inquiryId}] ${res.status} ${res.statusText}`);
    } catch (e) {
      console.log(` - [${s.inquiryId}] ERROR: ${e.message}`);
    }
  }

  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
