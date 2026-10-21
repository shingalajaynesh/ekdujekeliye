import fs from 'fs';
import mongoose from 'mongoose';
import { dispatchTemplateMessage } from '../../src/integrations/whatsapp/whatsapp.service.js';

// Invariant: Team 100 registrations are permanently excluded
export const TEAM100_EXCLUDED_INQUIRY_IDS = new Set([
  'EKDL-HB-0512', 'EKDL-HB-0515', 'EKDL-HB-0517', 'EKDL-HB-0518',
  'EKDL-HB-0519', 'EKDL-HB-0524', 'EKDL-HB-0525', 'EKDL-HB-0528',
  'EKDL-HB-0530', 'EKDL-HB-0531', 'EKDL-HB-0532', 'EKDL-HB-0533',
  'EKDL-HB-0534', 'EKDL-HB-0535', 'EKDL-HB-0539', 'EKDL-HB-0576',
  'EKDL-HB-0786', 'EKDL-HB-0804', 'EKDL-HB-0821', 'EKDL-HB-0824',
  'EKDL-HB-0825'
]);

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  const args = process.argv.slice(2);
  const isExecute = args.includes('--execute');
  let limitArg = 0;
  for (const arg of args) {
    if (arg.startsWith('--limit=')) {
      limitArg = parseInt(arg.split('=')[1], 10);
    }
  }

  console.log('====================================================');
  console.log('[WhatsApp Invoice Dispatch] Campaign Initializer');
  console.log(`[WhatsApp Invoice Dispatch] Mode: ${isExecute ? 'LIVE EXECUTION' : 'DRY RUN (Preview Only)'}`);
  console.log(`[WhatsApp Invoice Dispatch] Limit: ${limitArg > 0 ? limitArg : 'ALL (1425)'}`);
  console.log('====================================================');

  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  // Query only approved, online-paid couples with generated invoice that have not been dispatched yet
  const query = {
    status: 'approved',
    'invoice.url': { $exists: true, $ne: null },
    'invoice.whatsappDispatchedAt': { $exists: false },
    inquiryId: { $nin: Array.from(TEAM100_EXCLUDED_INQUIRY_IDS) }
  };

  let cursor = octDb.collection('submission').find(query).sort({ inquiryId: 1 });
  if (limitArg > 0) {
    cursor = cursor.limit(limitArg);
  }

  const submissions = await cursor.toArray();
  console.log(`[WhatsApp Invoice Dispatch] Target Queue: ${submissions.length} recipients`);

  if (!isExecute) {
    console.log('\n[DRY RUN PREVIEW - FIRST 5 RECIPIENTS]');
    submissions.slice(0, 5).forEach((s, idx) => {
      const coupleName = `${s.husbandName || ''} & ${s.wifeName || ''}`.trim() || 'Respected Couple';
      const phone = s.phoneNumber || s.husband?.phone || s.wife?.phone;
      console.log(`${idx + 1}. Inquiry: ${s.inquiryId} | Couple: ${coupleName} | Phone: +91 ${phone} | Tier: ${s.zoneName} | PDF: ${s.invoice.url}`);
    });
    console.log('\nTo execute live dispatch, run:');
    console.log('node scripts/invoice/batch_dispatch_whatsapp.js --execute');
    await mongoose.disconnect();
    return;
  }

  let sentCount = 0;
  let failedCount = 0;
  let skippedCount = 0;
  const startTime = Date.now();

  for (let i = 0; i < submissions.length; i++) {
    const s = submissions[i];
    const phone = s.phoneNumber || s.husband?.phone || s.wife?.phone;
    const coupleName = `${s.husbandName || ''} & ${s.wifeName || ''}`.trim() || 'Respected Couple';
    const inquiryId = s.inquiryId;

    if (!phone || phone.length < 10) {
      console.warn(`[Skip] ${inquiryId} has invalid phone: '${phone}'`);
      skippedCount++;
      continue;
    }

    try {
      const result = await dispatchTemplateMessage({
        recipientPhone: phone,
        templateKey: 'edkl_gst_invoice_pass_reminder_v1',
        templateLanguage: 'gu',
        category: 'UTILITY',
        trigger: 'gst_invoice_dispatch',
        executionSource: 'NORMAL',
        inquiryId,
        registrationId: s._id,
        eventId: 'prog-25oct-mega-seminar-2026',
        providerMode: 'META',
        idempotencyKey: `INVOICE_DISPATCH_${inquiryId}`,
        variables: {
          customerName: coupleName,
          registrationId: inquiryId,
          inquiryId,
          invoiceUrl: s.invoice.url,
          documentUrl: s.invoice.url,
          headerDocumentUrl: s.invoice.url,
          invoiceFilename: s.invoice.filename || `EkDujeKeLiye_GST_Invoice_${inquiryId}.pdf`,
          documentFilename: s.invoice.filename || `EkDujeKeLiye_GST_Invoice_${inquiryId}.pdf`
        }
      });

      if (result.success) {
        sentCount++;
        await octDb.collection('submission').updateOne(
          { _id: s._id },
          {
            $set: {
              'invoice.whatsappDispatchedAt': new Date(),
              'invoice.whatsappMessageId': result.providerMessageId,
              'invoice.whatsappStatus': result.status
            }
          }
        ).catch(() => {});
      } else {
        failedCount++;
        console.error(`[Dispatch Fail] ${inquiryId} (+91 ${phone}):`, result.error || result.status);
      }
    } catch (dispErr) {
      failedCount++;
      console.error(`[Dispatch Error] ${inquiryId}:`, dispErr.message);
    }

    // Rate-limiting: ~15 messages/sec (65ms delay)
    await sleep(65);

    if ((i + 1) % 50 === 0 || i + 1 === submissions.length) {
      const elapsedSec = Math.round((Date.now() - startTime) / 1000);
      const rate = elapsedSec > 0 ? ((i + 1) / elapsedSec).toFixed(1) : '0';
      const remaining = submissions.length - (i + 1);
      const estSec = rate > 0 ? Math.round(remaining / rate) : 0;
      console.log(
        `[WhatsApp Invoice Dispatch] Progress: ${i + 1}/${submissions.length} (${(((i + 1) / submissions.length) * 100).toFixed(1)}%) | ` +
        `Sent: ${sentCount} | Failed: ${failedCount} | Skipped: ${skippedCount} | Speed: ${rate}/sec | ETA: ${Math.round(estSec / 60)}m ${estSec % 60}s`
      );
    }
  }

  const totalSec = Math.round((Date.now() - startTime) / 1000);
  console.log('====================================================');
  console.log(`[WhatsApp Invoice Dispatch] COMPLETE in ${Math.round(totalSec / 60)}m ${totalSec % 60}s!`);
  console.log(`[WhatsApp Invoice Dispatch] Total Sent: ${sentCount}`);
  console.log(`[WhatsApp Invoice Dispatch] Failed: ${failedCount}`);
  console.log(`[WhatsApp Invoice Dispatch] Skipped: ${skippedCount}`);
  console.log('====================================================');

  await mongoose.disconnect();
}

run().catch(err => {
  console.error('[WhatsApp Dispatch Fatal Error]:', err);
  process.exit(1);
});
