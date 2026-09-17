import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

try {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const k = trimmed.slice(0, idx).trim();
        const v = trimmed.slice(idx + 1).trim();
        if (!process.env[k]) process.env[k] = v;
      }
    }
  }
} catch (e) {}

async function checkSubmissionsOrder() {
  const uri = process.env.PROD_MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.db;

  const progId = 'prog-2026-09-19';

  // Fetch all approved/captured
  const subs = await db.collection('submission').find({
    programId: progId,
    $or: [{ status: 'approved' }, { 'payment.status': 'captured' }]
  }).toArray();

  console.log(`Total approved/captured for Bhavnagar: ${subs.length}`);

  // Check the 6 that were exported at 17:36:08
  const sixExported = subs.filter(s => s.frameExportedAt && new Date(s.frameExportedAt).getTime() > new Date('2026-09-17T17:00:00Z').getTime());
  console.log('The 6 exported at 17:36:08:');
  sixExported.forEach(s => console.log(`  - ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | couplePhoto: ${s.couplePhoto}`));

  // Check the 77 NOT_EXPORTED
  const notExported = subs.filter(s => !s.frameExportStatus || s.frameExportStatus === 'NOT_EXPORTED');
  console.log(`Total NOT_EXPORTED: ${notExported.length}`);

  // Check the 2 MODIFIED
  const modified = subs.filter(s => s.frameExportStatus === 'MODIFIED');
  console.log(`Total MODIFIED: ${modified.length}`);
  modified.forEach(s => console.log(`  - ${s.inquiryId} | ${s.husbandName} & ${s.wifeName}`));

  // Let's inspect photos of the 77 NOT_EXPORTED
  console.log('\nChecking photos of the 77 NOT_EXPORTED:');
  let missingPhotos = 0;
  let invalidUrls = 0;
  let r2Urls = 0;
  let cldUrls = 0;
  let apiUrls = 0;
  let samplePhotoUrls = [];

  notExported.forEach(s => {
    const photo = s.couplePhoto;
    if (!photo || photo === '/sample_couple.png') {
      missingPhotos++;
      samplePhotoUrls.push({ id: s.inquiryId, reason: 'default/missing', photo });
    } else if (photo.startsWith('/api/media')) {
      apiUrls++;
    } else if (photo.includes('r2.dev') || photo.includes('cloudflarestorage')) {
      r2Urls++;
    } else if (photo.includes('cloudinary')) {
      cldUrls++;
    } else {
      invalidUrls++;
      samplePhotoUrls.push({ id: s.inquiryId, reason: 'unknown format', photo });
    }
  });

  console.log({
    totalNotExported: notExported.length,
    missingPhotos,
    apiUrls,
    r2Urls,
    cldUrls,
    invalidUrls
  });

  if (samplePhotoUrls.length > 0) {
    console.log('Sample photo anomalies:', samplePhotoUrls.slice(0, 10));
  }

  // Print all 77 IDs so we know exactly who they are
  console.log('\nAll 77 NOT_EXPORTED Inquiry IDs:');
  console.log(notExported.map(s => s.inquiryId).join(', '));

  await mongoose.disconnect();
  process.exit(0);
}

checkSubmissionsOrder().catch(console.error);
