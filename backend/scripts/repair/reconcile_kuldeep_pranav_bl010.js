/**
 * PURPOSE: Reconcile:
 *   1. EKDL-WH-0016 (Kuldeep Vaghamshi - 9328277497) -> Approve & captured ₹1,499, UTR: 129983562797
 *   2. EKDL-FL-010 (Pranav Varia - 7405765077) -> Approve & captured ₹4,999, UTR: 662918740249
 *   3. EKDL-BL-010 (Jignesh Maru - 9104981275, requested as EKDL-DL-010) -> Approve & captured ₹3,499, UTR: 626417679435
 *   4. EKDL-WH-0002 (Dipak Amipara - 9228232897) -> Update anniversary to 2009-05-10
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
  console.log('RECONCILE KULDEEP, PRANAV, AND EKDL-BL-010');
  console.log(`MODE: ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY-RUN (Safe Read-Only)'}`);
  console.log('====================================================');

  await mongoose.connect(baseUri, { family: 4 });
  const priDb = mongoose.connection.useDb('ekdujekeliye');
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  const inqKuldeep = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-WH-0016' });
  const inqPranav = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-FL-010' });
  const inqBL010 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-BL-010' });
  const inqDipak = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-WH-0002' });

  if (!inqKuldeep || !inqPranav || !inqBL010 || !inqDipak) {
    console.error('Records not found:', {
      hasKuldeep: Boolean(inqKuldeep),
      hasPranav: Boolean(inqPranav),
      hasBL010: Boolean(inqBL010),
      hasDipak: Boolean(inqDipak)
    });
    await mongoose.disconnect();
    process.exit(1);
  }

  const eventId = 'prog-25oct-mega-seminar-2026';
  const event = await octDb.collection('program').findOne({
    $or: [{ id: eventId }, { slug: eventId }]
  });

  console.log('\n--- 1. Target: Kuldeep Vaghamshi (EKDL-WH-0016) ---');
  console.log(`Current: ${inqKuldeep.status}, Zone: ${inqKuldeep.zoneName} (₹${inqKuldeep.zonePrice})`);
  console.log(`Action: Approve, payment captured ₹1,499, UTR: 129983562797, issue pass.`);

  console.log('\n--- 2. Target: Pranav Varia (EKDL-FL-010) ---');
  console.log(`Current: ${inqPranav.status}, Zone: ${inqPranav.zoneName} (₹${inqPranav.zonePrice})`);
  console.log(`Action: Approve, payment captured ₹4,999, UTR: 662918740249, issue pass.`);

  console.log('\n--- 3. Target: Jignesh Maru (EKDL-BL-010, requested as EKDL-DL-010) ---');
  console.log(`Current: ${inqBL010.status}, Zone: ${inqBL010.zoneName} (₹${inqBL010.zonePrice})`);
  console.log(`Action: Approve, payment captured ₹3,499, UTR: 626417679435, issue pass.`);

  console.log('\n--- 4. Target: Dipak Amipara (EKDL-WH-0002) ---');
  console.log(`Current Anniversary: ${inqDipak.anniversaryDate}`);
  console.log(`Action: Update anniversary to 2009-05-10.`);

  if (!isExecute) {
    console.log('\n[DRY-RUN ONLY] Re-run with --execute to apply changes.');
    await mongoose.disconnect();
    process.exit(0);
  }

  console.log('\n>>> APPLYING LIVE MUTATIONS...');

  // 1. Mutate Kuldeep (EKDL-WH-0016)
  const paidAtKuldeep = inqKuldeep.payment?.paidAt || new Date();
  await octDb.collection('submission').updateOne(
    { _id: inqKuldeep._id },
    {
      $set: {
        status: 'approved',
        'payment.status': 'captured',
        'payment.provider': 'phonepe',
        'payment.amount': 1499,
        'payment.currency': 'INR',
        'payment.paidAt': paidAtKuldeep,
        'payment.utr': '129983562797',
        'finalization.state': 'COMPLETE',
        'finalization.completedAt': new Date(),
        'finalization.capacityIncremented': true,
        'finalization.ledgerRecorded': true,
        'finalization.passIssued': true,
        updatedAt: new Date()
      }
    }
  );
  if (event && inqKuldeep.zoneId) {
    await octDb.collection('program').updateOne(
      { _id: event._id, 'zones.id': inqKuldeep.zoneId, 'zones.bookedInquiryIds': { $ne: inqKuldeep.inquiryId } },
      { $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 }, $addToSet: { 'zones.$.bookedInquiryIds': inqKuldeep.inquiryId } }
    );
  }
  await octDb.collection('payments').updateOne(
    { paymentId: '129983562797' },
    {
      $set: {
        paymentId: '129983562797',
        orderId: inqKuldeep.inquiryId,
        inquiryId: inqKuldeep.inquiryId,
        eventId,
        amount: 1499,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        rawResponse: { utr: '129983562797', mode: 'admin_reconciled', contact: inqKuldeep.phoneNumber, reconciledAt: new Date() },
        capturedAt: paidAtKuldeep,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
  const updatedKuldeepDoc = await octDb.collection('submission').findOne({ _id: inqKuldeep._id });
  const passKuldeep = await qrPassService.ensurePass(updatedKuldeepDoc, event);
  console.log(`✓ Reconciled Kuldeep (EKDL-WH-0016), pass: ${passKuldeep.passId}`);

  // 2. Mutate Pranav (EKDL-FL-010)
  const paidAtPranav = inqPranav.payment?.paidAt || new Date();
  await octDb.collection('submission').updateOne(
    { _id: inqPranav._id },
    {
      $set: {
        status: 'approved',
        'payment.status': 'captured',
        'payment.provider': 'phonepe',
        'payment.amount': 4999,
        'payment.currency': 'INR',
        'payment.paidAt': paidAtPranav,
        'payment.utr': '662918740249',
        'finalization.state': 'COMPLETE',
        'finalization.completedAt': new Date(),
        'finalization.capacityIncremented': true,
        'finalization.ledgerRecorded': true,
        'finalization.passIssued': true,
        updatedAt: new Date()
      }
    }
  );
  if (event && inqPranav.zoneId) {
    await octDb.collection('program').updateOne(
      { _id: event._id, 'zones.id': inqPranav.zoneId, 'zones.bookedInquiryIds': { $ne: inqPranav.inquiryId } },
      { $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 }, $addToSet: { 'zones.$.bookedInquiryIds': inqPranav.inquiryId } }
    );
  }
  await octDb.collection('payments').updateOne(
    { paymentId: '662918740249' },
    {
      $set: {
        paymentId: '662918740249',
        orderId: inqPranav.inquiryId,
        inquiryId: inqPranav.inquiryId,
        eventId,
        amount: 4999,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        rawResponse: { utr: '662918740249', mode: 'admin_reconciled', contact: inqPranav.phoneNumber, reconciledAt: new Date() },
        capturedAt: paidAtPranav,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
  const updatedPranavDoc = await octDb.collection('submission').findOne({ _id: inqPranav._id });
  const passPranav = await qrPassService.ensurePass(updatedPranavDoc, event);
  console.log(`✓ Reconciled Pranav (EKDL-FL-010), pass: ${passPranav.passId}`);

  // 3. Mutate EKDL-BL-010 (Jignesh Maru)
  const paidAtBL010 = inqBL010.payment?.paidAt || new Date();
  await octDb.collection('submission').updateOne(
    { _id: inqBL010._id },
    {
      $set: {
        status: 'approved',
        'payment.status': 'captured',
        'payment.provider': 'phonepe',
        'payment.amount': 3499,
        'payment.currency': 'INR',
        'payment.paidAt': paidAtBL010,
        'payment.utr': '626417679435',
        'finalization.state': 'COMPLETE',
        'finalization.completedAt': new Date(),
        'finalization.capacityIncremented': true,
        'finalization.ledgerRecorded': true,
        'finalization.passIssued': true,
        updatedAt: new Date()
      }
    }
  );
  if (event && inqBL010.zoneId) {
    await octDb.collection('program').updateOne(
      { _id: event._id, 'zones.id': inqBL010.zoneId, 'zones.bookedInquiryIds': { $ne: inqBL010.inquiryId } },
      { $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 }, $addToSet: { 'zones.$.bookedInquiryIds': inqBL010.inquiryId } }
    );
  }
  await octDb.collection('payments').updateOne(
    { paymentId: '626417679435' },
    {
      $set: {
        paymentId: '626417679435',
        orderId: inqBL010.inquiryId,
        inquiryId: inqBL010.inquiryId,
        eventId,
        amount: 3499,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        rawResponse: { utr: '626417679435', mode: 'admin_reconciled', contact: inqBL010.phoneNumber, reconciledAt: new Date() },
        capturedAt: paidAtBL010,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
  const updatedBL010Doc = await octDb.collection('submission').findOne({ _id: inqBL010._id });
  const passBL010 = await qrPassService.ensurePass(updatedBL010Doc, event);
  console.log(`✓ Reconciled EKDL-BL-010 (Jignesh Maru), pass: ${passBL010.passId}`);

  // 4. Update Dipak Amipara (EKDL-WH-0002)
  await octDb.collection('submission').updateOne(
    { _id: inqDipak._id },
    {
      $set: {
        anniversaryDate: '2009-05-10',
        'husband.email': 'amiparadipak715@gmail.com',
        'wife.email': 'amiparadipak715@gmail.com',
        updatedAt: new Date()
      }
    }
  );
  console.log('✓ Updated Dipak Amipara (EKDL-WH-0002) anniversary to 2009-05-10 and email');

  console.log('\n====================================================');
  console.log('RECONCILIATION COMPLETE!');
  console.log(`Pass Kuldeep: https://www.ekdujekeliye.in/pass/EKDL-WH-0016`);
  console.log(`Pass Pranav: https://www.ekdujekeliye.in/pass/EKDL-FL-010`);
  console.log(`Pass EKDL-BL-010: https://www.ekdujekeliye.in/pass/EKDL-BL-010`);
  console.log('====================================================');

  await mongoose.disconnect();
  process.exit(0);
}

run().catch(err => {
  console.error('[FATAL ERROR]', err);
  process.exit(1);
});
