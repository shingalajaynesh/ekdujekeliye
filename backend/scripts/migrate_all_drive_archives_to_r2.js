import { connectDatabase } from '../src/config/database.js';
import mongoose from 'mongoose';
import { mediaMigrationService } from '../src/modules/media/mediaMigration.service.js';

/**
 * Migrates all Google Drive-archived original photos into Cloudflare R2
 * Runs once Google Drive link sharing is enabled ("Anyone with the link can view").
 */
async function run() {
  console.log('====================================================');
  console.log('  EDKL CLOUDFLARE R2 MIGRATION (GOOGLE DRIVE ARCHIVES)');
  console.log('====================================================');

  await connectDatabase();
  const mainDb = mongoose.connection.useDb('ekdujekeliye').db;

  // 1. Find all verified Drive archive records
  const driveArchives = await mainDb.collection('media_archives').find({
    status: { $in: ['VERIFIED', 'ARCHIVED'] },
    driveFileId: { $exists: true, $ne: null }
  }).toArray();

  console.log(`Found ${driveArchives.length} total verified Google Drive archive records.`);

  // 2. Map to non-R2 registrations in submission
  const driveArchiveMap = new Map();
  for (const a of driveArchives) {
    const regId = a.registrationId || a.inquiryId;
    if (regId) driveArchiveMap.set(regId, a);
  }

  const candidateRegs = await mainDb.collection('submission').find({
    inquiryId: { $in: Array.from(driveArchiveMap.keys()) },
    'r2Media.status': { $ne: 'R2_PRIMARY' }
  }).project({ inquiryId: 1, couplePhoto: 1, programId: 1 }).toArray();

  console.log(`Found ${candidateRegs.length} registrations awaiting migration from Google Drive into R2.`);

  if (candidateRegs.length === 0) {
    console.log('🎉 All Google Drive archived records are already migrated to Cloudflare R2!');
    process.exit(0);
  }

  // 3. Pre-flight connectivity check on Google Drive link sharing
  const testReg = candidateRegs.find(c => c.inquiryId === 'CPL-1753') || candidateRegs[0];
  const testArchive = driveArchiveMap.get(testReg.inquiryId);
  console.log(`Testing Google Drive public accessibility using ${testReg.inquiryId} (file: ${testArchive.driveFileId})...`);

  let canAccess = false;
  const testUrls = [
    `https://lh3.googleusercontent.com/d/${testArchive.driveFileId}`,
    `https://drive.google.com/uc?export=download&id=${testArchive.driveFileId}`
  ];

  for (const tUrl of testUrls) {
    try {
      const res = await fetch(tUrl, { signal: AbortSignal.timeout(8000) });
      const cType = res.headers.get('content-type') || '';
      if (res.ok && cType.startsWith('image/')) {
        canAccess = true;
        console.log(`✅ Google Drive public access confirmed via ${tUrl} (Content-Type: ${cType})`);
        break;
      }
    } catch (_) {}
  }

  if (!canAccess) {
    console.log('\n❌ [ACTION REQUIRED]');
    console.log('Google Drive archive folder is currently set to RESTRICTED (Private).');
    console.log('Google returns a sign-in redirect instead of the raw image binary.');
    console.log('\nTo allow R2 migration to download these images:');
    console.log('1. Open https://drive.google.com (signed in as programekdujekeliye@gmail.com)');
    console.log('2. Right-click the folder "Ek Duje Ke Liye" -> Share');
    console.log('3. Under General access, change from "Restricted" to "Anyone with the link" (Viewer)');
    console.log('4. Click Done, then re-run this script: node scripts/migrate_all_drive_archives_to_r2.js\n');
    console.log('(Alternatively, open Google Apps Script and run makeArchivePubliclyViewable)');
    process.exit(1);
  }

  // 4. Migrate with concurrency = 5
  const CONCURRENCY = 5;
  let successCount = 0;
  let failCount = 0;
  const startTime = Date.now();

  for (let i = 0; i < candidateRegs.length; i += CONCURRENCY) {
    const chunk = candidateRegs.slice(i, i + CONCURRENCY);
    await Promise.all(chunk.map(async (cand) => {
      try {
        await mediaMigrationService.migrateRegistrationToR2(cand.inquiryId);
        successCount++;
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`[${successCount + failCount}/${candidateRegs.length}] ✅ Migrated ${cand.inquiryId} to R2 (${elapsed}s)`);
      } catch (err) {
        failCount++;
        console.warn(`[${successCount + failCount}/${candidateRegs.length}] ❌ Failed ${cand.inquiryId}:`, err.message);
      }
    }));
  }

  const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log('====================================================');
  console.log(`🎉 DRIVE -> R2 MIGRATION RUN FINISHED in ${totalTime}s`);
  console.log(`   Successfully Migrated: ${successCount}`);
  console.log(`   Failed:                ${failCount}`);
  console.log('====================================================');

  process.exit(0);
}

run().catch(err => {
  console.error('Migration aborted with error:', err);
  process.exit(1);
});
