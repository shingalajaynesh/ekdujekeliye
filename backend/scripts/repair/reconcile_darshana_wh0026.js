import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Parse env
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

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!baseUri) {
  console.error('[FATAL] Neither PROD_MONGO_URI nor MONGO_URI is set.');
  process.exit(1);
}

const { qrPassService } = await import('../../src/modules/passes/qrPass.service.js');

async function reconcileDarshana() {
  console.log('================================================================');
  console.log('  RECONCILE UTR 626621228756 TO EKDL-WH-0026 (ALPESHKUMAR & DARSHANA)');
  console.log('================================================================\n');

  await mongoose.connect(baseUri, { family: 4 });
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
  const priDb = mongoose.connection.useDb('ekdujekeliye');

  const TARGET_INQUIRY_ID = 'EKDL-WH-0026';
  const TARGET_UTR = '626621228756';
  const PAYMENT_TIME = new Date('2026-09-22T22:54:20.865Z');
  const AMOUNT = 1499;

  // Load Event
  const octEvent = await octDb.collection('program').findOne({
    $or: [
      { id: 'prog-25oct-mega-seminar-2026' },
      { slug: 'couple-seminar-25-october-2026' }
    ]
  }) || await priDb.collection('program').findOne({
    $or: [
      { id: 'prog-25oct-mega-seminar-2026' },
      { slug: 'couple-seminar-25-october-2026' }
    ]
  });

  // 1. Find Registration
  const submission = await octDb.collection('submission').findOne({ inquiryId: TARGET_INQUIRY_ID });
  if (!submission) {
    console.error(`❌ Could not find ${TARGET_INQUIRY_ID}!`);
    await mongoose.disconnect();
    return;
  }

  console.log(`Found ${TARGET_INQUIRY_ID}: ${submission.husbandName} & ${submission.wifeName}`);
  console.log(`Current Status: ${submission.status}`);

  // 2. Approve Registration
  await octDb.collection('submission').updateOne(
    { inquiryId: TARGET_INQUIRY_ID },
    {
      $set: {
        status: 'approved',
        'payment.status': 'captured',
        'payment.provider': 'phonepe',
        'payment.utr': TARGET_UTR,
        'payment.paymentId': TARGET_UTR,
        'payment.amount': AMOUNT,
        'payment.currency': 'INR',
        'payment.paidAt': PAYMENT_TIME,
        'payment.reconciledAt': new Date(),
        'payment.reconcileNote': 'Reconciled: Confirmed PhonePe Google Pay payment from Darshanaben Alpeshkumar Koshiya',
        updatedAt: new Date()
      }
    }
  );
  console.log(`✅ ${TARGET_INQUIRY_ID} status set to 'approved', payment marked 'captured' with UTR ${TARGET_UTR}.`);

  // 3. Record Payment in payments collection
  await octDb.collection('payments').updateOne(
    { paymentId: TARGET_UTR },
    {
      $set: {
        paymentId: TARGET_UTR,
        orderId: TARGET_INQUIRY_ID,
        inquiryId: TARGET_INQUIRY_ID,
        eventId: octEvent?.id || 'prog-25oct-mega-seminar-2026',
        amount: AMOUNT,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        rawResponse: {
          utr: TARGET_UTR,
          unitId: 'T2609222304107474466981',
          payer: 'Darshanaben Alpeshkumar Koshiya',
          paymentApp: 'Google Pay',
          transactionNote: 'UPI',
          transactionDate: PAYMENT_TIME.getTime(),
          mode: 'reconciled'
        },
        capturedAt: PAYMENT_TIME,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
  console.log(`✅ Payment record created/updated in payments collection for UTR ${TARGET_UTR}.`);

  // 4. Update Event Zone Capacity
  if (octEvent && submission.zoneId) {
    await octDb.collection('program').updateOne(
      {
        _id: octEvent._id,
        'zones.id': submission.zoneId,
        'zones.bookedInquiryIds': { $ne: TARGET_INQUIRY_ID }
      },
      {
        $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 },
        $addToSet: { 'zones.$.bookedInquiryIds': TARGET_INQUIRY_ID }
      }
    );
    console.log(`✅ Event zone (${submission.zoneName || submission.zoneId}) booking counter incremented.`);
  }

  // 5. Issue Official Cryptographic QR Pass
  console.log('\n--- Issuing Official QR Pass ---');
  try {
    const updatedSub = await octDb.collection('submission').findOne({ inquiryId: TARGET_INQUIRY_ID });
    const pass = await qrPassService.ensurePass(updatedSub, octEvent);
    console.log(`✅ Pass issued successfully!`);
    console.log(`   Pass ID:    ${pass.passId}`);
    console.log(`   Inquiry ID: ${pass.inquiryId}`);
    console.log(`   Status:     ${pass.status}`);
    console.log(`   Pass URL:   /pass/${TARGET_INQUIRY_ID}`);
  } catch (passErr) {
    console.error('❌ Pass issuance error:', passErr.message);
  }

  await mongoose.disconnect();
  console.log('\nReconciliation complete.');
}

reconcileDarshana().catch(console.error);
