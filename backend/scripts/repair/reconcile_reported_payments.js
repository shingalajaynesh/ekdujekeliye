/**
 * PURPOSE: Reconcile reported customer payments and registrations:
 *   1. EKDL-BL-008 (Rajeshbhai rakholiya, 9909095744) - UPI UTR 663017522944 (₹3,499) -> Approve & issue pass
 *   2. EKDL-FL-013 (Akshar Moradiya, 8490840585) - Razorpay pay_TeeD2k5BZjX05Q (₹4,999) -> Link provider=razorpay, method=card
 *   3. EKDL-FL-005 (Narendra Agrawal, 8888100418) - Razorpay pay_TdwXNTvW1MqVIo (₹4,999) -> Link provider=razorpay, paymentId=pay_TdwXNTvW1MqVIo, add payment ledger
 * COLLECTIONS: submission, program, payments, passes (ekdujekeliye_oct25 and ekdujekeliye)
 * ENVIRONMENT: Guarded with dry-run default, requires --execute for mutation
 * ROLLBACK: Saves pre-mutation snapshot to disk before any update
 */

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

const isExecute = process.argv.includes('--execute');
const baseUri = process.env.PROD_MONGO_URI;

if (!baseUri) {
  console.error('[FATAL] PROD_MONGO_URI is not set.');
  process.exit(1);
}

const { qrPassService } = await import('../../src/modules/passes/qrPass.service.js');

