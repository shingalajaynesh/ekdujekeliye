import { MongoClient } from 'mongodb';
import fs from 'fs';
import zlib from 'zlib';

const envPath = fs.existsSync('backend/.env') ? 'backend/.env' : (fs.existsSync('.env') ? '.env' : '../backend/.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      process.env[key] = val;
    }
  }
}

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  const client = new MongoClient(uri);
  await client.connect();

  console.log('Searching all collections in all databases for ANY field containing "jaydeep" (ignoring husbandName)...');

  const dbs = ['ekdujekeliye_oct25', 'ekdujekeliye', 'ekdujekeliye_test_oct25', 'ekdujekeliye_test'];

  for (const dbName of dbs) {
    const db = client.db(dbName);
    const cols = await db.listCollections().toArray();

    for (const c of cols) {
      if (['counters', 'counter'].includes(c.name)) continue;
      const col = db.collection(c.name);

      // Search documents where team100ReferralCode, referralCode, promoCode, notes, source, or url has jaydeep
      const docs = await col.find({
        $or: [
          { team100ReferralCode: /jaydeep/i },
          { referralCode: /jaydeep/i },
          { 'promoCode.code': /jaydeep/i },
          { promoCode: /jaydeep/i },
          { ref: /jaydeep/i },
          { source: /jaydeep/i },
          { utmSource: /jaydeep/i },
          { utm_source: /jaydeep/i },
          { notes: /jaydeep/i },
          { adminNotes: /jaydeep/i }
        ]
      }).toArray();

      if (docs.length > 0) {
        console.log(`\n>>> [MATCH FOUND] ${dbName}.${c.name}: ${docs.length} docs matching link/code fields:`);
        for (const d of docs) {
          console.log('  ->', d._id, d.inquiryId, d.husbandName, d.wifeName, d.phoneNumber, {
            team100ReferralCode: d.team100ReferralCode,
            referralCode: d.referralCode,
            promoCode: d.promoCode,
            ref: d.ref,
            notes: d.notes,
            adminNotes: d.adminNotes
          });
        }
      }
    }
  }

  // Check backup_records in ekdujekeliye
  console.log('\n--- Checking backup_records for any team100 or ambassador snapshots ---');
  const backups = await client.db('ekdujekeliye').collection('backup_records').find({}).sort({ _id: -1 }).limit(5).toArray();
  for (const b of backups) {
    console.log(`Backup: ${b.backupId} | type: ${b.type} | size: ${b.size} | collections: ${b.manifest?.collections} | counts:`, b.manifest?.recordCounts);
  }

  await client.close();
}

run().catch(console.error);
