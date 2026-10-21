import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';

// Load .env
try {
  const envPath = path.resolve('backend', '.env');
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
} catch (e) {
  console.error(e);
}

async function audit() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  if (!uri) {
    console.error('No MONGO URI found in environment');
    process.exit(1);
  }
  await mongoose.connect(uri, { family: 4 });
  const db = mongoose.connection.db;

  const colName = (await db.collection('submission').countDocuments()) > 0 ? 'submission' : 'submissions';
  const col = db.collection(colName);

  // Distinct programs
  const programsInCol = await col.distinct('programId');
  console.log('Distinct programIds:', programsInCol);

  // Check programs collection if exists
  const programDocs = await db.collection('programs').find({}).toArray();
  console.log('\nPrograms in DB:');
  programDocs.forEach(p => console.log(`- ID: ${p.id || p._id}, name: ${p.name}, date: ${p.date}, slug: ${p.slug}`));

  // Find World Record seminar candidate programIds
  const wrCandidates = programsInCol.filter(p => /world|record|2026-10-25|oct/i.test(p));
  console.log('\nWorld record candidate programIds in submissions:', wrCandidates);

  // Also check programs with programDate ~ 2026-10-25 or similar
  const distinctDates = await col.distinct('programDate');
  console.log('Distinct programDates in submissions:', distinctDates);

  await mongoose.disconnect();
}

audit().catch(console.error);
