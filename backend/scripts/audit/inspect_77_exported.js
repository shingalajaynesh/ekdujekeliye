import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const envPath = path.resolve(process.cwd(), '.env');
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

async function inspect77Exported() {
  await mongoose.connect(process.env.PROD_MONGO_URI, { family: 4 });
  const db = mongoose.connection.db;

  // Find the 77 exported at 17:53:47
  const batch77 = await db.collection('submission').find({
    programId: 'prog-2026-09-19',
    frameExportStatus: 'EXPORTED',
    frameExportedAt: {
      $gte: new Date('2026-09-17T12:20:00Z'),
      $lte: new Date('2026-09-17T12:30:00Z')
    }
  }).toArray();

  console.log(`Found ${batch77.length} in the 17:53:47 batch!`);

  let r2Count = 0;
  let apiCount = 0;
  let cldCount = 0;
  let samplePhotos = [];

  batch77.forEach(s => {
    const photo = s.couplePhoto || '';
    if (photo.startsWith('/api/media')) apiCount++;
    else if (photo.includes('r2.dev')) r2Count++;
    else if (photo.includes('cloudinary')) cldCount++;
    else samplePhotos.push({ id: s.inquiryId, photo });
  });

  console.log({
    totalInBatch: batch77.length,
    r2Count,
    apiCount,
    cldCount,
    other: samplePhotos.length
  });

  if (samplePhotos.length > 0) {
    console.log('Other sample photos:', samplePhotos);
  }

  // Print all 77 IDs
  console.log('\nAll 77 Inquiry IDs in this batch:');
  console.log(batch77.map(s => s.inquiryId).join(', '));

  await mongoose.disconnect();
  process.exit(0);
}

inspect77Exported().catch(console.error);
