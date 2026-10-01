import { connectDatabase } from '../src/config/database.js';
import mongoose from 'mongoose';
import { mediaMigrationService } from '../src/modules/media/mediaMigration.service.js';

/**
 * High-Speed, Safe, Idempotent Mass Migration of all live Cloudinary photos into Cloudflare R2
 * Runs with bounded concurrency to protect server memory (< 300MB RAM).
 */
async function run() {
  console.log('====================================================');
  console.log('  EDKL CLOUDFLARE R2 MASS MIGRATION (CLOUDINARY)    ');
  console.log('====================================================');

  await connectDatabase();
  const mainDb = mongoose.connection.useDb('ekdujekeliye').db;

  // 1. Identify all non-R2 registrations with Cloudinary photos
  const rawCandidates = await mainDb.collection('submission').find({
    'r2Media.status': { $ne: 'R2_PRIMARY' },
    couplePhoto: { $regex: 'cloudinary', $options: 'i' }
  }).project({ inquiryId: 1, couplePhoto: 1, programId: 1, eventId: 1 }).toArray();

  console.log(`Found ${rawCandidates.length} total non-R2 candidates with Cloudinary URLs.`);

  // 2. Filter out items where Cloudinary original was already purged in archive
  const purgedArchives = await mainDb.collection('media_archives').find({
    cloudinaryOriginalStatus: 'DELETED'
  }).project({ registrationId: 1, inquiryId: 1 }).toArray();

  const purgedSet = new Set();
  for (const pa of purgedArchives) {
    if (pa.registrationId) purgedSet.add(pa.registrationId);
    if (pa.inquiryId) purgedSet.add(pa.inquiryId);
  }

  const liveCandidates = rawCandidates.filter(c => !purgedSet.has(c.inquiryId));
  console.log(`Identified ${liveCandidates.length} live Cloudinary candidates ready for immediate R2 transfer.`);
  console.log(`(Skipping ${rawCandidates.length - liveCandidates.length} archived items whose Cloudinary was deleted; these migrate from Drive once link sharing is active).`);

  if (liveCandidates.length === 0) {
    console.log('🎉 No live Cloudinary candidates left to migrate! All active records are in R2.');
    process.exit(0);
  }

  // 3. Migrate with concurrency = 5
  const CONCURRENCY = 5;
  let successCount = 0;
  let failCount = 0;
  const startTime = Date.now();

  for (let i = 0; i < liveCandidates.length; i += CONCURRENCY) {
    const chunk = liveCandidates.slice(i, i + CONCURRENCY);
    await Promise.all(chunk.map(async (cand) => {
      try {
        const res = await mediaMigrationService.migrateRegistrationToR2(cand.inquiryId);
        successCount++;
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`[${successCount + failCount}/${liveCandidates.length}] ✅ Migrated ${cand.inquiryId} to R2 (${elapsed}s)`);
      } catch (err) {
        failCount++;
        console.warn(`[${successCount + failCount}/${liveCandidates.length}] ❌ Failed ${cand.inquiryId}:`, err.message);
      }
    }));
  }

  const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log('====================================================');
  console.log(`🎉 MIGRATION RUN FINISHED in ${totalTime}s`);
  console.log(`   Successfully Migrated: ${successCount}`);
  console.log(`   Failed:                ${failCount}`);
  console.log('====================================================');

  process.exit(0);
}

run().catch(err => {
  console.error('Migration aborted with error:', err);
  process.exit(1);
});
