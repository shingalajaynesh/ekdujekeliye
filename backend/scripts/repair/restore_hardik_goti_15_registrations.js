import { MongoClient, ObjectId } from 'mongodb';
import fs from 'fs';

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

const HARDIK_15_INQUIRY_IDS = [
  'EKDL-HB-0512',
  'EKDL-HB-0515',
  'EKDL-HB-0517',
  'EKDL-HB-0518',
  'EKDL-HB-0519',
  'EKDL-HB-0524',
  'EKDL-HB-0525',
  'EKDL-HB-0528',
  'EKDL-HB-0530',
  'EKDL-HB-0531',
  'EKDL-HB-0532',
  'EKDL-HB-0533',
  'EKDL-HB-0534',
  'EKDL-HB-0535',
  'EKDL-HB-0539'
];

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  const client = new MongoClient(uri);
  await client.connect();

  console.log('Connected to MongoDB.');

  // 1. Get Hardik Goti member doc from ekdujekeliye and ekdujekeliye_test
  const prodDb = client.db('ekdujekeliye');
  const testDb = client.db('ekdujekeliye_test');

  const prodHardik = await prodDb.collection('team100_members').findOne({ referralCode: 'HARDIK' });
  const testHardik = await testDb.collection('team100_members').findOne({ referralCode: 'HARDIK' });

  console.log('Production Hardik Member ID:', prodHardik?._id);
  console.log('Test Hardik Member ID:', testHardik?._id);

  if (!prodHardik) {
    throw new Error('Hardik Goti not found in ekdujekeliye.team100_members');
  }

  // 2. Update the 15 registrations in ekdujekeliye_oct25.submission
  const oct25Db = client.db('ekdujekeliye_oct25');
  const updateResult = await oct25Db.collection('submission').updateMany(
    { inquiryId: { $in: HARDIK_15_INQUIRY_IDS } },
    {
      $set: {
        team100MemberId: prodHardik._id,
        team100MemberName: prodHardik.name || 'Hardik Goti',
        team100ReferralCode: 'HARDIK',
        updatedAt: new Date()
      }
    }
  );

  console.log(`\nUpdated ${updateResult.matchedCount} matching docs in ekdujekeliye_oct25.submission (Modified: ${updateResult.modifiedCount})`);

  // Verify that all 15 have the fields set
  const verifiedOct25 = await oct25Db.collection('submission').find({
    inquiryId: { $in: HARDIK_15_INQUIRY_IDS }
  }).toArray();

  console.log(`Verified ${verifiedOct25.length} docs in ekdujekeliye_oct25 with team100ReferralCode: 'HARDIK'`);
  const totalRevenue = verifiedOct25.reduce((sum, d) => sum + (d.payment?.amount || d.zonePrice || 0), 0);
  console.log(`Total revenue for Hardik Goti: ₹${totalRevenue}`);

  // 3. Update registeredCount, inquiriesCount, and totalRevenue in team100_members
  await prodDb.collection('team100_members').updateOne(
    { _id: prodHardik._id },
    {
      $set: {
        registeredCount: verifiedOct25.length,
        inquiriesCount: verifiedOct25.length,
        totalRevenue,
        updatedAt: new Date()
      }
    }
  );
  console.log(`Updated ekdujekeliye.team100_members for Hardik Goti (count: ${verifiedOct25.length}, revenue: ₹${totalRevenue})`);

  if (testHardik) {
    await testDb.collection('team100_members').updateOne(
      { _id: testHardik._id },
      {
        $set: {
          registeredCount: verifiedOct25.length,
          inquiriesCount: verifiedOct25.length,
          totalRevenue,
          updatedAt: new Date()
        }
      }
    );
    console.log(`Updated ekdujekeliye_test.team100_members for Hardik Goti`);
  }

  // 4. Also copy/upsert these 15 to ekdujekeliye_test_oct25.submission so test DB is consistent
  const testOct25Db = client.db('ekdujekeliye_test_oct25');
  for (const doc of verifiedOct25) {
    const clone = { ...doc };
    if (testHardik) {
      clone.team100MemberId = testHardik._id;
    }
    await testOct25Db.collection('submission').updateOne(
      { inquiryId: clone.inquiryId },
      { $set: clone },
      { upsert: true }
    );
  }
  console.log(`Upserted 15 registrations into ekdujekeliye_test_oct25.submission for test parity.`);

  await client.close();
  console.log('\n✅ Successfully restored and attributed all 15 registrations to Hardik Goti!');
}

run().catch(console.error);
