import fs from 'fs';
import mongoose from 'mongoose';
import { dispatchTemplateMessage } from '../../src/integrations/whatsapp/whatsapp.service.js';

async function main() {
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
  const s = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-WH-0280' });

  const phone = s.phoneNumber || '9924418177';
  const coupleName = `${s.husbandName || ''} & ${s.wifeName || ''}`.trim();
  const inquiryId = s.inquiryId;

  // Cache-busted URL with unique revision filename & timestamp query
  const timestamp = Date.now();
  const pdfFileName = `EkDujeKeLiye_GST_Invoice_${inquiryId}_REVISED.pdf`;
  const pdfUrl = `https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/invoices/${pdfFileName}?ts=${timestamp}`;

  console.log(`Dispatching REVISED invoice for ${coupleName} (${inquiryId}) to +91 ${phone}...`);
  console.log(`Document URL : ${pdfUrl}`);
  console.log(`Filename     : ${pdfFileName}`);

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
      invoiceFilename: pdfFileName,
      documentFilename: pdfFileName
    }
  });

  console.log('Dispatch Result:');
  console.log(JSON.stringify(dispatchRes, null, 2));

  if (dispatchRes.success) {
    await octDb.collection('submission').updateOne(
      { _id: s._id },
      {
        $set: {
          'invoice.url': `https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/invoices/${pdfFileName}`,
          'invoice.filename': pdfFileName,
          'invoice.whatsappDispatchedAt': new Date(),
          'invoice.whatsappMessageId': dispatchRes.providerMessageId,
          'invoice.whatsappStatus': 'SENT'
        }
      }
    );
    console.log('✓ Successfully updated MongoDB submission with revised invoice URL & WhatsApp message ID!');
  }

  await mongoose.disconnect();
}

main().catch(console.error);
