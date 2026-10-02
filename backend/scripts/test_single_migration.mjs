import '../src/config/env.js';
import mongoose from 'mongoose';
import { mediaMigrationService } from '../src/modules/media/mediaMigration.service.js';

async function testSingle() {
  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  const db = mongoose.connection.useDb('ekdujekeliye');

  // Find one live cloudinary submission
  const purgedArchives = await db.collection('media_archives').find({
    cloudinaryOriginalStatus: 'DELETED'
  }).project({ registrationId: 1, inquiryId: 1 }).toArray();
  const purgedSet = new Set(purgedArchives.map(a => a.registrationId || a.inquiryId));

  const cand = await db.collection('submission').findOne({
    'r2Media.status': { $ne: 'R2_PRIMARY' },
    couplePhoto: { $regex: 'cloudinary', $options: 'i' },
    inquiryId: { $nin: Array.from(purgedSet) }
  });

  if (!cand) {
    console.log('No candidate found');
    process.exit(0);
  }
  console.log('Found candidate:', cand.inquiryId, cand.couplePhoto);

  // Test migrate
  console.log('Attempting migration to R2...');
  const res = await mediaMigrationService.migrateRegistrationToR2(cand.inquiryId);
  console.log('Migration result:', res);
  process.exit(0);
}

testSingle().catch(e => {
  console.error('ERROR:', e);
  process.exit(1);
});
