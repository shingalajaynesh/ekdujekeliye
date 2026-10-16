import { MongoClient, ObjectId } from 'mongodb';
import fs from 'fs';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { ensurePass } from '../../src/modules/passes/qrPass.service.js';

const envPath = fs.existsSync('backend/.env') ? 'backend/.env' : '.env';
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
  if (!uri) throw new Error('MongoDB URI not found');

  const client = new MongoClient(uri);
  await client.connect();
  console.log('Connected to MongoDB via native client.');

  // Also connect Mongoose for qrPassService
  await mongoose.connect(uri, { autoIndex: false });
  console.log('Connected to MongoDB via Mongoose.');

  const mainDb = client.db('ekdujekeliye');
  const oct25Db = client.db('ekdujekeliye_oct25');
  const testDb = client.db('ekdujekeliye_test');
  const testOct25Db = client.db('ekdujekeliye_test_oct25');

  const prodHardik = await mainDb.collection('team100_members').findOne({ referralCode: 'HARDIK' });
  const testHardik = await testDb.collection('team100_members').findOne({ referralCode: 'HARDIK' });

  if (!prodHardik) {
    throw new Error('Hardik Goti (referralCode: HARDIK) not found in team100_members');
  }

  const cleanHPhone = '9909097949';
  const cleanWPhone = '9313474258';
  const email = 'Bhaveshmaniya64@gmail.com';
  const husbandName = 'Bhaveshbhai Damjibhai Maniya';
  const wifeName = 'Amisha Bhaveshbhai Maniya';
  const surname = 'Maniya';
  const programId = 'prog-25oct-mega-seminar-2026';
  const programName = 'Ek Duje Ke Liye - World Record Couple Seminar';
  const programDate = '2026-10-25';
  const programTime = '1:30 PM';
  const zoneId = 'zone-heartbeat';
  const zoneName = 'Heartbeat';
  const tierPrice = 999;

  // 1. Check if already registered
  const existing = await oct25Db.collection('submission').findOne({
    $or: [
      { phoneNumber: cleanHPhone },
      { 'husband.phone': cleanHPhone },
      { 'wife.phone': cleanHPhone },
      { phoneNumber: cleanWPhone },
      { 'husband.phone': cleanWPhone },
      { 'wife.phone': cleanWPhone },
      { 'husband.email': email },
      { 'wife.email': email }
    ],
    isDeleted: { $ne: true }
  });

  if (existing) {
    console.log(`⚠️ Registration already exists: ${existing.inquiryId} (${existing.status})`);
    await client.close();
    await mongoose.disconnect();
    return existing;
  }

  // 2. Assign Gate
  const countGateC = await oct25Db.collection('submission').countDocuments({
    programId,
    zoneId,
    gate: 'Gate C',
    status: { $ne: 'rejected' }
  });
  const assignedGate = countGateC < 700 ? 'Gate C' : 'Gate D';

  // 3. Atomically increment counter
  const counterKey = `inquiryNumber_${programId}_HB`;
  const counterRes = await mainDb.collection('counter').findOneAndUpdate(
    { $or: [{ _id: counterKey }, { name: counterKey }] },
    { $inc: { seq: 1 }, $set: { name: counterKey } },
    { returnDocument: 'after', upsert: true }
  );

  const seq = counterRes.value ? counterRes.value.seq : (counterRes.seq || 804);
  const inquiryId = `EKDL-HB-${String(seq).padStart(4, '0')}`;
  console.log(`Generated inquiryId: ${inquiryId} (seq: ${seq})`);

  const checkDup = await oct25Db.collection('submission').findOne({ inquiryId });
  if (checkDup) {
    throw new Error(`Inquiry ID collision detected: ${inquiryId}`);
  }

  const customerToken = crypto.randomBytes(16).toString('hex');
  const now = new Date();
  const regId = new ObjectId();

  const doc = {
    _id: regId,
    inquiryId,
    customerToken,
    husbandName,
    wifeName,
    surname,
    phoneNumber: cleanHPhone,
    husband: {
      name: husbandName,
      phone: cleanHPhone,
      normalizedPhone: `+91${cleanHPhone}`,
      email,
      normalizedEmail: email.toLowerCase()
    },
    wife: {
      name: wifeName,
      phone: cleanWPhone,
      normalizedPhone: `+91${cleanWPhone}`,
      email,
      normalizedEmail: email.toLowerCase()
    },
    anniversaryDate: null,
    primaryContact: 'husband',
    whatsappOptIn: true,
    whatsappOptInAt: now,
    whatsappConsentSource: 'team100_referral_cash',
    whatsappMarketingOptIn: false,
    whatsappOptOutAt: null,
    whatsappOptOutReason: '',
    programId,
    programName,
    programDate,
    programTime,
    couplePhoto: '/sample_couple.png',
    paymentScreenshot: null,
    status: 'approved',
    isVip: false,
    paymentMode: 'cash',
    payment: {
      provider: 'cash',
      status: 'captured',
      amount: tierPrice,
      currency: 'INR',
      paidAt: now,
      createdAt: now,
      attempts: 1
    },
    promoCode: {
      code: 'HARDIK9',
      discountAmount: 0,
      originalAmount: tierPrice,
      appliedAt: now
    },
    vipLinkCode: null,
    vipLinkName: null,
    vipCategory: null,
    team100MemberId: prodHardik._id,
    team100MemberName: prodHardik.name || 'Hardik Goti',
    team100ReferralCode: 'HARDIK',
    zoneId,
    zoneName,
    zonePrice: tierPrice,
    gate: assignedGate,
    attendance: 'unmarked',
    attendanceAt: null,
    attendanceMarkedAt: null,
    attendanceMethod: null,
    isDeleted: false,
    deletedAt: null,
    rejectionReason: '',
    photoZoom: 1,
    photoOffsetX: 0,
    photoOffsetY: 0,
    photoRotate: 0,
    frameExportStatus: 'NOT_EXPORTED',
    frameExportedAt: null,
    frameExportBatch: 0,
    paymentReminder: {
      count: 0,
      lastSentAt: null,
      nextReminderAt: null
    },
    finalization: {
      workerLease: { leaseId: null, expiresAt: null },
      capacityLease: { leaseId: null, expiresAt: null },
      state: 'COMPLETE',
      capacityState: 'COMPLETE',
      capacityIncremented: true,
      ledgerState: 'COMPLETE',
      ledgerRecorded: true,
      passState: 'COMPLETE',
      passIssued: true,
      notificationState: 'COMPLETE',
      notificationQueued: false,
      remindersState: 'COMPLETE',
      remindersCancelled: true,
      lifecycleState: 'COMPLETE',
      lifecycleScheduled: false,
      attempts: 0,
      lastError: null,
      nextRetryAt: null,
      completedAt: now
    },
    invitationCardUrl: null,
    invitationHash: null,
    invitationVersion: 1,
    invitationGeneratedAt: null,
    previousInquiryId: null,
    mediaProvider: 'R2',
    r2Media: null,
    testRunId: null,
    lastLoginAt: null,
    lastLoginIp: null,
    lastLoginLocation: null,
    transferHistory: [],
    upgradeHistory: [],
    createdAt: now,
    updatedAt: now
  };

  // 4. Insert into ekdujekeliye_oct25.submission
  await oct25Db.collection('submission').insertOne(doc);
  console.log(`✅ Inserted into ekdujekeliye_oct25.submission (${inquiryId})`);

  // 5. Mirror to ekdujekeliye_test_oct25.submission
  try {
    const testDoc = {
      ...doc,
      _id: new ObjectId(),
      team100MemberId: testHardik ? testHardik._id : prodHardik._id
    };
    await testOct25Db.collection('submission').insertOne(testDoc);
    console.log(`✅ Mirrored into ekdujekeliye_test_oct25.submission (${inquiryId})`);
  } catch (err) {
    console.warn('Mirror to test oct25 failed:', err.message);
  }

  // 6. Ensure Pass
  try {
    const pass = await ensurePass(doc, { id: programId });
    console.log(`✅ Digital Pass generated (${pass.passId}) with QR token.`);
  } catch (passErr) {
    console.warn('Pass generation notice:', passErr.message);
  }

  // 7. Recalculate Hardik Goti totals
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
  }).toArray();

  const confirmedCount = hardikRegs.length;
  const totalRevenue = hardikRegs.reduce((sum, r) => sum + (r.payment?.amount || r.zonePrice || 0), 0);
  const remainingQuota = Math.max(0, 50 - confirmedCount);

  console.log(`\nHardik Goti Updated Stats:`);
  console.log(`  - Confirmed: ${confirmedCount} / 50`);
  console.log(`  - Total Revenue: ₹${totalRevenue}`);
  console.log(`  - Remaining Seats: ${remainingQuota}`);

  await mainDb.collection('team100_members').updateOne(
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

  console.log('\n--- Registration Complete ---');
  console.log(`Inquiry ID: ${inquiryId}`);
  console.log(`Couple: ${husbandName} & ${wifeName}`);
  console.log(`Ambassador: Hardik Goti (HARDIK)`);
  console.log(`Tier: Heartbeat (₹999)`);
  console.log(`Gate: ${assignedGate}`);
  console.log(`Payment Mode: Cash`);
  console.log(`Payment Status: Captured (Approved)`);
  console.log(`Pass URL: https://www.ekdujekeliye.in/pass/${inquiryId}`);

  await client.close();
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Registration failed:', err);
  process.exit(1);
});
