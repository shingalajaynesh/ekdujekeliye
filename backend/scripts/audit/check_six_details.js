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

async function checkSixDetails() {
  const uri = process.env.PROD_MONGO_URI;
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.db;

  const sixIds = ['EK08-50', 'EK08-54', 'EK08-99', 'EK08-126', 'EK08-270', 'EK08-304'];
  const docs = await db.collection('submission').find({ inquiryId: { $in: sixIds } }).toArray();

  console.log('The 6 items:');
  docs.forEach(d => {
    console.log({
      inquiryId: d.inquiryId,
      name: `${d.husbandName} & ${d.wifeName}`,
      createdAt: d.createdAt,
      paidAt: d.payment?.paidAt,
      frameExportStatus: d.frameExportStatus,
      frameExportedAt: d.frameExportedAt,
      r2Media: d.r2Media,
      couplePhoto: d.couplePhoto
    });
  });

  await mongoose.disconnect();
  process.exit(0);
}

checkSixDetails().catch(console.error);
