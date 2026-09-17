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

async function checkPhotosDetailed() {
  const uri = process.env.PROD_MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.db;

  const sixIds = ['EK08-50', 'EK08-54', 'EK08-99', 'EK08-126', 'EK08-270', 'EK08-304'];
  const sixDocs = await db.collection('submission').find({ inquiryId: { $in: sixIds } }).toArray();
  console.log('--- THE 6 EXPORTED AT 17:36:08 ---');
  sixDocs.forEach(d => {
    console.log(`${d.inquiryId}: couplePhoto="${d.couplePhoto}", frameExportedAt=${d.frameExportedAt}`);
  });

  console.log('\n--- 10 SAMPLE NOT_EXPORTED ---');
  const sampleNotExp = await db.collection('submission').find({
    programId: 'prog-2026-09-19',
    frameExportStatus: 'NOT_EXPORTED',
    status: 'approved'
  }).limit(10).toArray();

  sampleNotExp.forEach(d => {
    console.log(`${d.inquiryId}: couplePhoto="${d.couplePhoto}"`);
  });

  await mongoose.disconnect();
  process.exit(0);
}

checkPhotosDetailed().catch(console.error);
