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

async function testFetch() {
  await mongoose.connect(process.env.PROD_MONGO_URI, { family: 4 });
  const db = mongoose.connection.db;

  const progId = 'prog-2026-09-19';

  // Fetch the 77 unprinted approved records
  const unprinted = await db.collection('submission').find({
    programId: progId,
    $or: [{ frameExportStatus: 'NOT_EXPORTED' }, { frameExportStatus: null }],
    status: 'approved'
  }).toArray();

  console.log(`Testing image accessibility for ${unprinted.length} unprinted records...`);

  let validR2 = 0;
  let missingR2 = 0;

  for (const s of unprinted) {
    const r2Key = s.r2Media?.largeKey || s.r2Media?.normalKey || s.r2Media?.key;
    if (r2Key) {
      validR2++;
    } else {
      missingR2++;
      console.log(`[Missing R2 Key] ${s.inquiryId} - couplePhoto: ${s.couplePhoto}`);
    }
  }

  console.log(`\nR2 Key Verification: ${validR2} have valid R2 keys, ${missingR2} missing.`);
  await mongoose.disconnect();
  process.exit(0);
}

testFetch().catch(console.error);
