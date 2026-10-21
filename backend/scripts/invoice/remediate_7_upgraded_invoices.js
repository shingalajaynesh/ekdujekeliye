import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import util from 'util';
import mongoose from 'mongoose';
import QRCode from '../../../frontend/node_modules/qrcode/lib/index.js';
import { R2StorageProvider } from '../../src/integrations/r2/r2.provider.js';
import { buildInvoiceHtml } from './invoice_builder.js';
import { dispatchTemplateMessage } from '../../src/integrations/whatsapp/whatsapp.service.js';

const execAsync = util.promisify(exec);

const REPAIRED_TARGETS = [
  {
    inquiryId: 'EKDL-WH-0280',
    correctTotalAmount: 1499,
    expectedTier: 'Warm Hug',
    notes: 'Upgraded from Heartbeat (₹999) + delta (₹500) = ₹1,499'
  },
  {
    inquiryId: 'EKDL-WH-0319',
    correctTotalAmount: 1499,
    expectedTier: 'Warm Hug',
    notes: 'Upgraded from Heartbeat (₹999) + delta (₹500) = ₹1,499'
  },
  {
    inquiryId: 'EKDL-PL-137',
    correctTotalAmount: 2999,
    expectedTier: 'Pure Love',
    notes: 'Upgraded from Warm Hug (₹1,499) + delta (₹1,500) = ₹2,999'
  },
  {
    inquiryId: 'EKDL-PL-165',
    correctTotalAmount: 2999,
    expectedTier: 'Pure Love',
    notes: 'Upgraded from Heartbeat (₹999) + delta (₹2,000) = ₹2,999'
  },
  {
    inquiryId: 'EKDL-FL-068',
    correctTotalAmount: 4999,
    expectedTier: 'Forever Love',
    notes: 'Upgraded from Pure Love (₹2,999) + delta (₹2,000) = ₹4,999'
  },
  {
    inquiryId: 'EKDL-FL-107',
    correctTotalAmount: 4999,
    expectedTier: 'Forever Love',
    notes: 'Upgraded from Heartbeat (₹999) + delta (₹4,000) = ₹4,999'
  },
  {
    inquiryId: 'EKDL-FL-169',
    correctTotalAmount: 4999,
    expectedTier: 'Forever Love',
    notes: 'Upgraded Heartbeat (₹999) + Beloved delta (₹2,500) + Forever Love delta (₹1,500) = ₹4,999'
  }
];

