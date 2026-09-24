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

const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

const submissions = octDb.collection('submission');
const registrations = octDb.collection('registrations');
const octPayments = octDb.collection('payments');

const now = new Date();

console.log('--- EXECUTING SECOND-ROUND RECONCILIATION UPDATES ---');

// 1. Approve EKDL-FL-010 (Pranav P. Varia, Forever Love ₹4999, UTR: 626417679435)
console.log('1. Approving EKDL-FL-010 (Pranav P. Varia)...');
await submissions.updateOne(
  { inquiryId: 'EKDL-FL-010' },
  {
    $set: {
      status: 'approved',
      'payment.status': 'captured',
      'payment.provider': 'equitas_phonepe_merchant',
      'payment.utr': '626417679435',
      'payment.amount': 4999,
      'payment.paidAt': new Date('2026-09-21T09:52:02.000Z'),
      'finalization.state': 'COMPLETE',
      'finalization.passIssued': true,
      'finalization.completedAt': now,
      adminReconcileNote: 'Verified & Approved: Equitas statement credit UTR 626417679435 with narration VARIA PRANAV PRAFULL-EKDLFL010'
    }
  }
);
await registrations.updateOne(
  { inquiryId: 'EKDL-FL-010' },
  {
    $set: {
      status: 'approved',
      'payment.status': 'captured',
      'payment.provider': 'equitas_phonepe_merchant',
      'payment.utr': '626417679435',
      'payment.amount': 4999,
      'payment.paidAt': new Date('2026-09-21T09:52:02.000Z'),
      'finalization.passIssued': true
    }
  }
);
await octPayments.updateOne(
  { inquiryId: 'EKDL-FL-010' },
  {
    $set: {
      inquiryId: 'EKDL-FL-010',
      provider: 'equitas_phonepe_merchant',
      method: 'upi',
      status: 'captured',
      amount: 4999,
      currency: 'INR',
      utr: '626417679435',
      source: 'EQUITAS_209265378494_STATEMENT',
      particulars: 'UPIFIN202609210952023602750602928 UPI REF NO 4999.00 66602.90 626417679435 P2M- VARIA PRANAV PRAFULL-EKDLFL010',
      verifiedAt: now,
      updatedAt: now
    },
    $setOnInsert: { createdAt: now }
  },
  { upsert: true }
);
console.log('Approved EKDL-FL-010.');

// 2. Approve EKDL-WH-0019 (Niki Kumar & Anjali Champaneriya, Warm Hug ₹1499, UTR: 129982957402)
console.log('2. Approving EKDL-WH-0019 (Niki Kumar & Anjali Champaneriya)...');
await submissions.updateOne(
  { inquiryId: 'EKDL-WH-0019' },
  {
    $set: {
      status: 'approved',
      'payment.status': 'captured',
      'payment.provider': 'equitas_phonepe_merchant',
      'payment.utr': '129982957402',
      'payment.amount': 1499,
      'payment.paidAt': new Date('2026-09-21T11:38:43.000Z'),
      'finalization.state': 'COMPLETE',
      'finalization.passIssued': true,
      'finalization.completedAt': now,
      adminReconcileNote: 'Verified & Approved: Equitas statement credit UTR 129982957402 from CHAMPANERIYA ANJALI'
    }
  }
);
await registrations.updateOne(
  { inquiryId: 'EKDL-WH-0019' },
  {
    $set: {
      status: 'approved',
      'payment.status': 'captured',
      'payment.provider': 'equitas_phonepe_merchant',
      'payment.utr': '129982957402',
      'payment.amount': 1499,
      'payment.paidAt': new Date('2026-09-21T11:38:43.000Z'),
      'finalization.passIssued': true
    }
  }
);
await octPayments.updateOne(
  { inquiryId: 'EKDL-WH-0019' },
  {
    $set: {
      inquiryId: 'EKDL-WH-0019',
      provider: 'equitas_phonepe_merchant',
      method: 'upi',
      status: 'captured',
      amount: 1499,
      currency: 'INR',
      utr: '129982957402',
      source: 'EQUITAS_209265378494_STATEMENT',
      particulars: 'UPIFIN202609211138430862750769225 UPI REF NO 1499.00 71601.90 129982957402 P2M- CHAMPANERIYA ANJALI',
      verifiedAt: now,
      updatedAt: now
    },
    $setOnInsert: { createdAt: now }
  },
  { upsert: true }
);
console.log('Approved EKDL-WH-0019.');

// 3. Update EKDL-BL-010 (Jignesh & Hetal Maru) with their accurate split payment UTRs
console.log('3. Updating EKDL-BL-010 with accurate split payment UTRs...');
await submissions.updateOne(
  { inquiryId: 'EKDL-BL-010' },
  {
    $set: {
      status: 'approved',
      'payment.status': 'captured',
      'payment.provider': 'equitas_phonepe_merchant',
      'payment.utr': '626409845440,626409853873',
      'payment.amount': 3499,
      adminReconcileNote: 'Verified & Updated: Equitas split payments ₹2000 (UTR 626409845440) + ₹1499 (UTR 626409853873) from HETAL JIGNESHBHAI MA'
    }
  }
);
await octPayments.updateOne(
  { inquiryId: 'EKDL-BL-010' },
  {
    $set: {
      inquiryId: 'EKDL-BL-010',
      provider: 'equitas_phonepe_merchant',
      method: 'upi',
      status: 'captured',
      amount: 3499,
      currency: 'INR',
      utr: '626409845440,626409853873',
      source: 'EQUITAS_209265378494_STATEMENT',
      particulars: 'Split payments: 626409845440 (₹2000) + 626409853873 (₹1499) HETAL JIGNESHBHAI MA',
      verifiedAt: now,
      updatedAt: now
    },
    $setOnInsert: { createdAt: now }
  },
  { upsert: true }
);
console.log('Updated EKDL-BL-010.');

console.log('All reconciliation updates successfully executed!');
await conn.close();
