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

const REMAINING_TARGETS = [
  {
    inquiryId: 'EKDL-WH-0319',
    correctTotalAmount: 1499,
    expectedTier: 'Warm Hug'
  },
  {
    inquiryId: 'EKDL-PL-137',
    correctTotalAmount: 2999,
    expectedTier: 'Pure Love'
  },
  {
    inquiryId: 'EKDL-PL-165',
    correctTotalAmount: 2999,
    expectedTier: 'Pure Love'
  },
  {
    inquiryId: 'EKDL-FL-068',
    correctTotalAmount: 4999,
    expectedTier: 'Forever Love'
  },
  {
    inquiryId: 'EKDL-FL-107',
    correctTotalAmount: 4999,
    expectedTier: 'Forever Love'
  },
  {
    inquiryId: 'EKDL-FL-169',
    correctTotalAmount: 4999,
    expectedTier: 'Forever Love'
  }
];

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log('Dispatching cache-busted REVISED invoices for the other 6 upgraded attendees...');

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

  const ekLogoPath = path.resolve('../frontend/public/logo.png');
  const manasLogoPath = 'C:/Users/jayne/Downloads/MANAS NEW LOGO.png';
  const ekLogoBase64 = fs.existsSync(ekLogoPath) ? fs.readFileSync(ekLogoPath).toString('base64') : '';
  const manasLogoBase64 = fs.existsSync(manasLogoPath) ? fs.readFileSync(manasLogoPath).toString('base64') : '';

  const dataDir = path.resolve('data/invoices');
  const scratchDir = path.resolve('data/invoices_temp');
  const r2 = new R2StorageProvider();
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

  for (const t of REMAINING_TARGETS) {
    const { inquiryId, correctTotalAmount, expectedTier } = t;
    console.log(`\nProcessing ${inquiryId} (${expectedTier}) -> ₹${correctTotalAmount}...`);

    const s = await octDb.collection('submission').findOne({ inquiryId });
    if (!s) {
      console.error(`Submission ${inquiryId} not found!`);
      continue;
    }

    const phone = s.phoneNumber || s.husband?.phone || s.wife?.phone;
    const coupleName = `${s.husbandName || ''} & ${s.wifeName || ''}`.trim() || 'Respected Couple';

    const pdfName = `EkDujeKeLiye_GST_Invoice_${inquiryId}_REVISED.pdf`;
    const localPdf = path.resolve(dataDir, pdfName);
    const r2Key = `invoices/${pdfName}`;
    const timestamp = Date.now();
    const pdfUrl = `https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/${r2Key}?ts=${timestamp}`;

    const qrData = 'https://ekdujekeliye.com/p/' + (s.customerToken || s.inquiryId);
    const qrBase64 = await QRCode.toDataURL(qrData, { margin: 1, width: 110 });

    s.payment = s.payment || {};
    s.payment.amount = correctTotalAmount;
    s.zonePrice = correctTotalAmount;

    const html = buildInvoiceHtml(s, { ekLogoBase64, manasLogoBase64, qrBase64 });
    const tempHtml = path.resolve(scratchDir, `revised_${inquiryId}.html`);
    fs.writeFileSync(tempHtml, html, 'utf-8');

    if (fs.existsSync(localPdf)) fs.unlinkSync(localPdf);
    const cmd = `"${edgePath}" --headless --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${localPdf}" --no-margins --print-to-pdf-no-header "${tempHtml}"`;
    await execAsync(cmd);
    if (fs.existsSync(tempHtml)) fs.unlinkSync(tempHtml);

    const pdfBuf = fs.readFileSync(localPdf);
    await r2.putObject({
      bucket: r2.publicBucket,
      key: r2Key,
      body: pdfBuf,
      contentType: 'application/pdf',
      cacheControl: 'no-cache, no-store, must-revalidate'
    });

    console.log(`✓ Compiled and uploaded to R2: ${pdfUrl} (${pdfBuf.length} bytes)`);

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
      idempotencyKey: `REVISED_DISPATCH_${inquiryId}_${timestamp}`,
      variables: {
        customerName: coupleName,
        registrationId: inquiryId,
        inquiryId,
        invoiceUrl: pdfUrl,
        documentUrl: pdfUrl,
        headerDocumentUrl: pdfUrl,
        invoiceFilename: pdfName,
        documentFilename: pdfName
      }
    });

    if (dispatchRes.success) {
      console.log(`✓ Meta accepted for +91 ${phone}: ${dispatchRes.providerMessageId}`);
      await octDb.collection('submission').updateOne(
        { _id: s._id },
        {
          $set: {
            'invoice.url': `https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/${r2Key}`,
            'invoice.filename': pdfName,
            'invoice.whatsappDispatchedAt': new Date(),
            'invoice.whatsappMessageId': dispatchRes.providerMessageId,
            'invoice.whatsappStatus': 'SENT'
          }
        }
      );
    } else {
      console.error(`✗ Meta dispatch failed for ${inquiryId}:`, dispatchRes.error);
    }

    await sleep(600);
  }

  console.log('\n✓ All remaining revised invoices compiled and delivered!');
  await mongoose.disconnect();
}

main().catch(console.error);
