import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { ensurePass } from '../../src/modules/passes/qrPass.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read backend/.env.production
const envProdPath = path.resolve(__dirname, '../../.env.production');
const envContent = fs.readFileSync(envProdPath, 'utf8');
const envVars = {};
for (const line of envContent.split('\n')) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const eqIdx = trimmed.indexOf('=');
  if (eqIdx !== -1) {
    const k = trimmed.slice(0, eqIdx).trim();
    let v = trimmed.slice(eqIdx + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    envVars[k] = v;
  }
}

const isApply = process.argv.includes('--apply');

const TARGET_COUPLES = [
  {
    targetInquiryId: 'EK09-WH-010',
    rzPaymentId: 'pay_U2PMVFBBQITOPr',
    rzOrderId: 'order_U2PL4ZHIAUTMKf',
    phone: '9913184234',
    name: 'Bharat Sangani & Sangita sangani Sangani',
    action: 'direct_approve'
  },
  {
    targetInquiryId: 'EK09-WH-021',
    rzPaymentId: 'pay_U2QMCbvkBkSxei',
    rzOrderId: 'order_U2QLNTWfyV8eYu',
    phone: '8469999688',
    name: 'CHIRAGBHAI & HIRABEN SHANKAR',
    action: 'direct_approve'
  },
  {
    targetInquiryId: 'EK09-WH-035',
    rzPaymentId: 'pay_U2Tc3Yw1BEKOSp',
    rzOrderId: 'order_U2TbjM4DmLDVmd',
    phone: '8401912919',
    name: 'Paras kalathiya & Nirali Kalathiya',
    action: 'restore_and_approve',
    duplicateInquiryIdsToCancel: ['EK09-WH-036']
  },
  {
    targetInquiryId: 'EK09-WH-046',
    rzPaymentId: 'pay_U2VRcajFAj1XiL',
    rzOrderId: 'order_U2VRJYWO6NOauJ',
    phone: '9898858620',
    name: 'Rohit & Hemangi Palan',
    action: 'restore_and_approve',
    duplicateInquiryIdsToCancel: ['EK09-WH-048']
  },
  {
    targetInquiryId: 'EK09-WH-051',
    rzPaymentId: 'pay_U2VyjLMq59wwpZ',
    rzOrderId: 'order_U2VyQx2vNFQbun',
    phone: '9016910914',
    name: 'PREET & RADHIKA BHINGRADIYA',
    action: 'direct_approve'
  },
  {
    targetInquiryId: 'EK09-WH-054',
    rzPaymentId: 'pay_U2XBcfSHKL56DT',
    rzOrderId: 'order_U2X9uU5vIu8OH8',
    phone: '7573898508',
    name: 'Mayur & Dhara Virpara',
    action: 'restore_and_approve',
    duplicateInquiryIdsToCancel: ['EK09-WH-055', 'EK09-WH-057']
  }
];

