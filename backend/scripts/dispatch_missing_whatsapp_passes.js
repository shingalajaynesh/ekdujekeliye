/**
 * PURPOSE: Dispatch missing WhatsApp digital pass confirmation messages to approved couples
 * USAGE: node backend/scripts/dispatch_missing_whatsapp_passes.js [--execute]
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
const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

const { sendUtilityTemplate } = await import('../src/integrations/whatsapp/whatsapp.service.js');
const { formatToDDMMYYYY } = await import('../src/utils/dateFormat.js');

const TARGET_IDS = [
  'EKDL-WH-0002',
  'EKDL-WH-0016',
  'EKDL-BL-008',
  'EKDL-FL-010',
  'EKDL-BL-009',
  'EKDL-FL-012',
  'EKDL-BL-010'
];

async function run() {
  console.log('====================================================');
  console.log('DISPATCH MISSING WHATSAPP PASS CONFIRMATION');
  console.log(`MODE: ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY-RUN (Safe Read-Only)'}`);
  console.log('====================================================');

  await mongoose.connect(baseUri, { family: 4 });
  const priDb = mongoose.connection.useDb('ekdujekeliye');
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  const event = await octDb.collection('program').findOne({ id: 'prog-25oct-mega-seminar-2026' });

  for (const inqId of TARGET_IDS) {
    const sub = await octDb.collection('submission').findOne({ inquiryId: inqId });
    if (!sub) {
      console.log(`[SKIP] ${inqId} not found in Oct25 DB`);
      continue;
    }

    const alreadySent = await priDb.collection('whatsapp_messages').findOne({
      inquiryId: inqId,
      templateName: 'edkl_payment_confirmed_pass_v1',
      status: { $in: ['SENT', 'DELIVERED', 'READ'] }
    });

    if (alreadySent) {
      console.log(`[ALREADY SENT] ${inqId} already received pass via WhatsApp (status: ${alreadySent.status})`);
      continue;
    }

    const recipientPhone = sub.phoneNumber;
    const customerName = `${sub.husbandName || ''} & ${sub.wifeName || ''}`.trim() || 'Respected Couple';
    const eventName = event?.name || 'Ek Duje Ke Liye - World Record Couple Seminar';
    const eventDate = formatToDDMMYYYY(event?.date || '2026-10-25');
    const eventTime = event?.time || '1:30 PM';
    const venue = event?.venue || 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat';

    console.log(`\n[TARGET] ${inqId} - ${customerName}`);
    console.log(`  Phone: ${recipientPhone}`);
    console.log(`  Pass Link: https://www.ekdujekeliye.in/pass/${inqId}`);

    if (isExecute) {
      try {
        const res = await sendUtilityTemplate({
          recipientPhone,
          templateKey: 'edkl_payment_confirmed_pass_v1',
          languageCode: 'en_US',
          variables: {
            customerName,
            eventName,
            eventDate,
            eventTime,
            venue,
            registrationId: sub.inquiryId,
            inquiryId: sub.inquiryId
          },
          idempotencyKey: `PAYMENT_CONFIRMED:${sub._id}:${Date.now()}`,
          registrationId: sub._id,
          eventId: sub.programId,
          inquiryId: sub.inquiryId,
          trigger: 'manual_dispatch_recovery'
        });
        console.log(`  ✓ SENT SUCCESSFULLY! Provider Message ID: ${res?.messageId || res?.id || 'QUEUED'}`);
      } catch (err) {
        console.error(`  ✗ FAILED:`, err.message);
      }
    }
  }

  if (!isExecute) {
    console.log('\n[DRY-RUN ONLY] Re-run with --execute to deliver WhatsApp messages to attendees.');
  }

  await mongoose.disconnect();
  console.log('\nDone.');
}

run().catch(err => {
  console.error('[FATAL ERROR]', err);
  process.exit(1);
});
