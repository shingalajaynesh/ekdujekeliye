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

async function check77R2Media() {
  const uri = process.env.PROD_MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.db;

  const notExp = await db.collection('submission').find({
    programId: 'prog-2026-09-19',
    frameExportStatus: 'NOT_EXPORTED',
    status: 'approved'
  }).toArray();

  console.log(`Found ${notExp.length} approved & NOT_EXPORTED`);

  let withR2Media = 0;
  let withoutR2Media = 0;
  let sampleWithout = [];

  notExp.forEach(s => {
    if (s.r2Media && (s.r2Media.key || s.r2Media.normalKey || s.r2Media.normalUrl)) {
      withR2Media++;
    } else {
      withoutR2Media++;
      sampleWithout.push({
        id: s.inquiryId,
        name: `${s.husbandName} & ${s.wifeName}`,
        couplePhoto: s.couplePhoto,
        r2Media: s.r2Media
      });
    }
  });

  console.log({
    total: notExp.length,
    withR2Media,
    withoutR2Media
  });

  if (sampleWithout.length > 0) {
    console.log('Sample without valid R2 media:');
    sampleWithout.slice(0, 5).forEach(s => console.log(JSON.stringify(s, null, 2)));
  }

  // Also check sample with valid R2 media
  const sampleWith = notExp.filter(s => s.r2Media && (s.r2Media.key || s.r2Media.normalKey));
  if (sampleWith.length > 0) {
    console.log('\nSample with valid R2 media:');
    sampleWith.slice(0, 3).forEach(s => console.log({
      id: s.inquiryId,
      couplePhoto: s.couplePhoto,
      r2Media: s.r2Media
    }));
  }

  await mongoose.disconnect();
  process.exit(0);
}

check77R2Media().catch(console.error);