async function reconcile() {
  console.log('====================================================');
  console.log('RECONCILE REPORTED PRODUCTION PAYMENTS');
  console.log(`MODE: ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY-RUN (Safe Read-Only)'}`);
  console.log('====================================================');

  console.log('Connecting default mongoose connection to:', baseUri.replace(/:([^:@]+)@/, ':***@'));
  await mongoose.connect(baseUri, { family: 4 });
  const priDb = mongoose.connection.useDb('ekdujekeliye');
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  // Load target records
  const inq008 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-BL-008' });
  const inq013 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-FL-013' });
  const inq005 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-FL-005' });

  if (!inq008 || !inq013 || !inq005) {
    console.error('[FATAL] One or more registrations not found:', {
      has008: Boolean(inq008),
      has013: Boolean(inq013),
      has005: Boolean(inq005)
    });
    await conn.close();
    process.exit(1);
  }

  // Load event
  const eventId = 'prog-25oct-mega-seminar-2026';
  const event = await octDb.collection('program').findOne({
    $or: [{ id: eventId }, { slug: eventId }]
  });

  console.log(`Associated Event: "${event?.name}" (ID: ${event?.id})`);

  // Snapshot before
  const backupDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
  const snapshotFile = path.resolve(backupDir, `pre_reconcile_${Date.now()}.json`);
  fs.writeFileSync(snapshotFile, JSON.stringify({ inq008, inq013, inq005 }, null, 2));
  console.log(`Pre-mutation snapshot saved to: ${snapshotFile}`);

  console.log('\n--- 1. Target: EKDL-BL-008 (Rajeshbhai rakholiya - 9909095744) ---');
  console.log(`Current Status: ${inq008.status}, Payment Status: ${inq008.payment?.status}`);
  console.log(`Action: Approve, set payment captured (₹3,499, UTR: 663017522944), increment Beloved zone, issue pass.`);

  console.log('\n--- 2. Target: EKDL-FL-013 (Akshar Moradiya - 8490840585) ---');
  console.log(`Current Status: ${inq013.status}, Payment Provider: ${inq013.payment?.provider}`);
  console.log(`Action: Set payment.provider = 'razorpay', update payment ledger method = 'card'.`);

  console.log('\n--- 3. Target: EKDL-FL-005 (Narendra Agrawal - 8888100418) ---');
  console.log(`Current Status: ${inq005.status}, Payment Provider: ${inq005.payment?.provider}, PaymentId: ${inq005.payment?.razorpayPaymentId}`);
  console.log(`Action: Set payment.provider = 'razorpay', payment.razorpayPaymentId = 'pay_TdwXNTvW1MqVIo', payment.utr = '662806599281', create payment ledger.`);

  if (!isExecute) {
    console.log('\n====================================================');
    console.log('[DRY-RUN COMPLETE] No database modifications were made.');
    console.log('To execute this reconciliation, rerun with --execute');
    console.log('====================================================');
    await mongoose.disconnect();
    process.exit(0);
  }

  console.log('\n>>> APPLYING LIVE MUTATIONS...');

  // --- REPAIR 1: EKDL-BL-008 ---
  const paidAt008 = new Date('2026-09-20T15:10:00.000Z');
  await octDb.collection('submission').updateOne(
    { _id: inq008._id },
    {
      $set: {
        status: 'approved',
        'payment.status': 'captured',
        'payment.provider': 'phonepe',
        'payment.amount': 3499,
        'payment.currency': 'INR',
        'payment.paidAt': paidAt008,
        'payment.utr': '663017522944',
        'finalization.state': 'COMPLETE',
        'finalization.completedAt': new Date(),
        'finalization.capacityIncremented': true,
        'finalization.ledgerRecorded': true,
        'finalization.passIssued': true,
        updatedAt: new Date()
      }
    }
  );
  console.log('✓ Updated EKDL-BL-008 submission to approved & captured');

  // Increment Beloved zone capacity
  if (event && inq008.zoneId) {
    await octDb.collection('program').updateOne(
      {
        _id: event._id,
        'zones.id': inq008.zoneId,
        'zones.bookedInquiryIds': { $ne: inq008.inquiryId }
      },
      {
        $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 },
        $addToSet: { 'zones.$.bookedInquiryIds': inq008.inquiryId }
      }
    );
    console.log(`✓ Incremented capacity for zone: ${inq008.zoneId}`);
  }

  // Payment ledger for EKDL-BL-008
  await octDb.collection('payments').updateOne(
    { paymentId: '663017522944' },
    {
      $set: {
        paymentId: '663017522944',
        orderId: inq008.inquiryId,
        inquiryId: inq008.inquiryId,
        eventId,
        amount: 3499,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        rawResponse: {
          utr: '663017522944',
          mode: 'admin_reconciled',
          contact: inq008.phoneNumber,
          reconciledAt: new Date()
        },
        capturedAt: paidAt008,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
  console.log('✓ Upserted payments ledger for EKDL-BL-008 (UTR: 663017522944)');

  // Issue Pass for EKDL-BL-008
  const updated008Doc = await octDb.collection('submission').findOne({ _id: inq008._id });
  const pass008 = await qrPassService.ensurePass(updated008Doc, event);
  console.log(`✓ Issued digital pass for EKDL-BL-008 (Pass ID: ${pass008.passId})`);

  // --- REPAIR 2: EKDL-FL-013 ---
  await octDb.collection('submission').updateOne(
    { _id: inq013._id },
    {
      $set: {
        'payment.provider': 'razorpay',
        'payment.utr': '626415460733',
        updatedAt: new Date()
      }
    }
  );
  await octDb.collection('payments').updateOne(
    { paymentId: 'pay_TeeD2k5BZjX05Q' },
    {
      $set: {
        provider: 'razorpay',
        method: 'card',
        'rawResponse.utr': '626415460733',
        'rawResponse.method': 'card',
        updatedAt: new Date()
      }
    }
  );
  console.log('✓ Updated EKDL-FL-013 submission and payment ledger to provider=razorpay, method=card');

  // --- REPAIR 3: EKDL-FL-005 ---
  const paidAt005 = new Date('2026-09-19T15:22:00.000Z');
  await octDb.collection('submission').updateOne(
    { _id: inq005._id },
    {
      $set: {
        'payment.provider': 'razorpay',
        'payment.razorpayPaymentId': 'pay_TdwXNTvW1MqVIo',
        'payment.utr': '662806599281',
        updatedAt: new Date()
      }
    }
  );
  await octDb.collection('payments').updateOne(
    { paymentId: 'pay_TdwXNTvW1MqVIo' },
    {
      $set: {
        paymentId: 'pay_TdwXNTvW1MqVIo',
        orderId: inq005.payment?.razorpayOrderId || 'order_TdwNXejDgncHCj',
        inquiryId: inq005.inquiryId,
        eventId,
        amount: 4999,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'razorpay',
        rawResponse: {
          id: 'pay_TdwXNTvW1MqVIo',
          order_id: inq005.payment?.razorpayOrderId || 'order_TdwNXejDgncHCj',
          email: 'samruddhiagrawal1997@gmail.com',
          contact: '+918888100418',
          utr: '662806599281',
          method: 'upi',
          reconciledAt: new Date()
        },
        capturedAt: paidAt005,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
  console.log('✓ Updated EKDL-FL-005 submission and upserted payment ledger for pay_TdwXNTvW1MqVIo');

  console.log('\n====================================================');
  console.log('ALL 3 REGISTRATIONS SUCCESSFULLY RECONCILED!');
  console.log(`Pass EKDL-BL-008: https://www.ekdujekeliye.in/pass/EKDL-BL-008`);
  console.log(`Pass EKDL-FL-013: https://www.ekdujekeliye.in/pass/EKDL-FL-013`);
  console.log(`Pass EKDL-FL-005: https://www.ekdujekeliye.in/pass/EKDL-FL-005`);
  console.log('====================================================');

  await mongoose.disconnect();
  process.exit(0);
}

reconcile().catch(err => {
  console.error('[FATAL ERROR]', err);
  process.exit(1);
});
