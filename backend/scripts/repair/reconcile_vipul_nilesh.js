/**
 * PURPOSE: Reconcile Vipul Vekariya (EKDL-BL-012) and Nilesh Padmani (EKDL-FL-001)
 * COLLECTIONS: submission, program, payments, passes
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

const { qrPassService } = await import('../../src/modules/passes/qrPass.service.js');

async function run() {
  console.log('====================================================');
  console.log('RECONCILE VIPUL VEKARIYA & NILESH PADMANI');
  console.log(`MODE: ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY-RUN (Safe Read-Only)'}`);
  console.log('====================================================');

  await mongoose.connect(baseUri, { family: 4 });
  const priDb = mongoose.connection.useDb('ekdujekeliye');
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  const inqVipul = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-BL-012' });
  const inqNilesh = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-FL-001' });

  if (!inqVipul || !inqNilesh) {
    console.error('Records not found:', { hasVipul: Boolean(inqVipul), hasNilesh: Boolean(inqNilesh) });
    await mongoose.disconnect();
    process.exit(1);
  }

  const eventId = 'prog-25oct-mega-seminar-2026';
  const event = await octDb.collection('program').findOne({
    $or: [{ id: eventId }, { slug: eventId }]
  });

  console.log('\n--- 1. Target: Vipul Vekariya (EKDL-BL-012) ---');
  console.log(`Current Phone: ${inqVipul.phoneNumber} -> Update to: 7802020306`);
  console.log(`Anniversary: 10/2/1999`);
  console.log(`Status: ${inqVipul.status} -> Update to: approved`);
  console.log(`Payment: ${inqVipul.payment?.status} -> Update to: captured, amount: ₹3499, UTR: 129997408646`);

  console.log('\n--- 2. Target: Nilesh Padmani (EKDL-FL-001) ---');
  console.log(`Status: ${inqNilesh.status} (already approved)`);
  console.log(`Payment UTR: ${inqNilesh.payment?.utr || 'none'} -> Update to: 662899586883`);

  if (!isExecute) {
    console.log('\n[DRY-RUN ONLY] Re-run with --execute to apply changes.');
    await mongoose.disconnect();
    process.exit(0);
  }

  console.log('\n>>> APPLYING LIVE MUTATIONS...');

  // 1. Mutate Vipul Vekariya (EKDL-BL-012)
  const paidAtVipul = inqVipul.payment?.paidAt || new Date();
  await octDb.collection('submission').updateOne(
    { _id: inqVipul._id },
    {
      $set: {
        phoneNumber: '7802020306',
        'husband.phone': '7802020306',
        'husband.normalizedPhone': '7802020306',
        anniversaryDate: '10/02/1999',
        status: 'approved',
        'payment.status': 'captured',
        'payment.provider': 'phonepe',
        'payment.amount': 3499,
        'payment.currency': 'INR',
        'payment.paidAt': paidAtVipul,
        'payment.utr': '129997408646',
        'finalization.state': 'COMPLETE',
        'finalization.completedAt': new Date(),
        'finalization.capacityIncremented': true,
        'finalization.ledgerRecorded': true,
        'finalization.passIssued': true,
        updatedAt: new Date()
      }
    }
  );
  console.log('✓ Updated EKDL-BL-012 submission (Vipul Vekariya) to approved & captured');

  // Reactivate pass in primary DB for EKDL-BL-012
  const updatedVipulDoc = await octDb.collection('submission').findOne({ _id: inqVipul._id });
  const passVipul = await qrPassService.ensurePass(updatedVipulDoc, event);
  await priDb.collection('passes').updateOne(
    { inquiryId: 'EKDL-BL-012' },
    {
      $set: {
        status: 'ACTIVE',
        revocationReason: null,
        updatedAt: new Date()
      }
    }
  );
  console.log(`✓ Ensured ACTIVE pass for EKDL-BL-012 (Pass ID: ${passVipul.passId})`);

  // Payment ledger for EKDL-BL-012 (clean up null paymentId and upsert UTR)
  await octDb.collection('payments').deleteMany({ inquiryId: 'EKDL-BL-012', paymentId: null });
  await octDb.collection('payments').updateOne(
    { paymentId: '129997408646' },
    {
      $set: {
        paymentId: '129997408646',
        orderId: inqVipul.inquiryId,
        inquiryId: inqVipul.inquiryId,
        eventId,
        amount: 3499,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        rawResponse: {
          utr: '129997408646',
          mode: 'admin_reconciled',
          contact: '7802020306',
          email: 'nayakragini9825@gmail.com',
          reconciledAt: new Date()
        },
        capturedAt: paidAtVipul,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
  console.log('✓ Upserted payments ledger for EKDL-BL-012 (UTR: 129997408646)');

  // Increment Beloved zone capacity for EKDL-BL-012
  if (event && inqVipul.zoneId) {
    await octDb.collection('program').updateOne(
      {
        _id: event._id,
        'zones.id': inqVipul.zoneId,
        'zones.bookedInquiryIds': { $ne: inqVipul.inquiryId }
      },
      {
        $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 },
        $addToSet: { 'zones.$.bookedInquiryIds': inqVipul.inquiryId }
      }
    );
    console.log(`✓ Incremented capacity for zone: ${inqVipul.zoneId}`);
  }

  // 2. Mutate Nilesh Padmani (EKDL-FL-001)
  await octDb.collection('submission').updateOne(
    { _id: inqNilesh._id },
    {
      $set: {
        'payment.utr': '662899586883',
        updatedAt: new Date()
      }
    }
  );
  await octDb.collection('payments').updateOne(
    { paymentId: '662899586883' },
    {
      $set: {
        'rawResponse.utr': '662899586883',
        updatedAt: new Date()
      }
    }
  );
  console.log('✓ Updated EKDL-FL-001 submission (Nilesh Padmani) with UTR 662899586883');

  console.log('\n====================================================');
  console.log('RECONCILIATION COMPLETE!');
  console.log(`Pass Vipul Vekariya (EKDL-BL-012): https://www.ekdujekeliye.in/pass/EKDL-BL-012`);
  console.log(`Pass Nilesh Padmani (EKDL-FL-001): https://www.ekdujekeliye.in/pass/EKDL-FL-001`);
  console.log('====================================================');

  await mongoose.disconnect();
  process.exit(0);
}

run().catch(err => {
  console.error('[FATAL ERROR]', err);
  process.exit(1);
});
