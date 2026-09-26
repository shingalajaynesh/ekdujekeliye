import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

// 1. Load environment variables
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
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

const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

console.log('Connected to MongoDB. Reconciling EKDL-BL-004...');

const inquiryId = 'EKDL-BL-004';
const utr = '626433716840';
const amount = 3499;
const paidAt = new Date('2026-09-21T09:13:00.000Z'); // 2:43 PM IST = 09:13 UTC

// 1. Check existing submission in octDb
const existingSub = await octDb.collection('submission').findOne({ inquiryId });
if (!existingSub) {
  console.error('Error: EKDL-BL-004 not found in ekdujekeliye_oct25.submission!');
  process.exit(1);
}

console.log('Found existing submission:', {
  inquiryId: existingSub.inquiryId,
  names: `${existingSub.husbandName} & ${existingSub.wifeName} ${existingSub.surname}`,
  currentStatus: existingSub.status,
  currentPayment: existingSub.payment
});

// 2. Update submission in oct25
const updateSubResult = await octDb.collection('submission').updateOne(
  { inquiryId },
  {
    $set: {
      status: 'approved',
      rejectionReason: '',
      'payment.status': 'captured',
      'payment.amount': amount,
      'payment.currency': 'INR',
      'payment.provider': 'manual_upi',
      'payment.utr': utr,
      'payment.paymentId': utr,
      'payment.paidAt': paidAt,
      'finalization.state': 'COMPLETE',
      'finalization.passIssued': true,
      'finalization.completedAt': new Date(),
      updatedAt: new Date()
    }
  }
);
console.log('Updated submission in ekdujekeliye_oct25:', updateSubResult);

// Also check primary db
const priSub = await priDb.collection('submission').findOne({ inquiryId });
if (priSub) {
  await priDb.collection('submission').updateOne(
    { inquiryId },
    {
      $set: {
        status: 'approved',
        rejectionReason: '',
        'payment.status': 'captured',
        'payment.amount': amount,
        'payment.currency': 'INR',
        'payment.provider': 'manual_upi',
        'payment.utr': utr,
        'payment.paymentId': utr,
        'payment.paidAt': paidAt,
        'finalization.state': 'COMPLETE',
        'finalization.passIssued': true,
        'finalization.completedAt': new Date(),
        updatedAt: new Date()
      }
    }
  );
  console.log('Updated submission in primary db ekdujekeliye');
}

// 3. Upsert payment record in payments collection in octDb
const paymentDoc = {
  paymentId: utr,
  orderId: utr,
  inquiryId: inquiryId,
  eventId: existingSub.programId || 'prog-25oct-mega-seminar-2026',
  amount: amount,
  currency: 'INR',
  status: 'captured',
  method: 'upi',
  provider: 'manual_upi',
  rawResponse: {
    source: 'BOB_22670200000015_STATEMENT',
    account: '22670200000015',
    utr: utr,
    date: '21-09-2026',
    time: '2:43 PM',
    particulars: 'UPI/CR/626433716840/Patel Me/SBIN/megh94001@/UPI',
    payerName: 'Patel Megh (megh94001@) for Naitik Sonawala & Margi Patel',
    verifiedViaScreenshot: true,
    verifiedBy: 'Ram Patel / Manish Vaghasiya WhatsApp Confirmation',
    matchedAt: new Date().toISOString()
  },
  capturedAt: paidAt,
  createdAt: paidAt,
  updatedAt: new Date()
};

const payResult = await octDb.collection('payments').updateOne(
  { $or: [{ inquiryId }, { paymentId: utr }] },
  { $set: paymentDoc },
  { upsert: true }
);
console.log('Upserted payment in payments collection:', payResult);

// Also upsert in primary db
await priDb.collection('payments').updateOne(
  { $or: [{ inquiryId }, { paymentId: utr }] },
  { $set: paymentDoc },
  { upsert: true }
);

// 4. Update zone/event capacity in programs
const prog = await octDb.collection('programs').findOne({
  $or: [
    { id: existingSub.programId },
    { _id: existingSub.programId }
  ]
});
if (prog && prog.zones) {
  const zIdx = prog.zones.findIndex(z => z.id === existingSub.zoneId || z.name?.toLowerCase() === 'beloved');
  if (zIdx !== -1) {
    await octDb.collection('programs').updateOne(
      { _id: prog._id },
      {
        $inc: { [`zones.${zIdx}.bookedCouples`]: 1, bookedCouples: 1 },
        $addToSet: { [`zones.${zIdx}.bookedInquiryIds`]: inquiryId }
      }
    );
    console.log('Updated zone capacity for Beloved tier in programs');
  }
}

// 5. Verify the updated record
const verified = await octDb.collection('submission').findOne({ inquiryId });
console.log('\n--- RECONCILIATION VERIFICATION ---');
console.log('Inquiry ID:', verified.inquiryId);
console.log('Names:', `${verified.husbandName} & ${verified.wifeName} ${verified.surname}`);
console.log('Phone:', verified.phoneNumber);
console.log('Status:', verified.status);
console.log('Payment Status:', verified.payment?.status);
console.log('Payment Amount:', verified.payment?.amount);
console.log('Payment UTR:', verified.payment?.utr);
console.log('Paid At:', verified.payment?.paidAt);
console.log('Rejection Reason:', verified.rejectionReason);

await conn.close();
console.log('\nDatabase reconciliation completed successfully.');
