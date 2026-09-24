import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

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

const isExecute = process.argv.includes('--execute');
console.log(`MODE: ${isExecute ? 'EXECUTE (REAL DATABASE WRITE)' : 'DRY RUN (NO WRITES)'}`);

const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');

const submissions = octDb.collection('submission');
const registrations = octDb.collection('registrations');
const payments = octDb.collection('payments');

// 1. Demote EKDL-BL-016 if requested
const shouldDemoteBL016 = process.argv.includes('--demote-bl016');
if (shouldDemoteBL016) {
  console.log('\n--- 1. DEMOTING EKDL-BL-016 TO PENDING ---');
  const bl016 = await submissions.findOne({ inquiryId: 'EKDL-BL-016' });
  if (bl016) {
    console.log(`Found EKDL-BL-016 current status: ${bl016.status}`);
    if (isExecute) {
      await submissions.updateOne(
        { inquiryId: 'EKDL-BL-016' },
        {
          $set: {
            status: 'pending',
            'payment.status': 'pending',
            'finalization.passIssued': false,
            'finalization.state': 'PENDING_PAYMENT_VERIFICATION',
            auditFlag: 'UNVERIFIED_PAYMENT_DEMOTED'
          }
        }
      );
      await registrations.updateOne(
        { inquiryId: 'EKDL-BL-016' },
        {
          $set: {
            status: 'pending',
            'payment.status': 'pending',
            'finalization.passIssued': false,
            auditFlag: 'UNVERIFIED_PAYMENT_DEMOTED'
          }
        }
      );
      console.log('Successfully demoted EKDL-BL-016 to pending.');
    } else {
      console.log('[DRY-RUN] Would update status: approved -> pending for EKDL-BL-016');
    }
  }
}

// 2. Approve EKDL-WH-0029 (Meet Kaklotar, ₹1500, UTR: 626507971971)
const shouldApproveWH029 = process.argv.includes('--approve-wh029');
if (shouldApproveWH029) {
  console.log('\n--- 2. APPROVING EKDL-WH-0029 (Meet Kaklotar) ---');
  const wh029 = await submissions.findOne({ inquiryId: 'EKDL-WH-0029' });
  if (wh029) {
    console.log(`Found EKDL-WH-0029 current status: ${wh029.status}`);
    if (isExecute) {
      const now = new Date();
      await submissions.updateOne(
        { inquiryId: 'EKDL-WH-0029' },
        {
          $set: {
            status: 'approved',
            'payment.status': 'captured',
            'payment.provider': 'manual_upi',
            'payment.utr': '626507971971',
            'payment.amount': 1500,
            'payment.paidAt': now,
            'finalization.state': 'COMPLETE',
            'finalization.passIssued': true,
            'finalization.completedAt': now
          }
        }
      );
      await registrations.updateOne(
        { inquiryId: 'EKDL-WH-0029' },
        {
          $set: {
            status: 'approved',
            'payment.status': 'captured',
            'payment.provider': 'manual_upi',
            'payment.utr': '626507971971',
            'payment.amount': 1500,
            'payment.paidAt': now,
            'finalization.passIssued': true
          }
        }
      );
      // Record payment ledger entry
      await payments.updateOne(
        { inquiryId: 'EKDL-WH-0029' },
        {
          $set: {
            inquiryId: 'EKDL-WH-0029',
            provider: 'manual_upi',
            method: 'upi',
            status: 'captured',
            amount: 1500,
            currency: 'INR',
            utr: '626507971971',
            source: 'BOB_22670200000015_STATEMENT',
            particulars: 'UPI/CR/626507971971/Kaklotar/SBIN/meetkaklot/UPI',
            verifiedAt: now,
            updatedAt: now
          },
          $setOnInsert: { createdAt: now }
        },
        { upsert: true }
      );
      console.log('Successfully approved EKDL-WH-0029 with UTR 626507971971.');
    } else {
      console.log('[DRY-RUN] Would approve EKDL-WH-0029 with UTR 626507971971');
    }
  }
}

// 3. Approve EKDL-WH-0021 (Shruti Joshi / Parth Trivedi, ₹1499, UTR: 663095044641)
const shouldApproveWH021 = process.argv.includes('--approve-wh021');
if (shouldApproveWH021) {
  console.log('\n--- 3. APPROVING EKDL-WH-0021 (Parth & Shruti Trivedi) ---');
  const wh021 = await submissions.findOne({ inquiryId: 'EKDL-WH-0021' });
  if (wh021) {
    console.log(`Found EKDL-WH-0021 current status: ${wh021.status}`);
    if (isExecute) {
      const now = new Date();
      await submissions.updateOne(
        { inquiryId: 'EKDL-WH-0021' },
        {
          $set: {
            status: 'approved',
            'payment.status': 'captured',
            'payment.provider': 'manual_upi',
            'payment.utr': '663095044641',
            'payment.amount': 1499,
            'payment.paidAt': now,
            'finalization.state': 'COMPLETE',
            'finalization.passIssued': true,
            'finalization.completedAt': now
          }
        }
      );
      await registrations.updateOne(
        { inquiryId: 'EKDL-WH-0021' },
        {
          $set: {
            status: 'approved',
            'payment.status': 'captured',
            'payment.provider': 'manual_upi',
            'payment.utr': '663095044641',
            'payment.amount': 1499,
            'payment.paidAt': now,
            'finalization.passIssued': true
          }
        }
      );
      // Record payment ledger entry
      await payments.updateOne(
        { inquiryId: 'EKDL-WH-0021' },
        {
          $set: {
            inquiryId: 'EKDL-WH-0021',
            provider: 'manual_upi',
            method: 'upi',
            status: 'captured',
            amount: 1499,
            currency: 'INR',
            utr: '663095044641',
            source: 'BOB_22670200000015_STATEMENT',
            particulars: 'UPI/CR/663095044641/SHRUTIBE/BARB/shrutijosh/UPI',
            verifiedAt: now,
            updatedAt: now
          },
          $setOnInsert: { createdAt: now }
        },
        { upsert: true }
      );
      console.log('Successfully approved EKDL-WH-0021 with UTR 663095044641.');
    } else {
      console.log('[DRY-RUN] Would approve EKDL-WH-0021 with UTR 663095044641');
    }
  }
}

await conn.close();
