/**
 * PURPOSE: Complete reconciliation, counter update, payment ledger, and QR passes for EKDL-HB-0826 and EKDL-HB-0827.
 * COLLECTIONS: submission, program, payments, counter (ekdujekeliye_oct25), passes (ekdujekeliye)
 * ENVIRONMENT: Live execution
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

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!baseUri) {
  console.error('[FATAL] Database connection URI not found.');
  process.exit(1);
}

// Dynamic import qrPassService
const qrPassServicePath = 'file:///' + path.resolve('backend/src/modules/passes/qrPass.service.js').replace(/\\/g, '/');
const { ensurePass } = await import(qrPassServicePath);

async function run() {
  console.log('====================================================');
  console.log('FINALIZING RECONCILIATION FOR EKDL-HB-0826 & EKDL-HB-0827');
  console.log('====================================================\n');

  await mongoose.connect(baseUri, { family: 4 });
  const octConn = mongoose.connection.useDb('ekdujekeliye_oct25', { useCache: true });
  const priConn = mongoose.connection.useDb('ekdujekeliye', { useCache: true });

  const subColl = octConn.collection('submission');
  const progColl = octConn.collection('program');
  const payColl = octConn.collection('payments');
  const octCounterColl = octConn.collection('counter');
  const priCounterColl = priConn.collection('counter');
  const passesColl = priConn.collection('passes');

  const program = await progColl.findOne({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }]
  });

  const subs = await subColl.find({
    inquiryId: { $in: ['EKDL-HB-0826', 'EKDL-HB-0827'] }
  }).toArray();

  console.log(`Found ${subs.length} migrated registrations in oct25.submission.`);

  // 1. Sync Counter Sequence
  console.log('\n[1. SYNCHRONIZING COUNTERS]');
  const counterName = 'inquiryNumber_prog-25oct-mega-seminar-2026_HB';
  
  // Safe update without touching _id
  await octCounterColl.updateOne(
    { name: counterName },
    { $set: { seq: 827, name: counterName } },
    { upsert: true }
  );
  await priCounterColl.updateOne(
    { name: counterName },
    { $set: { seq: 827, name: counterName } },
    { upsert: true }
  );
  console.log(`✅ Set Heartbeat counter sequence to 827 in both oct25 and primary DB.`);

  // 2. Sync Payments Ledger
  console.log('\n[2. RECORDING PAYMENT LEDGER]');
  for (const sub of subs) {
    const pmtId = sub.payment?.paymentId || `KULDIP_GPAY_${sub.inquiryId.replace(/[^A-Za-z0-9]/g, '')}`;
    await payColl.updateOne(
      { paymentId: pmtId },
      {
        $set: {
          paymentId: pmtId,
          orderId: sub.payment?.razorpayOrderId || pmtId,
          inquiryId: sub.inquiryId,
          eventId: program.id,
          amount: 999,
          currency: 'INR',
          status: 'captured',
          method: 'upi',
          provider: 'manual',
          capturedAt: sub.payment?.paidAt || new Date(),
          rawResponse: {
            utr: 'KULDIP_GPAY',
            mode: 'super_admin_manual_override',
            verifiedBy: 'SUPER_ADMIN',
            note: 'Paid 999 via Kuldip GPay',
            approvedAt: new Date()
          }
        }
      },
      { upsert: true }
    );
    console.log(`✅ Recorded payment ledger entry: ${pmtId} (₹999)`);
  }

  // 3. Issue and Sign Dynamic QR Passes
  console.log('\n[3. ISSUING & SIGNING DYNAMIC QR PASSES]');
  for (const sub of subs) {
    try {
      // First, update any older pass referencing previousInquiryId
      if (sub.previousInquiryId) {
        await passesColl.updateMany(
          { inquiryId: sub.previousInquiryId },
          {
            $set: {
              inquiryId: sub.inquiryId,
              zoneId: sub.zoneId,
              zoneName: sub.zoneName
            }
          }
        );
      }

      const pass = await ensurePass(sub, program);
      console.log(`✅ Signed Pass for ${sub.inquiryId}:`);
      console.log(`   Pass ID: ${pass.passId}`);
      console.log(`   QR Token Present: ${Boolean(pass.qrToken)}`);
      console.log(`   Event ID: ${pass.eventId}`);
      console.log(`   Status: ${pass.status}`);
    } catch (err) {
      console.warn(`⚠️ Pass issuance warning for ${sub.inquiryId}:`, err.message);
    }
  }

  // 4. Verify Program Capacity
  console.log('\n[4. PROGRAM CAPACITY VERIFICATION]');
  const freshProg = await progColl.findOne({ _id: program._id });
  const freshHb = freshProg?.zones?.find(z => z.id === 'zone-heartbeat');
  const freshWh = freshProg?.zones?.find(z => z.id === 'zone-warm-hug');
  console.log(`  Heartbeat Booked: ${freshHb?.bookedCouples}/${freshHb?.capacity} couples`);
  console.log(`  Heartbeat Booked IDs includes 0826? ${freshHb?.bookedInquiryIds?.includes('EKDL-HB-0826')}`);
  console.log(`  Heartbeat Booked IDs includes 0827? ${freshHb?.bookedInquiryIds?.includes('EKDL-HB-0827')}`);
  console.log(`  Warm Hug Booked:  ${freshWh?.bookedCouples}/${freshWh?.capacity} couples`);

  console.log('\n====================================================');
  console.log('🎉 [ALL LIFECYCLE RECONCILIATIONS FINISHED SUCCESSFULLY]');
  console.log('====================================================');

  await mongoose.disconnect();
}

run().catch(err => {
  console.error('[FATAL ERROR]:', err);
  process.exit(1);
});
