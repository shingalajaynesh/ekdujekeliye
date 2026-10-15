import mongoose from 'mongoose';
import fs from 'fs';

const envFile = fs.existsSync('.env') ? '.env' : 'backend/.env';
const envContent = fs.readFileSync(envFile, 'utf8');
const env = {};
envContent.split('\n').forEach(l => {
  const t = l.trim();
  if (t && !t.startsWith('#') && t.includes('=')) {
    const idx = t.indexOf('=');
    env[t.substring(0, idx).trim()] = t.substring(idx + 1).trim();
  }
});

const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
const priDb = conn.useDb('ekdujekeliye');
const octDb = conn.useDb('ekdujekeliye_oct25');

const octInPri = await priDb.collection('submission').countDocuments({
  $or: [
    { programId: 'prog-25oct-mega-seminar-2026' },
    { programId: 'couple-seminar-25-october-2026' },
    { programDate: '2026-10-25' },
    { inquiryId: /^EKDL-/ }
  ]
});
console.log('Oct25 submissions inside ekdujekeliye.submission:', octInPri);

const sample = await priDb.collection('submission').find({
  inquiryId: /^EKDL-/
}).limit(5).project({ inquiryId: 1, husbandName: 1, createdAt: 1 }).toArray();
console.log('Sample EKDL in priDb:', sample);

// Also check all collections across all databases for any collection whose document count is ~1400-1500
const admin = conn.db.admin();
const { databases } = await admin.listDatabases();
console.log('\nChecking all collections in cluster:');
for (const d of databases) {
  const db = conn.useDb(d.name);
  const cs = await db.db.listCollections().toArray();
  for (const c of cs) {
    const cnt = await db.db.collection(c.name).countDocuments();
    if (cnt > 500) {
      console.log(`  ${d.name}.${c.name}: ${cnt}`);
    }
  }
}

await conn.close();