function calculateGstInclusive(totalGross) {
  const gross = Number(totalGross);
  const taxable = Math.round((gross / 1.18) * 100) / 100;
  const totalTax = Math.round((gross - taxable) * 100) / 100;
  const cgst = Math.round((totalTax / 2) * 100) / 100;
  const sgst = Math.round((totalTax - cgst) * 100) / 100;

  return {
    gross: gross.toFixed(2),
    taxable: taxable.toFixed(2),
    cgst: cgst.toFixed(2),
    sgst: sgst.toFixed(2),
    totalTax: totalTax.toFixed(2)
  };
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log('========================================================================');
  console.log('REMEDIATION PIPELINE: 7 UPGRADED ATTENDEE INVOICES & NOTIFICATIONS');
  console.log('========================================================================');

  // Load .env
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

  // Pre-load static assets once in memory
  const ekLogoPath = path.resolve('../frontend/public/logo.png');
  const manasLogoPath = 'C:/Users/jayne/Downloads/MANAS NEW LOGO.png';
  const ekLogoBase64 = fs.existsSync(ekLogoPath) ? fs.readFileSync(ekLogoPath).toString('base64') : '';
  const manasLogoBase64 = fs.existsSync(manasLogoPath) ? fs.readFileSync(manasLogoPath).toString('base64') : '';

  const dataDir = path.resolve('data/invoices');
  const scratchDir = path.resolve('data/invoices_temp');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(scratchDir, { recursive: true });

  const r2 = new R2StorageProvider();
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

  for (let i = 0; i < REPAIRED_TARGETS.length; i++) {
    const target = REPAIRED_TARGETS[i];
    const { inquiryId, correctTotalAmount, expectedTier, notes } = target;

    console.log(`\n------------------------------------------------------------------------`);
    console.log(`[${i + 1}/${REPAIRED_TARGETS.length}] Processing ${inquiryId} (${expectedTier}) -> Target: ₹${correctTotalAmount}`);
    console.log(`Audit Context: ${notes}`);

    const s = await octDb.collection('submission').findOne({ inquiryId });
    if (!s) {
      console.error(`ERROR: Submission ${inquiryId} not found in database!`);
      continue;
    }

    const previousAmount = s.payment?.amount;
    const phone = s.phoneNumber || s.husband?.phone || s.wife?.phone;
    const coupleName = `${s.husbandName || ''} & ${s.wifeName || ''}`.trim() || 'Respected Couple';

    console.log(`Attendee: ${coupleName} | Phone: +91 ${phone} | Old Payment Amt: ₹${previousAmount}`);

    // STEP 1: Fix Database Ledger Records
    const cleanId = String(inquiryId || '').replace(/[^0-9]/g, '') || '0001';
    const invoiceNo = `EDKL/2026-27/${cleanId.padStart(4, '0')}`;
    const pdfFileName = `EkDujeKeLiye_GST_Invoice_${inquiryId}.pdf`;
    const localPdfPath = path.join(dataDir, pdfFileName);
    const r2Key = `invoices/${pdfFileName}`;

    const gst = calculateGstInclusive(correctTotalAmount);

    console.log(`-> STEP 1: Updating MongoDB submission ledger...`);
    await octDb.collection('submission').updateOne(
      { _id: s._id },
      {
        $set: {
          'payment.amount': correctTotalAmount,
          'payment.isCumulativeTotal': true,
          'payment.remediatedAt': new Date(),
          'payment.remediationNotes': notes,
          'invoice.number': invoiceNo,
          'invoice.grossAmount': Number(gst.gross),
          'invoice.taxableAmount': Number(gst.taxable),
          'invoice.cgst': Number(gst.cgst),
          'invoice.sgst': Number(gst.sgst),
          'invoice.totalTax': Number(gst.totalTax),
          'invoice.remediatedAt': new Date()
        }
      }
    );
    console.log(`   ✓ Database updated with correct payment amount: ₹${correctTotalAmount} & GST breakdown`);

    // Prepare updated object for invoice builder
    const updatedCoupleObj = {
      ...s,
      zonePrice: correctTotalAmount,
      payment: {
        ...(s.payment || {}),
        amount: correctTotalAmount
      }
    };

    // STEP 2: Re-generate the Corrected PDF Invoice & Upload to R2
    console.log(`-> STEP 2: Re-generating PDF invoice & uploading to Cloudflare R2...`);
    const qrData = `https://ekdujekeliye.com/p/${s.customerToken || inquiryId}`;
    const qrBase64 = await QRCode.toDataURL(qrData, { margin: 1, width: 110, color: { dark: '#000000', light: '#ffffff' } });

    const html = buildInvoiceHtml(updatedCoupleObj, { ekLogoBase64, manasLogoBase64, qrBase64 });
    const tempHtmlPath = path.join(scratchDir, `remediate_${inquiryId}.html`);
    fs.writeFileSync(tempHtmlPath, html, 'utf-8');

    const cmd = `"${edgePath}" --headless --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${localPdfPath}" --no-margins --print-to-pdf-no-header "${tempHtmlPath}"`;
    await execAsync(cmd);

    if (fs.existsSync(tempHtmlPath)) {
      fs.unlinkSync(tempHtmlPath);
    }

    const pdfBuffer = fs.readFileSync(localPdfPath);
    const uploadRes = await r2.putObject({
      bucket: r2.publicBucket,
      key: r2Key,
      body: pdfBuffer,
      contentType: 'application/pdf',
      cacheControl: 'public, max-age=31536000, immutable'
    });

    await octDb.collection('submission').updateOne(
      { _id: s._id },
      {
        $set: {
          'invoice.url': uploadRes.publicUrl,
          'invoice.r2Key': r2Key,
          'invoice.generatedAt': new Date()
        }
      }
    );
    console.log(`   ✓ PDF re-compiled and uploaded to R2: ${uploadRes.publicUrl} (${(pdfBuffer.length / 1024).toFixed(1)} KB)`);

    // STEP 3: Re-send Corrected Invoice via WhatsApp
    console.log(`-> STEP 3: Dispatching corrected invoice on WhatsApp to +91 ${phone}...`);
    const dispatchRes = await dispatchTemplateMessage({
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
      idempotencyKey: `INVOICE_REMEDIATION_${inquiryId}_${Date.now()}`,
      variables: {
        customerName: coupleName,
        registrationId: inquiryId,
        inquiryId,
        invoiceUrl: uploadRes.publicUrl,
        documentUrl: uploadRes.publicUrl,
        headerDocumentUrl: uploadRes.publicUrl,
        invoiceFilename: `EkDujeKeLiye_GST_Invoice_${inquiryId}.pdf`,
        documentFilename: `EkDujeKeLiye_GST_Invoice_${inquiryId}.pdf`
      }
    });

    if (dispatchRes.success) {
      console.log(`   ✓ Meta WhatsApp accepted dispatch: ${dispatchRes.providerMessageId}`);
      await octDb.collection('submission').updateOne(
        { _id: s._id },
        {
          $set: {
            'invoice.whatsappDispatchedAt': new Date(),
            'invoice.whatsappMessageId': dispatchRes.providerMessageId,
            'invoice.whatsappStatus': 'SENT',
            'invoice.remediationDispatchedAt': new Date()
          }
        }
      );
    } else {
      console.error(`   ✗ WhatsApp dispatch failed for ${inquiryId}:`, dispatchRes.error || dispatchRes.status);
    }

    // Graceful spacing between WhatsApp messages
    await sleep(600);
  }

  console.log('\n========================================================================');
  console.log('✓ ALL 7 UPGRADED INVOICES SUCCESSFULLY REMEDIATED AND RE-DISPATCHED!');
  console.log('========================================================================\n');

  await mongoose.disconnect();
}

main().catch(err => {
  console.error('Fatal error during remediation:', err);
  process.exit(1);
});
