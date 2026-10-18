/**
 * PURPOSE: Safely approve and reconcile a single registration that paid via UPI/PhonePe
 * COLLECTIONS: submission, program, payments (ekdujekeliye_oct25 or ekdujekeliye)
 * ENVIRONMENT: Guarded with dry-run default, requires --execute for mutation
 * ROLLBACK: Save original snapshot before mutation
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Load env
try {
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
} catch (e) {}

const isExecute = process.argv.includes('--execute');
const targetInquiry = process.argv.find(arg => arg.startsWith('--inquiry='))?.split('=')[1] || process.argv[2];
const customUtr = process.argv.find(arg => arg.startsWith('--utr='))?.split('=')[1] || null;

if (!targetInquiry || targetInquiry.startsWith('--')) {
  console.error('Usage: node reconcile_single_registration.js <INQUIRY_ID> [--utr=<UTR>] [--execute]');
  process.exit(1);
}

const cleanInquiryId = targetInquiry.trim().toUpperCase();
const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!baseUri) {
  console.error('[FATAL] PROD_MONGO_URI or MONGO_URI is not set.');
  process.exit(1);
}

async function run() {
  console.log('====================================================');
  console.log(`RECONCILE REGISTRATION: ${cleanInquiryId}`);
  console.log(`MODE: ${isExecute ? 'LIVE EXECUTION' : 'DRY-RUN (Safe Read-Only)'}`);
  console.log('====================================================');

  const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
  
  const candidateDbNames = ['ekdujekeliye_oct25', 'ekdujekeliye', 'ekdujekeliye_test_oct25', 'ekdujekeliye_test'];
  let targetConn = null;
  let targetDbName = null;
  let submission = null;

  for (const dbName of candidateDbNames) {
    const dbConn = conn.useDb(dbName);
    const doc = await dbConn.collection('submission').findOne({ inquiryId: cleanInquiryId });
    if (doc) {
      submission = doc;
      targetConn = dbConn;
      targetDbName = dbName;
      break;
    }
  }

  if (!submission) {
    console.error(`[ERROR] Registration ${cleanInquiryId} not found in any database.`);
    await conn.close();
    process.exit(1);
  }

  console.log(`Found registration in database: [${targetDbName}]`);
  console.log(`Couple: ${submission.husbandName} & ${submission.wifeName}`);
  console.log(`Zone: ${submission.zoneName || 'N/A'} (Zone ID: ${submission.zoneId || 'N/A'})`);
  console.log(`Zone Price: ₹${submission.zonePrice || submission.payment?.amount}`);
  console.log(`Current Status: ${submission.status}`);
  console.log(`Current Payment Status: ${submission.payment?.status}`);

  const eventId = submission.programId || 'prog-25oct-mega-seminar-2026';
  const event = await targetConn.collection('program').findOne({
    $or: [{ id: eventId }, { slug: eventId }]
  });

  if (!event) {
    console.warn(`[WARNING] Associated event ${eventId} not found in [${targetDbName}]. Checking primary...`);
  } else {
    console.log(`Associated Event: "${event.name}" (ID: ${event.id})`);
  }

  const authoritativeAmount = Number(submission.zonePrice || submission.payment?.amount || 3499);
  const paymentId = customUtr || submission.payment?.utr || `UPI_CONFIRMED_${cleanInquiryId}_${Date.now()}`;
  const paidAt = submission.payment?.paidAt ? new Date(submission.payment.paidAt) : new Date(submission.createdAt || Date.now());

  console.log('\n--- PROPOSED RECONCILIATION ---');
  console.log(`New Status: 'approved'`);
  console.log(`Payment Status: 'captured'`);
  console.log(`Payment Provider: 'phonepe'`);
  console.log(`Payment ID / UTR: ${paymentId}`);
  console.log(`Authoritative Amount: ₹${authoritativeAmount}`);
  console.log(`Zone to increment: ${submission.zoneId || 'none'}`);

  if (!isExecute) {
    console.log('\n[DRY-RUN ONLY] No changes were made to the database.');
    console.log('To apply these changes, rerun with --execute:');
    console.log(`node reconcile_single_registration.js ${cleanInquiryId} ${customUtr ? `--utr=${customUtr} ` : ''}--execute`);
    await conn.close();
    process.exit(0);
  }

  console.log('\n>>> EXECUTING DATABASE UPDATES...');

  // 0. Save Snapshot Before Mutation
  const snapshotDir = path.resolve('backend', 'scripts', 'repair');
  const snapshotPath = path.join(snapshotDir, `snapshot_${cleanInquiryId}_${Date.now()}.json`);
  fs.writeFileSync(snapshotPath, JSON.stringify(submission, null, 2));
  console.log(`✓ Snapshot saved to: ${snapshotPath}`);

  // 1. Update Registration Submission
  const updateDoc = {
    status: 'approved',
    'payment.status': 'captured',
    'payment.provider': 'phonepe',
    'payment.amount': authoritativeAmount,
    'payment.currency': 'INR',
    'payment.paidAt': paidAt,
    'payment.utr': customUtr || submission.payment?.utr || null,
    'payment.paymentId': paymentId,
    'finalization.state': 'COMPLETE',
    'finalization.completedAt': new Date(),
    'finalization.capacityIncremented': true,
    'finalization.ledgerRecorded': true,
    'finalization.passIssued': true,
    updatedAt: new Date()
  };

  const regUpdateRes = await targetConn.collection('submission').updateOne(
    { _id: submission._id },
    { $set: updateDoc }
  );
  console.log(`✓ Registration updated: matched ${regUpdateRes.matchedCount}, modified ${regUpdateRes.modifiedCount}`);

  // 2. Increment Event Zone Capacity & Bookings Count
  if (event) {
    if (submission.zoneId && event.hasZones) {
      const zoneRes = await targetConn.collection('program').updateOne(
        {
          _id: event._id,
          'zones.id': submission.zoneId,
          'zones.bookedInquiryIds': { $ne: cleanInquiryId }
        },
        {
          $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 },
          $addToSet: { 'zones.$.bookedInquiryIds': cleanInquiryId }
        }
      );
      console.log(`✓ Zone capacity incremented for zone [${submission.zoneId}]: modified ${zoneRes.modifiedCount}`);
    } else {
      const evtRes = await targetConn.collection('program').updateOne(
        {
          _id: event._id,
          bookedInquiryIds: { $ne: cleanInquiryId }
        },
        {
          $inc: { bookingsCount: 1 },
          $addToSet: { bookedInquiryIds: cleanInquiryId }
        }
      );
      console.log(`✓ Event bookingsCount incremented: modified ${evtRes.modifiedCount}`);
    }
  }

  // 3. Central Payment Ledger Record
  const pmtLedger = {
    paymentId,
    orderId: submission.payment?.razorpayOrderId || cleanInquiryId,
    inquiryId: cleanInquiryId,
    eventId,
    amount: authoritativeAmount,
    currency: 'INR',
    status: 'captured',
    method: 'upi',
    provider: 'phonepe',
    rawResponse: {
      inquiryId: cleanInquiryId,
      utr: customUtr || null,
      mode: 'admin_reconciled',
      reconciledAt: new Date()
    },
    capturedAt: paidAt,
    updatedAt: new Date()
  };

  const pmtRes = await targetConn.collection('payments').updateOne(
    { paymentId },
    { $set: pmtLedger },
    { upsert: true }
  );
  console.log(`✓ Payment ledger record upserted (paymentId: ${paymentId})`);

  // 3b. Insert audit log
  await targetConn.collection('audit_logs').insertOne({
    action: 'APPROVE_SUBMISSION',
    role: 'SUPER_ADMIN',
    userId: 'user_authorized_approval',
    eventId,
    entityType: 'registration',
    entityId: cleanInquiryId,
    metadata: {
      inquiryId: cleanInquiryId,
      utr: paymentId,
      amount: authoritativeAmount,
      method: 'upi',
      provider: 'phonepe',
      reconciledAt: new Date()
    },
    createdAt: new Date()
  });
  console.log(`✓ Audit log recorded in audit_logs`);

  // 4. Verify Final State
  const verifiedReg = await targetConn.collection('submission').findOne({ _id: submission._id });
  console.log('\n================== VERIFIED RESULT ==================');
  console.log(`Inquiry ID: ${verifiedReg.inquiryId}`);
  console.log(`Status: ${verifiedReg.status}`);
  console.log(`Payment Status: ${verifiedReg.payment?.status} (₹${verifiedReg.payment?.amount})`);
  console.log(`Pass URL: https://www.ekdujekeliye.in/pass/${encodeURIComponent(cleanInquiryId)}`);
  console.log('====================================================');

  await conn.close();
  process.exit(0);
}

run().catch(err => {
  console.error('[FATAL ERROR]', err);
  process.exit(1);
});
