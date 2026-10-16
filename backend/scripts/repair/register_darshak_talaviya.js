import { MongoClient, ObjectId } from 'mongodb';
import fs from 'fs';
import crypto from 'crypto';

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
  if (!uri) throw new Error('MongoDB URI not found in .env');

  const client = new MongoClient(uri);
  await client.connect();
  console.log('Connected to MongoDB.');

  const mainDb = client.db('ekdujekeliye');
  const oct25Db = client.db('ekdujekeliye_oct25');
  const testOct25Db = client.db('ekdujekeliye_test_oct25');

  const cleanPhone = '9106923633';
  const email = 'darshakrtalaviya@gmail.com';
  const husbandName = 'Darshak Talaviya';
  const wifeName = 'Mansi Talaviya';
  const surname = 'Talaviya';
  const anniversaryDate = '2026-12-13';
  const tierPrice = 999;
  const tierName = 'Heartbeat';
  const zoneId = 'zone-heartbeat';
  const programId = 'prog-25oct-mega-seminar-2026';
  const programName = 'Ek Duje Ke Liye - World Record Couple Seminar';
  const programDate = '2026-10-25';
  const programTime = '1:30 PM';

  // 1. Check if already exists in ekdujekeliye_oct25
  const existing = await oct25Db.collection('submission').findOne({
    $or: [
      { phoneNumber: cleanPhone },
      { 'husband.phone': cleanPhone },
      { 'wife.phone': cleanPhone },
      { 'husband.email': email },
      { 'wife.email': email }
    ],
    isDeleted: { $ne: true }
  });

  if (existing) {
    console.log(`Registration already exists for Darshak Talaviya: ${existing.inquiryId} (${existing.status})`);
    await client.close();
    return existing;
  }

  // 2. Determine Gate for Heartbeat
  const countGateC = await oct25Db.collection('submission').countDocuments({
    programId,
    zoneId,
    gate: 'Gate C',
    status: { $ne: 'rejected' }
  });
  const assignedGate = countGateC < 700 ? 'Gate C' : 'Gate D';

  // 3. Atomically increment counter for Heartbeat tier
  const counterKey = `inquiryNumber_${programId}_HB`;
  const counterRes = await mainDb.collection('counter').findOneAndUpdate(
    { $or: [{ _id: counterKey }, { name: counterKey }] },
    { $inc: { seq: 1 }, $set: { name: counterKey } },
    { returnDocument: 'after', upsert: true }
  );

  const seq = counterRes.value ? counterRes.value.seq : (counterRes.seq || 801);
  const inquiryId = `EKDL-HB-${String(seq).padStart(4, '0')}`;
  console.log(`Generated inquiryId: ${inquiryId} (seq: ${seq})`);

  // Ensure unique inquiryId safety
  const checkDuplicate = await oct25Db.collection('submission').findOne({ inquiryId });
  if (checkDuplicate) {
    throw new Error(`InquiryId collision detected: ${inquiryId} already exists!`);
  }

  const customerToken = crypto.randomBytes(16).toString('hex');
  const now = new Date();

  const registrationDoc = {
    _id: new ObjectId(),
    inquiryId,
    customerToken,
    husbandName,
    wifeName,
    surname,
    phoneNumber: cleanPhone,
    husband: {
      name: husbandName,
      phone: cleanPhone,
      normalizedPhone: `+91${cleanPhone}`,
      email,
      normalizedEmail: email
    },
    wife: {
      name: wifeName,
      phone: cleanPhone,
      normalizedPhone: `+91${cleanPhone}`,
      email,
      normalizedEmail: email
    },
    anniversaryDate,
    primaryContact: 'husband',
    whatsappOptIn: true,
    whatsappOptInAt: now,
    whatsappConsentSource: 'registration_form',
    whatsappMarketingOptIn: false,
    whatsappOptOutAt: null,
    whatsappOptOutReason: '',
    programId,
    programName,
    programDate,
    programTime,
    couplePhoto: '/sample_couple.png',
    paymentScreenshot: null,
    status: 'pending',
    isVip: false,
    payment: {
      provider: 'razorpay',
      status: 'pending',
      amount: tierPrice,
      currency: 'INR',
      paidAt: null,
      attempts: 0,
      createdAt: now
    },
    promoCode: {
      code: null,
      discountAmount: 0,
      originalAmount: null,
      appliedAt: null
    },
    vipLinkCode: null,
    vipLinkName: null,
    vipCategory: null,
    team100MemberId: null,
    team100MemberName: null,
    team100ReferralCode: null,
    zoneId,
    zoneName: tierName,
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
      state: 'PENDING',
      capacityState: 'PENDING',
      capacityIncremented: false,
      ledgerState: 'PENDING',
      ledgerRecorded: false,
      passState: 'PENDING',
      passIssued: false,
      notificationState: 'PENDING',
      notificationQueued: false,
      remindersState: 'PENDING',
      remindersCancelled: false,
      lifecycleState: 'PENDING',
      lifecycleScheduled: false,
      attempts: 0,
      lastError: null,
      nextRetryAt: null,
      completedAt: null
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

  // Insert into ekdujekeliye_oct25.submission
  await oct25Db.collection('submission').insertOne(registrationDoc);
  console.log(`✅ Successfully inserted registration in ekdujekeliye_oct25.submission (${inquiryId})`);

  // Mirror into ekdujekeliye_test_oct25.submission
  try {
    const clone = { ...registrationDoc, _id: new ObjectId() };
    await testOct25Db.collection('submission').insertOne(clone);
    console.log(`✅ Mirrored into ekdujekeliye_test_oct25.submission (${inquiryId})`);
  } catch (err) {
    console.warn(`Could not mirror to test_oct25: ${err.message}`);
  }

  console.log('\n--- Registration Summary ---');
  console.log(`Inquiry ID: ${inquiryId}`);
  console.log(`Couple: ${husbandName} & ${wifeName}`);
  console.log(`Mobile: ${cleanPhone}`);
  console.log(`Email: ${email}`);
  console.log(`Anniversary: ${anniversaryDate}`);
  console.log(`Tier: ${tierName} (₹${tierPrice})`);
  console.log(`Gate: ${assignedGate}`);
  console.log(`Status: pending`);
  console.log(`Payment Status: pending`);
  console.log(`Payment Link: https://www.ekdujekeliye.in/payment/${inquiryId}`);

  await client.close();
}

run().catch((err) => {
  console.error('Registration error:', err);
  process.exit(1);
});
