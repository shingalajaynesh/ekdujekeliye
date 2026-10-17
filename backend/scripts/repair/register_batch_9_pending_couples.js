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

  const programId = 'prog-25oct-mega-seminar-2026';
  const programName = 'Ek Duje Ke Liye - World Record Couple Seminar';
  const programDate = '2026-10-25';
  const programTime = '1:30 PM';
  const tierPrice = 999;
  const tierName = 'Heartbeat';
  const zoneId = 'zone-heartbeat';

  const couples = [
    {
      num: 1,
      husbandName: 'Tushar Godhani',
      wifeName: 'Bhavana Godhani',
      surname: 'Godhani',
      husbandPhone: '9033700448',
      wifePhone: '7984887226',
      email: 'godhanitushar16891@gmail.com',
      anniversaryDate: '2017-02-16',
      note: 'All details complete'
    },
    {
      num: 2,
      husbandName: 'Vipul Khunt',
      wifeName: 'Sejal Khunt',
      surname: 'Khunt',
      husbandPhone: '9067365355',
      wifePhone: '9067365355',
      email: 'Vipulkhunt@gmail.com',
      anniversaryDate: '2007-02-20',
      note: 'Wife personal mobile not provided; husband WhatsApp number used for both'
    },
    {
      num: 3,
      husbandName: 'Yogesh Kalathiya',
      wifeName: 'Rupal Kalathiya',
      surname: 'Kalathiya',
      husbandPhone: '9913763026',
      wifePhone: '9725234123',
      email: 'Yogeshkalathiya89@gmail.com',
      anniversaryDate: '2012-12-09',
      note: 'All details complete'
    },
    {
      num: 4,
      husbandName: 'Parth Koyani',
      wifeName: 'Mital Koyani',
      surname: 'Koyani',
      husbandPhone: '9904898247',
      wifePhone: '8487922494',
      email: 'parth.koyani111@gmail.com',
      anniversaryDate: '2020-12-10',
      note: 'All details complete'
    },
    {
      num: 5,
      husbandName: 'Hardik Maniya',
      wifeName: 'Manisha Maniya',
      surname: 'Maniya',
      husbandPhone: '9586868777',
      wifePhone: '9737399050',
      email: 'Hardikmaniya355@gmail.com',
      anniversaryDate: '2019-12-06',
      note: 'All details complete'
    },
    {
      num: 6,
      husbandName: 'Vishal Kalathiya',
      wifeName: 'Bhumi Kalathiya',
      surname: 'Kalathiya',
      husbandPhone: '6353561197',
      wifePhone: '6353561197',
      email: 'YogeshKalathiya89@gmail.com',
      anniversaryDate: '2020-02-14',
      note: 'Wife personal mobile not provided; husband mobile used for both'
    },
    {
      num: 7,
      husbandName: 'Tushar Bambhaniya',
      wifeName: 'Bina Bambhaniya',
      surname: 'Bambhaniya',
      husbandPhone: '8866336732',
      wifePhone: '9265919950',
      email: 'tusharbamabhaniya007@gmail.com',
      anniversaryDate: '2026-01-23',
      note: 'All details complete'
    },
    {
      num: 8,
      husbandName: 'Shailesh Zinzala',
      wifeName: 'Vishakha Zinzala',
      surname: 'Zinzala',
      husbandPhone: '8140679577',
      wifePhone: '7046974876',
      email: 'ahirshai@gmail.com',
      anniversaryDate: '2020-07-03',
      note: 'All details complete'
    },
    {
      num: 9,
      husbandName: 'Arpit Anghan',
      wifeName: 'Rushi Anghan',
      surname: 'Anghan',
      husbandPhone: '9173374766',
      wifePhone: '9173374766',
      email: 'anghanarpit@gmail.com',
      anniversaryDate: '2025-12-14',
      note: 'Both listed with same mobile; Engagement anniversary 14-12-2025'
    }
  ];

  const results = [];

  for (const couple of couples) {
    console.log(`\nProcessing Couple #${couple.num}: ${couple.husbandName} & ${couple.wifeName}...`);

    // 1. Check existing by phone numbers or husband name + surname
    const existing = await oct25Db.collection('submission').findOne({
      $or: [
        { phoneNumber: couple.husbandPhone },
        { 'husband.phone': couple.husbandPhone },
        { 'wife.phone': couple.husbandPhone },
        ...(couple.wifePhone && couple.wifePhone !== couple.husbandPhone ? [
          { phoneNumber: couple.wifePhone },
          { 'husband.phone': couple.wifePhone },
          { 'wife.phone': couple.wifePhone }
        ] : []),
        { husbandName: couple.husbandName, surname: couple.surname }
      ],
      isDeleted: { $ne: true }
    });

    if (existing) {
      console.log(`⚠️ Already registered: ${existing.inquiryId} (${existing.status})`);
      results.push({
        num: couple.num,
        couple: `${couple.husbandName} & ${couple.wifeName}`,
        inquiryId: existing.inquiryId,
        status: existing.status,
        paymentStatus: existing.payment?.status,
        paymentLink: `https://www.ekdujekeliye.in/payment/${existing.inquiryId}`,
        alreadyExisted: true,
        note: couple.note
      });
      continue;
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

    const seq = counterRes.value ? counterRes.value.seq : (counterRes.seq || 805);
    const inquiryId = `EKDL-HB-${String(seq).padStart(4, '0')}`;
    console.log(`Generated inquiryId: ${inquiryId} (seq: ${seq})`);

    // Verify uniqueness
    const checkDup = await oct25Db.collection('submission').findOne({ inquiryId });
    if (checkDup) {
      throw new Error(`Inquiry ID collision: ${inquiryId}`);
    }

    const customerToken = crypto.randomBytes(16).toString('hex');
    const now = new Date();

    const doc = {
      _id: new ObjectId(),
      inquiryId,
      customerToken,
      husbandName: couple.husbandName,
      wifeName: couple.wifeName,
      surname: couple.surname,
      phoneNumber: couple.husbandPhone,
      husband: {
        name: couple.husbandName,
        phone: couple.husbandPhone,
        normalizedPhone: `+91${couple.husbandPhone}`,
        email: couple.email.toLowerCase(),
        normalizedEmail: couple.email.toLowerCase()
      },
      wife: {
        name: couple.wifeName,
        phone: couple.wifePhone,
        normalizedPhone: `+91${couple.wifePhone}`,
        email: couple.email.toLowerCase(),
        normalizedEmail: couple.email.toLowerCase()
      },
      anniversaryDate: couple.anniversaryDate,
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

    await oct25Db.collection('submission').insertOne(doc);
    console.log(`✅ Inserted into ekdujekeliye_oct25.submission (${inquiryId})`);

    try {
      const clone = { ...doc, _id: new ObjectId() };
      await testOct25Db.collection('submission').insertOne(clone);
      console.log(`✅ Mirrored into ekdujekeliye_test_oct25.submission (${inquiryId})`);
    } catch (err) {
      console.warn(`Could not mirror into test db: ${err.message}`);
    }

    results.push({
      num: couple.num,
      couple: `${couple.husbandName} & ${couple.wifeName}`,
      inquiryId,
      status: 'pending',
      paymentStatus: 'pending',
      tier: 'Heartbeat (₹999)',
      gate: assignedGate,
      paymentLink: `https://www.ekdujekeliye.in/payment/${inquiryId}`,
      alreadyExisted: false,
      note: couple.note
    });
  }

  console.log('\n--- Batch Registration Summary ---');
  console.log(JSON.stringify(results, null, 2));

  await client.close();
}

run().catch((err) => {
  console.error('Batch registration failed:', err);
  process.exit(1);
});
