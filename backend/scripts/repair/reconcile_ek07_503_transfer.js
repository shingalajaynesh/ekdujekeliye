/**
 * REPAIR SCRIPT: Reconcile EK07-503 Transfer Payment Status
 * 
 * Purpose: Update registration EK07-503 (Ronak & Payal Radadiya) from 'manual' payment
 *          provider to 'razorpay' with transfer notes, aligning with all other
 *          transferred paid registrations.
 * Collections affected: submission (ekdujekeliye)
 * Environment: production / test (guarded via CLI flag)
 * Rollback:
 *   db.collection('submission').updateOne(
 *     { inquiryId: 'EK07-503' },
 *     { 
 *       $set: { 'payment.provider': 'manual' },
 *       $unset: { 'payment.transferNote': '' }
 *     }
 *   );
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Safely resolve .env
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

const isProductionExec = process.argv.includes('--run-production');
const isDryRun = !isProductionExec;

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!uri) {
  console.error('[CRITICAL] No MongoDB URI configured.');
  process.exit(1);
}

async function run() {
  console.log('====================================================');
  console.log(`MODE: ${isDryRun ? 'DRY-RUN (Simulated)' : 'PRODUCTION EXECUTION (Live Mutation)'}`);
  console.log('Target: EK07-503 in database "ekdujekeliye"');
  console.log('====================================================');

  const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');
  const collection = db.collection('submission');

  // 1. Fetch exact record before update
  const beforeDoc = await collection.findOne({ inquiryId: 'EK07-503' });
  if (!beforeDoc) {
    console.error('[ERROR] Target inquiry EK07-503 not found in database.');
    await conn.close();
    process.exit(1);
  }

  console.log('\n--- BEFORE STATE ---');
  console.log({
    inquiryId: beforeDoc.inquiryId,
    names: `${beforeDoc.husbandName} & ${beforeDoc.wifeName}`,
    phone: beforeDoc.phoneNumber,
    status: beforeDoc.status,
    programId: beforeDoc.programId,
    programDate: beforeDoc.programDate,
    paymentProvider: beforeDoc.payment?.provider,
    paymentStatus: beforeDoc.payment?.status,
    paymentAmount: beforeDoc.payment?.amount,
    transferHistory: beforeDoc.transferHistory
  });

  if (isDryRun) {
    console.log('\n[DRY RUN] Mutation skipped. Run with --run-production to execute.');
    await conn.close();
    process.exit(0);
  }

  // 2. Perform safe update
  const updateResult = await collection.updateOne(
    { inquiryId: 'EK07-503' },
    {
      $set: {
        'payment.provider': 'razorpay',
        'payment.transferNote': 'Transferred paid registration (reconciled per admin audit)',
        updatedAt: new Date()
      },
      $push: {
        transferHistory: {
          toProgramId: beforeDoc.programId,
          newInquiryId: 'EK07-503',
          transferredAt: new Date(),
          reason: 'Transferred paid slot (reconciled per admin audit)'
        }
      }
    }
  );

  console.log(`\nMatched: ${updateResult.matchedCount} | Modified: ${updateResult.modifiedCount}`);

  // 3. Verify after state
  const afterDoc = await collection.findOne({ inquiryId: 'EK07-503' });
  console.log('\n--- AFTER STATE ---');
  console.log({
    inquiryId: afterDoc.inquiryId,
    names: `${afterDoc.husbandName} & ${afterDoc.wifeName}`,
    phone: afterDoc.phoneNumber,
    status: afterDoc.status,
    programId: afterDoc.programId,
    programDate: afterDoc.programDate,
    paymentProvider: afterDoc.payment?.provider,
    paymentStatus: afterDoc.payment?.status,
    paymentAmount: afterDoc.payment?.amount,
    transferNote: afterDoc.payment?.transferNote,
    transferHistory: afterDoc.transferHistory
  });

  await conn.close();
  console.log('\n[SUCCESS] EK07-503 successfully updated to transfer paid (razorpay).');
}

run().catch(err => {
  console.error('[FATAL ERROR]:', err);
  process.exit(1);
});
