import mongoose from 'mongoose';
import { MongoClient, ObjectId } from 'mongodb';
import fs from 'fs';
import path from 'path';
import { qrPassService } from '../../src/modules/passes/qrPass.service.js';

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
  await mongoose.connect(uri, { family: 4 });
  const client = new MongoClient(uri);
  await client.connect();
  console.log('Connected to MongoDB via MongoClient & Mongoose.');

  const priDb = client.db('ekdujekeliye');
  const octDb = client.db('ekdujekeliye_oct25');
  const testPriDb = client.db('ekdujekeliye_test');
  const testOctDb = client.db('ekdujekeliye_test_oct25');

  const inquiryId = 'EKDL-HB-0821';
  console.log(`\nReconciling registration ${inquiryId}...`);

  const reg = await octDb.collection('submission').findOne({ inquiryId });
  if (!reg) {
    throw new Error(`Registration ${inquiryId} not found in ekdujekeliye_oct25.submission`);
  }

  console.log('Found registration:', {
    inquiryId: reg.inquiryId,
    couple: `${reg.husbandName} & ${reg.wifeName}`,
    phone: reg.phoneNumber,
    currentStatus: reg.status,
    currentPayment: reg.payment?.status,
    team100: reg.team100MemberName
  });

  const now = new Date();
  const paidAt = reg.createdAt || now;

  // 1. Update Registration in ekdujekeliye_oct25.submission
  await octDb.collection('submission').updateOne(
    { _id: reg._id },
    {
      $set: {
        status: 'approved',
        payment: {
          provider: 'cash',
          status: 'captured',
          amount: 999,
          currency: 'INR',
          paidAt,
          attempts: reg.payment?.attempts || 1,
          createdAt: reg.payment?.createdAt || paidAt
        },
        updatedAt: now
      }
    }
  );
  console.log('✅ Updated registration in ekdujekeliye_oct25.submission: status=approved, payment.provider=cash, payment.status=captured');

  // Also update primary database submission if present
  await priDb.collection('submission').updateOne(
    { inquiryId },
    {
      $set: {
        status: 'approved',
        payment: {
          provider: 'cash',
          status: 'captured',
          amount: 999,
          currency: 'INR',
          paidAt,
          attempts: reg.payment?.attempts || 1,
          createdAt: reg.payment?.createdAt || paidAt
        },
        updatedAt: now
      }
    }
  );

  // 2. Generate and ensure entry Pass via qrPassService
  const updatedReg = await octDb.collection('submission').findOne({ inquiryId });
  const pass = await qrPassService.ensurePass(updatedReg, { id: updatedReg.programId, name: updatedReg.programName });
  console.log(`✅ Generated/Ensured digital pass ${pass.passId} (status: ${pass.status}) for ${inquiryId}`);

  // 3. Recalculate YARITU metrics and update team100_members
  const yarituId = reg.team100MemberId ? new ObjectId(String(reg.team100MemberId)) : null;
  const yarituMember = await priDb.collection('team100_members').findOne({
    $or: [
      ...(yarituId ? [{ _id: yarituId }] : []),
      { referralCode: 'YARRITU' },
      { name: 'YARITU' }
    ]
  });

  if (yarituMember) {
    const codeList = (yarituMember.promoCodes || []).map(p => p.code).filter(Boolean);
    const memberOr = [
      { team100MemberId: yarituMember._id },
      { team100ReferralCode: yarituMember.referralCode },
      ...(codeList.length > 0 ? [{ 'promoCode.code': { $in: codeList } }] : [])
    ];

    const confirmedRegs = await octDb.collection('submission').find({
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

    const totalRevenue = confirmedRegs.reduce((sum, r) => sum + (r.payment?.amount || r.zonePrice || 0), 0);

    await priDb.collection('team100_members').updateOne(
      { _id: yarituMember._id },
      {
        $set: {
          registeredCount: confirmedRegs.length,
          inquiriesCount,
          totalRevenue,
          updatedAt: now
        }
      }
    );
    console.log(`✅ Updated team100_members for YARITU: registeredCount=${confirmedRegs.length}, inquiriesCount=${inquiriesCount}, totalRevenue=₹${totalRevenue}`);

    // Sync to testPriDb
    await testPriDb.collection('team100_members').updateOne(
      { referralCode: 'YARRITU' },
      {
        $set: {
          registeredCount: confirmedRegs.length,
          inquiriesCount,
          totalRevenue,
          updatedAt: now
        }
      }
    );
  }

  // 4. Parity update for testOctDb
  await testOctDb.collection('submission').updateOne(
    { inquiryId },
    { $set: updatedReg },
    { upsert: true }
  );
  console.log('✅ Parity updated for ekdujekeliye_test_oct25.submission');

  await client.close();
  await mongoose.disconnect();
  console.log('\n🎉 Successfully reconciled EKDL-HB-0821 under YARITU cash quota!');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
