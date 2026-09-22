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

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!baseUri) {
  console.error('[FATAL] Neither PROD_MONGO_URI nor MONGO_URI is set.');
  process.exit(1);
}

const { qrPassService } = await import('../../src/modules/passes/qrPass.service.js');
const { Pass } = await import('../../src/models/Pass.js');

async function reconcileChevliUtr() {
  console.log('================================================================');
  console.log('  REASSIGN UTR 662918740249 TO ANKITA CHEVLI (EKDL-HB-0016)');
  console.log('  REVERT EKDL-FL-010 TO PENDING & REVOKE ERRONEOUS PASS');
  console.log('================================================================\n');

  await mongoose.connect(baseUri, { family: 4 });
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
  const priDb = mongoose.connection.useDb('ekdujekeliye');

  const TARGET_UTR = '662918740249';

  // Load Event
  const octEvent = await octDb.collection('program').findOne({
    $or: [
      { id: 'prog-25oct-mega-seminar-2026' },
      { slug: 'couple-seminar-25-october-2026' }
    ]
  }) || await priDb.collection('program').findOne({
    $or: [
      { id: 'prog-25oct-mega-seminar-2026' },
      { slug: 'couple-seminar-25-october-2026' }
    ]
  });

  // 1. Revert EKDL-FL-010 to pending
  console.log('--- Step 1: Reverting EKDL-FL-010 (Pranav Varia) to pending ---');
  const fl10 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-FL-010' });
  if (fl10) {
    await octDb.collection('submission').updateOne(
      { inquiryId: 'EKDL-FL-010' },
      {
        $set: {
          status: 'pending',
          'payment.status': 'pending',
          'payment.utr': null,
          'payment.paidAt': null,
          'payment.adminReconcileNote': 'Reverted to pending: UTR 662918740249 was reassigned to Ankita Chevli (EKDL-HB-0016)',
          updatedAt: new Date()
        }
      }
    );
    console.log('✅ EKDL-FL-010 status set to pending, payment reset to pending, UTR removed.');

    // Cancel old pass
    const passResult = await priDb.collection('passes').updateOne(
      { inquiryId: 'EKDL-FL-010' },
      { $set: { status: 'CANCELLED', cancelledAt: new Date() } }
    );
    console.log(`✅ EKDL-FL-010 pass cancelled (modified: ${passResult.modifiedCount})`);
  } else {
    console.warn('⚠️ EKDL-FL-010 not found');
  }

  // 2. Approve EKDL-HB-0016 for Ankita Chevli
  console.log('\n--- Step 2: Approving EKDL-HB-0016 (Ankita Chevli) with UTR 662918740249 ---');
  const chevli = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-HB-0016' });
  if (!chevli) {
    console.error('❌ Could not find EKDL-HB-0016!');
    await mongoose.disconnect();
    return;
  }

  await octDb.collection('submission').updateOne(
    { inquiryId: 'EKDL-HB-0016' },
    {
      $set: {
        status: 'approved',
        'payment.status': 'captured',
        'payment.provider': 'phonepe',
        'payment.utr': TARGET_UTR,
        'payment.paymentId': TARGET_UTR,
        'payment.amount': 999,
        'payment.currency': 'INR',
        'payment.paidAt': chevli.payment?.createdAt || new Date('2026-09-20T12:23:59.227Z'),
        updatedAt: new Date()
      }
    }
  );
  console.log('✅ EKDL-HB-0016 status set to approved, payment marked captured with UTR 662918740249.');

  // 3. Update payment record in payments collection
  console.log('\n--- Step 3: Updating payments collection record ---');
  await octDb.collection('payments').updateOne(
    { paymentId: TARGET_UTR },
    {
      $set: {
        paymentId: TARGET_UTR,
        orderId: 'EKDL-HB-0016',
        inquiryId: 'EKDL-HB-0016',
        eventId: octEvent?.id || 'prog-25oct-mega-seminar-2026',
        amount: 999,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        rawResponse: {
          utr: TARGET_UTR,
          mode: 'manual_reassigned',
          contact: '9377373735',
          reconciledAt: new Date()
        },
        capturedAt: chevli.payment?.createdAt || new Date('2026-09-20T12:23:59.227Z'),
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
  console.log(`✅ Payment record for ${TARGET_UTR} updated to point to EKDL-HB-0016.`);

  // 4. Issue official QR pass for EKDL-HB-0016
  console.log('\n--- Step 4: Issuing official QR pass for EKDL-HB-0016 ---');
  try {
    const updatedChevli = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-HB-0016' });
    const pass = await qrPassService.ensurePass(updatedChevli, octEvent);
    console.log(`✅ Pass issued successfully! Pass ID: ${pass.passId}, status: ${pass.status}, qrVersion: ${pass.qrVersion}`);
  } catch (passErr) {
    console.error('❌ Pass issuance failed:', passErr.message);
  }

  await mongoose.disconnect();
  console.log('\nOperation complete.');
}

reconcileChevliUtr().catch(console.error);
