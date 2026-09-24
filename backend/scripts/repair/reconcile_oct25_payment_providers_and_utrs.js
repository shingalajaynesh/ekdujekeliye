/**
 * Reconcile Oct 25 (and Primary) Registration Payment Providers and UTRs
 *
 * Purpose:
 * Sync authoritative payment ledger data (Provider, UTR, and Payment ID) back into
 * the submission registration documents, specifically correcting registrations that
 * defaulted to 'phonepe' at creation but were captured by Razorpay, and populating
 * missing UTRs from PhonePe, Razorpay (RRN), and Admin manual approvals.
 *
 * Collections:
 * - submission (Target: ekdujekeliye_oct25 by default, and ekdujekeliye if --all-dbs is set)
 * - payments (Authoritative ledger)
 *
 * Environment:
 * - Production / Test depending on MONGO_URI / PROD_MONGO_URI
 * - Safe by default: runs in DRY-RUN mode unless --execute is passed.
 *
 * Rollback:
 * - Safe update operations that only enrich or correct payment snapshot fields
 *   without altering inquiryId, contact info, attendance, or status.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Parse environment variables
try {
  const candidatePaths = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'backend', '.env')
  ];
  for (const envPath of candidatePaths) {
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      envContent.split('\n').forEach((line) => {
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
const includeAllDbs = process.argv.includes('--all-dbs');
const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!mongoUri) {
  console.error('[ERROR] No MongoDB URI found in environment.');
  process.exit(1);
}

// Mask connection URI for safe audit logging
const maskedUri = mongoUri.replace(/\/\/[^:]+:[^@]+@/, '//***:***@');

async function reconcileDatabase(conn, dbName) {
  console.log(`\n======================================================`);
  console.log(`Processing Database: ${dbName}`);
  console.log(`======================================================`);

  const db = conn.useDb(dbName);
  const subColl = db.collection('submission');
  const pmtColl = db.collection('payments');

  // Load all captured payment records with projection
  const payments = await pmtColl
    .find({ status: 'captured' })
    .project({ inquiryId: 1, paymentId: 1, provider: 1, method: 1, rawResponse: 1, amount: 1, capturedAt: 1 })
    .toArray();

  console.log(`Found ${payments.length} captured payment ledger entries in ${dbName}.`);

  const pmtByInquiry = new Map();
  payments.forEach((p) => {
    if (p.inquiryId) {
      pmtByInquiry.set(p.inquiryId, p);
    }
  });

  // Find all approved or captured registrations with projection
  const submissions = await subColl
    .find({
      $or: [
        { status: 'approved' },
        { 'payment.status': 'captured' }
      ]
    })
    .project({ inquiryId: 1, status: 1, payment: 1 })
    .toArray();

  console.log(`Found ${submissions.length} approved/captured registrations in ${dbName}.`);

  const updatesToApply = [];

  for (const sub of submissions) {
    const pmt = pmtByInquiry.get(sub.inquiryId);
    let targetProvider = sub.payment?.provider;
    let targetUtr = sub.payment?.utr;
    let targetPaymentId = sub.payment?.paymentId;
    let targetRazorpayId = sub.payment?.razorpayPaymentId;

    if (pmt) {
      if (pmt.provider) {
        targetProvider = pmt.provider;
      }
      targetPaymentId = targetPaymentId || pmt.paymentId;

      // Extract UTR / RRN from payment ledger
      const rrn = pmt.rawResponse?.acquirer_data?.rrn ||
        pmt.rawResponse?.acquirer_data?.upi_transaction_id ||
        pmt.rawResponse?.acquirer_data?.bank_transaction_id;
      const phonePeUtr = pmt.rawResponse?.utr ||
        pmt.rawResponse?.transactionId ||
        (pmt.provider === 'phonepe' && /^\d{10,22}$/.test(String(pmt.paymentId || '')) ? pmt.paymentId : null);
      const manualUtr = pmt.rawResponse?.mode === 'admin_utr_verified' ? pmt.rawResponse?.utr : null;

      targetUtr = targetUtr || rrn || phonePeUtr || manualUtr;

      if (pmt.provider === 'razorpay') {
        targetRazorpayId = targetRazorpayId || pmt.paymentId;
      }
    }

    // Razorpay fallback by payment ID prefix
    if (targetRazorpayId && String(targetRazorpayId).startsWith('pay_')) {
      targetProvider = 'razorpay';
      targetPaymentId = targetPaymentId || targetRazorpayId;
    }

    // PhonePe fallback if paymentId is numeric UTR
    if (!targetUtr && targetPaymentId && /^\d{10,22}$/.test(String(targetPaymentId).trim())) {
      targetUtr = String(targetPaymentId).trim();
    }

    // Clean strings
    targetProvider = targetProvider ? String(targetProvider).trim().toLowerCase() : 'phonepe';
    targetUtr = targetUtr ? String(targetUtr).trim() : null;
    targetPaymentId = targetPaymentId ? String(targetPaymentId).trim() : null;
    targetRazorpayId = targetRazorpayId ? String(targetRazorpayId).trim() : null;

    // Check if mutation is required
    const currentProvider = sub.payment?.provider;
    const currentUtr = sub.payment?.utr;
    const currentPaymentId = sub.payment?.paymentId;
    const currentRazorpayId = sub.payment?.razorpayPaymentId;

    const needsProviderUpdate = currentProvider !== targetProvider;
    const needsUtrUpdate = Boolean(targetUtr && currentUtr !== targetUtr);
    const needsPaymentIdUpdate = Boolean(targetPaymentId && currentPaymentId !== targetPaymentId);
    const needsRazorpayIdUpdate = Boolean(targetRazorpayId && currentRazorpayId !== targetRazorpayId);

    if (needsProviderUpdate || needsUtrUpdate || needsPaymentIdUpdate || needsRazorpayIdUpdate) {
      const setFields = {
        'payment.provider': targetProvider,
        updatedAt: new Date()
      };
      if (targetUtr) setFields['payment.utr'] = targetUtr;
      if (targetPaymentId) setFields['payment.paymentId'] = targetPaymentId;
      if (targetRazorpayId) setFields['payment.razorpayPaymentId'] = targetRazorpayId;

      updatesToApply.push({
        _id: sub._id,
        inquiryId: sub.inquiryId,
        current: {
          provider: currentProvider,
          utr: currentUtr,
          paymentId: currentPaymentId,
          razorpayPaymentId: currentRazorpayId
        },
        target: {
          provider: targetProvider,
          utr: targetUtr,
          paymentId: targetPaymentId,
          razorpayPaymentId: targetRazorpayId
        },
        setFields
      });
    }
  }

  console.log(`\nFound ${updatesToApply.length} registrations requiring payment reconciliation in ${dbName}.`);

  if (updatesToApply.length > 0) {
    console.log('\n--- SAMPLE RECONCILIATIONS ---');
    updatesToApply.slice(0, 15).forEach((u) => {
      console.log(`👉 ${u.inquiryId}:`);
      console.log(`   Provider: '${u.current.provider}' -> '${u.target.provider}'`);
      console.log(`   UTR:      '${u.current.utr || 'none'}' -> '${u.target.utr || 'none'}'`);
      console.log(`   Pmt ID:   '${u.current.paymentId || 'none'}' -> '${u.target.paymentId || 'none'}'`);
      console.log(`   Rzp ID:   '${u.current.razorpayPaymentId || 'none'}' -> '${u.target.razorpayPaymentId || 'none'}'`);
    });
  }

  if (!isExecute) {
    console.log(`\n[DRY RUN] No writes performed for ${dbName}. Run with --execute to commit.`);
    return;
  }

  console.log(`\n>>> EXECUTING LIVE UPDATES FOR ${dbName}...`);
  let successCount = 0;
  let failCount = 0;

  for (const update of updatesToApply) {
    try {
      await subColl.updateOne({ _id: update._id }, { $set: update.setFields });
      successCount++;
    } catch (err) {
      console.error(`Failed to update ${update.inquiryId}:`, err.message);
      failCount++;
    }
  }

  console.log(`✓ Completed updates for ${dbName}: ${successCount} succeeded, ${failCount} failed.`);
}

async function run() {
  console.log(`======================================================`);
  console.log(`Ek Duje Ke Liye — Payment Reconciliation Utility`);
  console.log(`Mode: ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY RUN (default)'}`);
  console.log(`Target: ${maskedUri}`);
  console.log(`Scope: ${includeAllDbs ? 'oct25 + primary' : 'ekdujekeliye_oct25 only'}`);
  console.log(`======================================================`);

  const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();

  try {
    // 1. Reconcile dedicated Oct 25 Mega Event Database
    await reconcileDatabase(conn, 'ekdujekeliye_oct25');

    // 2. Reconcile Primary Database if explicitly requested
    if (includeAllDbs) {
      await reconcileDatabase(conn, 'ekdujekeliye');
    }
  } finally {
    await conn.close();
    console.log('\nDatabase connection closed. Reconciliation run complete.');
  }
}

run().catch((err) => {
  console.error('[FATAL ERROR]:', err);
  process.exit(1);
});
