/**
 * PURPOSE: Reconcile Dipak & Twinkal Amipara (EKDL-WH-0002) with Paytm UTR 315187334228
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
  console.log('RECONCILE DIPAK AMIPARA (EKDL-WH-0002)');
  console.log(`MODE: ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY-RUN (Safe Read-Only)'}`);
  console.log('====================================================');

  await mongoose.connect(baseUri, { family: 4 });
  const priDb = mongoose.connection.useDb('ekdujekeliye');
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  const inq = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-WH-0002' });
  if (!inq) {
    console.error('Registration EKDL-WH-0002 not found');
    await mongoose.disconnect();
    process.exit(1);
  }

  const eventId = 'prog-25oct-mega-seminar-2026';
  const event = await octDb.collection('program').findOne({
    $or: [{ id: eventId }, { slug: eventId }]
  });

  const utr = '315187334228';
  const amount = 1499;

  console.log(`Couple: ${inq.husbandName} & ${inq.wifeName} (${inq.phoneNumber})`);
  console.log(`Current Status: ${inq.status}, Payment Status: ${inq.payment?.status}`);
  console.log(`Proposed Update: status: approved, payment captured ₹${amount}, UTR: ${utr}`);

  if (!isExecute) {
    console.log('\n[DRY-RUN ONLY] Re-run with --execute to apply changes.');
    await mongoose.disconnect();
    process.exit(0);
  }

  console.log('\n>>> APPLYING LIVE MUTATIONS...');

  const paidAt = inq.payment?.paidAt || new Date();
  await octDb.collection('submission').updateOne(
    { _id: inq._id },
    {
      $set: {
        status: 'approved',
        'payment.status': 'captured',
        'payment.provider': 'phonepe',
        'payment.amount': amount,
        'payment.currency': 'INR',
        'payment.paidAt': paidAt,
        'payment.utr': utr,
        'finalization.state': 'COMPLETE',
        'finalization.completedAt': new Date(),
        'finalization.capacityIncremented': true,
        'finalization.ledgerRecorded': true,
        'finalization.passIssued': true,
        updatedAt: new Date()
      }
    }
  );
  console.log('✓ Updated EKDL-WH-0002 submission to approved & captured');

  if (event && inq.zoneId) {
    await octDb.collection('program').updateOne(
      {
        _id: event._id,
        'zones.id': inq.zoneId,
        'zones.bookedInquiryIds': { $ne: inq.inquiryId }
      },
      {
        $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 },
        $addToSet: { 'zones.$.bookedInquiryIds': inq.inquiryId }
      }
    );
    console.log(`✓ Incremented capacity for zone: ${inq.zoneId}`);
  }

  await octDb.collection('payments').updateOne(
    { paymentId: utr },
    {
      $set: {
        paymentId: utr,
        orderId: inq.inquiryId,
        inquiryId: inq.inquiryId,
        eventId,
        amount,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        rawResponse: {
          utr,
          mode: 'admin_reconciled',
          contact: inq.phoneNumber,
          source: 'paytm',
          reconciledAt: new Date()
        },
        capturedAt: paidAt,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
  console.log(`✓ Upserted payments ledger for UTR: ${utr}`);

  const updatedDoc = await octDb.collection('submission').findOne({ _id: inq._id });
  const pass = await qrPassService.ensurePass(updatedDoc, event);
  console.log(`✓ Issued digital pass: ${pass.passId} (status: ${pass.status})`);

  console.log('\n====================================================');
  console.log('RECONCILIATION COMPLETE!');
  console.log(`Pass Link: https://www.ekdujekeliye.in/pass/EKDL-WH-0002`);
  console.log('====================================================');

  await mongoose.disconnect();
  process.exit(0);
}

run().catch(err => {
  console.error('[FATAL ERROR]', err);
  process.exit(1);
});
