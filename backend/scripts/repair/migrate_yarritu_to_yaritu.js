import { MongoClient, ObjectId } from 'mongodb';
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

  const priDb = client.db('ekdujekeliye');
  const octDb = client.db('ekdujekeliye_oct25');
  const testPriDb = client.db('ekdujekeliye_test');
  const testOctDb = client.db('ekdujekeliye_test_oct25');

  console.log('=== 1. MIGRATE TEAM100 MEMBER (YARRITU -> YARITU) ===');
  const yarituMember = await priDb.collection('team100_members').findOne({
    $or: [
      { referralCode: 'YARRITU' },
      { referralCode: 'YARITU' },
      { name: 'YARITU' }
    ]
  });

  if (!yarituMember) {
    throw new Error('YARITU member not found in team100_members!');
  }

  console.log('Current Member:', {
    _id: yarituMember._id,
    name: yarituMember.name,
    referralCode: yarituMember.referralCode
  });

  const updatedPromoCodes = [
    {
      tierId: 'zone-heartbeat',
      tierName: 'Heartbeat',
      tierPrice: 999,
      code: 'YARITU9',
      isActive: true,
      _id: new ObjectId()
    },
    {
      tierId: 'zone-warm-hug',
      tierName: 'Warm Hug',
      tierPrice: 1499,
      code: 'YARITU14',
      isActive: false,
      _id: new ObjectId()
    },
    {
      tierId: 'zone-pure-love',
      tierName: 'Pure Love',
      tierPrice: 2999,
      code: 'YARITU29',
      isActive: false,
      _id: new ObjectId()
    },
    {
      tierId: 'zone-beloved',
      tierName: 'Beloved',
      tierPrice: 3499,
      code: 'YARITU34',
      isActive: false,
      _id: new ObjectId()
    },
    {
      tierId: 'zone-forever-love',
      tierName: 'Forever Love',
      tierPrice: 4999,
      code: 'YARITU49',
      isActive: false,
      _id: new ObjectId()
    }
  ];

  await priDb.collection('team100_members').updateOne(
    { _id: yarituMember._id },
    {
      $set: {
        referralCode: 'YARITU',
        promoCodes: updatedPromoCodes,
        updatedAt: new Date()
      }
    }
  );
  console.log('✅ Updated ekdujekeliye.team100_members referralCode to "YARITU" and promo codes to YARITU9..49');

  // Parity update to testPriDb
  await testPriDb.collection('team100_members').updateOne(
    { _id: yarituMember._id },
    {
      $set: {
        referralCode: 'YARITU',
        promoCodes: updatedPromoCodes,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );

  console.log('=== 2. MIGRATE PROMOCODES IN PRIMARY AND OCT25 DBS ===');
  // Upsert promo codes into promocodes collection
  const promoPayloads = updatedPromoCodes.map(p => ({
    code: p.code,
    description: `Team 100 Ambassador (${yarituMember.name}) - ${p.tierName}`,
    discountType: 'FLAT',
    discountValue: 0,
    minOrderAmount: 0,
    applicableEvents: [yarituMember.programId, 'prog-25oct-mega-seminar-2026'],
    applicableZones: [p.tierId],
    isActive: p.isActive,
    validFrom: new Date(),
    updatedAt: new Date()
  }));

  for (const p of promoPayloads) {
    await priDb.collection('promocodes').updateOne(
      { code: p.code },
      { $set: p },
      { upsert: true }
    );
    await octDb.collection('promocodes').updateOne(
      { code: p.code },
      { $set: p },
      { upsert: true }
    );
  }
  // Also keep YARRITU9 active as legacy alias in promocodes collection so existing links don't break
  await priDb.collection('promocodes').updateOne(
    { code: 'YARRITU9' },
    {
      $set: {
        code: 'YARRITU9',
        description: 'Team 100 Ambassador (YARITU) - Heartbeat (Legacy Alias)',
        discountType: 'FLAT',
        discountValue: 0,
        applicableEvents: [yarituMember.programId, 'prog-25oct-mega-seminar-2026'],
        applicableZones: ['zone-heartbeat'],
        isActive: true,
        validFrom: new Date()
      }
    },
    { upsert: true }
  );
  await octDb.collection('promocodes').updateOne(
    { code: 'YARRITU9' },
    {
      $set: {
        code: 'YARRITU9',
        description: 'Team 100 Ambassador (YARITU) - Heartbeat (Legacy Alias)',
        discountType: 'FLAT',
        discountValue: 0,
        applicableEvents: [yarituMember.programId, 'prog-25oct-mega-seminar-2026'],
        applicableZones: ['zone-heartbeat'],
        isActive: true,
        validFrom: new Date()
      }
    },
    { upsert: true }
  );
  console.log('✅ Upserted YARITU9..49 and legacy alias YARRITU9 into promocodes in priDb and octDb');

  console.log('=== 3. MIGRATE SUBMISSIONS IN OCT25 AND TEST DBS ===');
  const octUpdateRes = await octDb.collection('submission').updateMany(
    {
      $or: [
        { team100ReferralCode: 'YARRITU' },
        { 'promoCode.code': 'YARRITU9' }
      ]
    },
    {
      $set: {
        team100ReferralCode: 'YARITU',
        'promoCode.code': 'YARITU9',
        updatedAt: new Date()
      }
    }
  );
  console.log(`✅ Updated ${octUpdateRes.modifiedCount} submission(s) in ekdujekeliye_oct25.submission`);

  const priSubUpdateRes = await priDb.collection('submission').updateMany(
    {
      $or: [
        { team100ReferralCode: 'YARRITU' },
        { 'promoCode.code': 'YARRITU9' }
      ]
    },
    {
      $set: {
        team100ReferralCode: 'YARITU',
        'promoCode.code': 'YARITU9',
        updatedAt: new Date()
      }
    }
  );
  console.log(`✅ Updated ${priSubUpdateRes.modifiedCount} submission(s) in ekdujekeliye.submission`);

  const testOctUpdateRes = await testOctDb.collection('submission').updateMany(
    {
      $or: [
        { team100ReferralCode: 'YARRITU' },
        { 'promoCode.code': 'YARRITU9' }
      ]
    },
    {
      $set: {
        team100ReferralCode: 'YARITU',
        'promoCode.code': 'YARITU9',
        updatedAt: new Date()
      }
    }
  );
  console.log(`✅ Updated ${testOctUpdateRes.modifiedCount} submission(s) in ekdujekeliye_test_oct25.submission`);

  console.log('=== 4. RECALCULATE YARITU COUNTS ===');
  const codeList = updatedPromoCodes.map(p => p.code).concat(['YARRITU', 'YARRITU9']);
  const memberOr = [
    { team100MemberId: yarituMember._id },
    { team100ReferralCode: 'YARITU' },
    { team100ReferralCode: 'YARRITU' },
    { 'promoCode.code': { $in: codeList } }
  ];

  const confirmedCouples = await octDb.collection('submission').find({
    isDeleted: { $ne: true },
    $and: [
      { $or: memberOr },
      { $or: [{ status: 'approved' }, { 'payment.status': 'captured' }] }
    ]
  }).toArray();

  const inquiriesCount = await octDb.collection('submission').countDocuments({
    isDeleted: { $ne: true },
    $or: memberOr
  });

  const totalRevenue = confirmedCouples.reduce((sum, r) => sum + (r.payment?.amount || r.zonePrice || 0), 0);

  await priDb.collection('team100_members').updateOne(
    { _id: yarituMember._id },
    {
      $set: {
        registeredCount: confirmedCouples.length,
        inquiriesCount,
        totalRevenue,
        updatedAt: new Date()
      }
    }
  );
  console.log(`✅ Recalculated YARITU metrics: registeredCount=${confirmedCouples.length}, inquiriesCount=${inquiriesCount}, totalRevenue=₹${totalRevenue}`);

  await client.close();
  console.log('\n🎉 Successfully migrated all YARRITU occurrences to YARITU with legacy alias support!');
}

run().catch(console.error);
