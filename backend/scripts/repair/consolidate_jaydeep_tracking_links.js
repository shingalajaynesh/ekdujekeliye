import { MongoClient } from 'mongodb';
import fs from 'fs';
import path from 'path';

// Load .env
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  const client = new MongoClient(uri);
  await client.connect();
  console.log('Connected to MongoDB.');

  const dbs = ['ekdujekeliye', 'ekdujekeliye_test', 'ekdujekeliye_oct25'];

  for (const dbName of dbs) {
    const db = client.db(dbName);
    const trackingCol = db.collection('tracking_links');

    console.log(`\n--- Processing ${dbName}.tracking_links ---`);
    const links = await trackingCol.find({
      code: { $in: ['JAYDEEP', 'JAYDEEPBHAI', 'JAYDEEPBHAIVEKARIYA'] }
    }).toArray();

    console.log(`Found ${links.length} matching links in ${dbName}`);

    // Total clicks across all 3
    const totalClicks = links.reduce((sum, l) => sum + (l.clickCount || 0), 0);

    // 1. Ensure canonical JAYDEEP link is updated with notes and merged clicks
    await trackingCol.updateOne(
      { code: 'JAYDEEP' },
      {
        $set: {
          name: 'Jaydeep Vekariya',
          code: 'JAYDEEP',
          phone: '9724502954',
          programId: 'prog-25oct-mega-seminar-2026',
          programName: 'Ek Duje Ke Liye Guinness World Record Couple Seminar',
          targetZoneId: 'zone-heartbeat',
          targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
          targetPrice: 999,
          paymentMode: 'ONLINE_ONLY',
          status: 'ACTIVE',
          notes: 'Surat Chapter',
          clickCount: totalClicks,
          updatedAt: new Date()
        }
      },
      { upsert: true }
    );
    console.log(`✅ Ensured canonical JAYDEEP link in ${dbName} (totalClicks: ${totalClicks})`);

    // 2. Remove the duplicate entries (JAYDEEPBHAI and JAYDEEPBHAIVEKARIYA)
    const delRes = await trackingCol.deleteMany({
      code: { $in: ['JAYDEEPBHAI', 'JAYDEEPBHAIVEKARIYA'] }
    });
    console.log(`✅ Deleted ${delRes.deletedCount} duplicate tracking link(s) from ${dbName}`);
  }

  // Also check if any submissions have the old codes and update to JAYDEEP
  const octDb = client.db('ekdujekeliye_oct25');
  const subUpdate = await octDb.collection('submission').updateMany(
    { trackingLinkCode: { $in: ['JAYDEEPBHAI', 'JAYDEEPBHAIVEKARIYA'] } },
    { $set: { trackingLinkCode: 'JAYDEEP', trackingLinkName: 'Jaydeep Vekariya' } }
  );
  console.log(`✅ Migrated ${subUpdate.modifiedCount} submissions in oct25 to trackingLinkCode: JAYDEEP`);

  await client.close();
  console.log('\n🎉 Successfully consolidated Jaydeep tracking links to single code: JAYDEEP!');
}

run().catch(console.error);
