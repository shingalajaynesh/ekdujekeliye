import { MongoClient, ObjectId } from 'mongodb';
import fs from 'fs';
import mongoose from 'mongoose';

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

  console.log('Connected to MongoDB.');

  const prodDb = client.db('ekdujekeliye');
  const testDb = client.db('ekdujekeliye_test');
  const oct25Db = client.db('ekdujekeliye_oct25');
  const testOct25Db = client.db('ekdujekeliye_test_oct25');

  const prodHardik = await prodDb.collection('team100_members').findOne({ referralCode: 'HARDIK' });
  const testHardik = await testDb.collection('team100_members').findOne({ referralCode: 'HARDIK' });

  if (!prodHardik) {
    throw new Error('Hardik Goti not found in team100_members');
  }

  // Step 1: Update Chintan & Yogi Saliya (EKDL-HB-0576)
  console.log('\n--- Step 1: Updating Chintan & Yogi Saliya (EKDL-HB-0576) ---');
  const chintanFields = {
    team100MemberId: prodHardik._id,
    team100MemberName: prodHardik.name || 'Hardik Goti',
    team100ReferralCode: 'HARDIK',
    paymentMode: 'cash',
    'payment.provider': 'cash',
    'payment.status': 'captured',
    status: 'approved',
    updatedAt: new Date()
  };

  await oct25Db.collection('submission').updateOne(
    { inquiryId: 'EKDL-HB-0576' },
    { $set: chintanFields }
  );

  const testChintanFields = { ...chintanFields };
  if (testHardik) testChintanFields.team100MemberId = testHardik._id;
  await testOct25Db.collection('submission').updateOne(
    { inquiryId: 'EKDL-HB-0576' },
    { $set: testChintanFields },
    { upsert: true }
  );
  console.log('✅ Chintan & Yogi Saliya (EKDL-HB-0576) verified and linked to Hardik Goti.');

  // Step 2: Ensure Chirag Goti & Sheetal Goti (EKDL-HB-0786) in both ekdujekeliye_oct25 and ekdujekeliye_test_oct25
  console.log('\n--- Step 2: Ensuring Chirag Goti & Sheetal Goti (EKDL-HB-0786) ---');
  let testDoc = await testOct25Db.collection('submission').findOne({ inquiryId: 'EKDL-HB-0786' });
  if (!testDoc) {
    testDoc = await oct25Db.collection('submission').findOne({ inquiryId: 'EKDL-HB-0786' });
  }

  if (!testDoc) {
    throw new Error('EKDL-HB-0786 not found in testOct25Db or oct25Db');
  }

  const chiragProdDoc = {
    ...testDoc,
    team100MemberId: prodHardik._id,
    team100MemberName: prodHardik.name || 'Hardik Goti',
    team100ReferralCode: 'HARDIK',
    paymentMode: 'cash',
    payment: {
      ...testDoc.payment,
      provider: 'cash',
      status: 'captured',
      amount: 999,
      paidAt: new Date(),
      createdAt: new Date()
    },
    anniversaryDate: '2016-11-23',
    status: 'approved',
    updatedAt: new Date()
  };

  await oct25Db.collection('submission').updateOne(
    { inquiryId: 'EKDL-HB-0786' },
    { $set: chiragProdDoc },
    { upsert: true }
  );

  const chiragTestDoc = {
    ...chiragProdDoc,
    team100MemberId: testHardik ? testHardik._id : prodHardik._id
  };

  await testOct25Db.collection('submission').updateOne(
    { inquiryId: 'EKDL-HB-0786' },
    { $set: chiragTestDoc },
    { upsert: true }
  );
  console.log('✅ Chirag Goti & Sheetal Goti (EKDL-HB-0786) saved to both prod and test databases.');

  // Also ensure pass in prodDb.passes
  const existingProdPass = await prodDb.collection('passes').findOne({ inquiryId: 'EKDL-HB-0786' });
  if (!existingProdPass) {
    const testPass = await testDb.collection('passes').findOne({ inquiryId: 'EKDL-HB-0786' });
    if (testPass) {
      await prodDb.collection('passes').insertOne({
        ...testPass,
        registrationId: chiragProdDoc._id
      });
      console.log('✅ Pass synced to ekdujekeliye.passes for EKDL-HB-0786');
    }
  }

  // Step 3: Count and sync all registrations for Hardik Goti
  console.log('\n--- Step 3: Recalculating and Synchronizing Hardik Goti Ambassador Totals ---');
  const memberOr = [
    { team100MemberId: prodHardik._id },
    { team100ReferralCode: 'HARDIK' },
    { 'promoCode.code': 'HARDIK9' }
  ];

  const hardikRegs = await oct25Db.collection('submission').find({
    isDeleted: { $ne: true },
    $and: [
      { $or: memberOr },
      { $or: [{ status: 'approved' }, { 'payment.status': 'captured' }] }
    ]
  }, {
    projection: { inquiryId: 1, husbandName: 1, wifeName: 1, surname: 1, phoneNumber: 1, payment: 1, zonePrice: 1, status: 1 }
  }).sort({ inquiryId: 1 }).toArray();

  const confirmedCount = hardikRegs.length;
  const totalRevenue = hardikRegs.reduce((sum, r) => sum + (r.payment?.amount || r.zonePrice || 0), 0);
  const remainingQuota = Math.max(0, 50 - confirmedCount);

  console.log(`Hardik Goti Live Totals:`);
  console.log(`  - Confirmed Registrations: ${confirmedCount} / 50`);
  console.log(`  - Total Revenue: ₹${totalRevenue}`);
  console.log(`  - Remaining Quota: ${remainingQuota}`);
  console.log(`  - Progress: ${Math.round((confirmedCount / 50) * 100)}%`);

  await prodDb.collection('team100_members').updateOne(
    { _id: prodHardik._id },
    {
      $set: {
        registeredCount: confirmedCount,
        inquiriesCount: confirmedCount,
        totalRevenue,
        remainingSeats: remainingQuota,
        updatedAt: new Date()
      }
    }
  );

  if (testHardik) {
    await testDb.collection('team100_members').updateOne(
      { _id: testHardik._id },
      {
        $set: {
          registeredCount: confirmedCount,
          inquiriesCount: confirmedCount,
          totalRevenue,
          remainingSeats: remainingQuota,
          updatedAt: new Date()
        }
      }
    );
  }

  console.log(`\nAll ${hardikRegs.length} Registrations Attributed to Hardik Goti:`);
  hardikRegs.forEach((r, idx) => {
    console.log(`  #${String(idx + 1).padStart(2, ' ')} | ${r.inquiryId} | ${r.husbandName} & ${r.wifeName} ${r.surname} | ${r.phoneNumber} | ₹${r.payment?.amount || r.zonePrice} | ${r.payment?.provider}`);
  });

  await client.close();
  console.log('\n✅ All updates completed successfully!');
}

run().catch((err) => {
  console.error('Execution error:', err);
  process.exit(1);
});