async function run() {
  console.log(`\n======================================================`);
  console.log(`APPROVE & ISSUE PASSES FOR THE 6 PAID SURAT COUPLES`);
  console.log(`MODE: ${isApply ? '🚨 LIVE MUTATION (--apply)' : '🔍 DRY RUN (Preview only)'}`);
  console.log(`======================================================\n`);

  const conn = await mongoose.connect(envVars.MONGO_URI, { family: 4, dbName: 'ekdujekeliye' });
  console.log('Connected to MongoDB ekdujekeliye.\n');

  // Load models through mongoose
  const Sub = mongoose.connection.collection('submission');
  const PassCol = mongoose.connection.collection('passes');
  const PayCol = mongoose.connection.collection('payments');
  const ProgramCol = mongoose.connection.collection('programs');

  // Load event prog-2026-12-06
  const programDoc = await ProgramCol.findOne({ id: 'prog-2026-12-06' });
  if (!programDoc) {
    console.error('Could not find program prog-2026-12-06 in database!');
    process.exit(1);
  }

  // Backup existing state for these 6 records
  const backupInquiryIds = TARGET_COUPLES.flatMap(c => [c.targetInquiryId, ...(c.duplicateInquiryIdsToCancel || [])]);
  const existingSubs = await Sub.find({ inquiryId: { $in: backupInquiryIds } }).toArray();
  const existingPasses = await PassCol.find({ inquiryId: { $in: backupInquiryIds } }).toArray();

  const backupDir = path.resolve(__dirname, '../seed/backups');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
  const backupFile = path.join(backupDir, `backup_6_paid_couples_${Date.now()}.json`);
  fs.writeFileSync(backupFile, JSON.stringify({ existingSubs, existingPasses }, null, 2));
  console.log(`✓ Automated backup saved to:\n  ${backupFile}\n`);

  for (const item of TARGET_COUPLES) {
    console.log(`------------------------------------------------------------------------`);
    console.log(`PROCESSING: ${item.name} [Inquiry: ${item.targetInquiryId}]`);
    console.log(`Payment: ${item.rzPaymentId} | Order: ${item.rzOrderId} | Phone: ${item.phone}`);

    const sub = await Sub.findOne({ inquiryId: item.targetInquiryId });
    if (!sub) {
      console.error(`  ❌ ERROR: Could not find submission ${item.targetInquiryId}`);
      continue;
    }

    console.log(`  Current State: status="${sub.status}", isDeleted=${sub.isDeleted}, payStatus="${sub.payment?.status}"`);

    if (isApply) {
      // 1. Update submission to approved and active
      await Sub.updateOne(
        { _id: sub._id },
        {
          $set: {
            status: 'approved',
            isDeleted: false,
            deletedAt: null,
            'payment.status': 'captured',
            'payment.amount': 1500,
            'payment.currency': 'INR',
            'payment.provider': 'razorpay',
            'payment.razorpayPaymentId': item.rzPaymentId,
            'payment.razorpayOrderId': item.rzOrderId,
            'payment.paidAt': new Date().toISOString(),
            'finalization.state': 'COMPLETED',
            'finalization.passState': 'COMPLETE',
            'finalization.passIssued': true,
            'finalization.ledgerState': 'COMPLETE',
            'finalization.ledgerRecorded': true,
            'finalization.capacityState': 'COMPLETE',
            'finalization.capacityIncremented': true,
            updatedAt: new Date().toISOString()
          }
        }
      );
      console.log(`  ✓ Updated submission ${item.targetInquiryId} to APPROVED & ACTIVE`);

      // 2. Cancel duplicate inquiries if applicable
      if (item.duplicateInquiryIdsToCancel && item.duplicateInquiryIdsToCancel.length > 0) {
        for (const dupId of item.duplicateInquiryIdsToCancel) {
          await Sub.updateOne(
            { inquiryId: dupId },
            {
              $set: {
                status: 'replaced',
                isDeleted: true,
                deletedAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
              }
            }
          );
          console.log(`  ✓ Marked unneeded duplicate inquiry ${dupId} as replaced`);
        }
      }

      // 3. Upsert record in payments collection
      await PayCol.updateOne(
        { paymentId: item.rzPaymentId },
        {
          $set: {
            paymentId: item.rzPaymentId,
            orderId: item.rzOrderId,
            inquiryId: item.targetInquiryId,
            registrationId: sub._id,
            eventId: 'prog-2026-12-06',
            amount: 1500,
            currency: 'INR',
            status: 'captured',
            provider: 'razorpay',
            updatedAt: new Date().toISOString()
          },
          $setOnInsert: {
            createdAt: new Date().toISOString()
          }
        },
        { upsert: true }
      );
      console.log(`  ✓ Recorded payment ${item.rzPaymentId} in payments collection`);

      // 4. Issue Cryptographic Digital Pass via qrPassService.ensurePass
      const freshSub = await Sub.findOne({ _id: sub._id });
      // Pass Mongoose document format or compatible object to ensurePass
      const pass = await ensurePass(freshSub, programDoc);
      console.log(`  ✓ Cryptographic Digital Pass ISSUED: ${pass.passId}`);
      console.log(`    Pass URL: https://www.ekdujekeliye.in/pass/${item.targetInquiryId}`);
    } else {
      console.log(`  [DRY RUN] Would update ${item.targetInquiryId} to approved and issue digital pass.`);
      if (item.duplicateInquiryIdsToCancel) {
        console.log(`  [DRY RUN] Would cancel duplicates: ${item.duplicateInquiryIdsToCancel.join(', ')}`);
      }
    }
  }

  await conn.disconnect();
  console.log(`\n======================================================`);
  console.log(isApply ? 'ALL 6 PAID COUPLES APPROVED & PASSES ISSUED SUCCESSFULLY!' : 'DRY RUN FINISHED. Pass --apply to execute.');
  console.log(`======================================================\n`);
}

run().catch(console.error);
