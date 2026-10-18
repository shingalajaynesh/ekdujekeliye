import fs from 'fs';
import mongoose from 'mongoose';
import { dispatchTemplateMessage } from '../../src/integrations/whatsapp/whatsapp.service.js';

async function testDispatch() {
  const targetPhone = process.argv[2] || '918320594829';
  console.log('====================================================');
  console.log(`[Test WhatsApp Dispatch] Target Phone: +${targetPhone}`);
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

  // Find a couple that has invoice generated
  let couple = await octDb.collection('submission').findOne({
    status: 'approved',
    'invoice.url': { $exists: true }
  });

  if (!couple) {
    throw new Error('No couple found with generated invoice!');
  }

  const coupleName = `${couple.husbandName || ''} & ${couple.wifeName || ''}`.trim() || 'Respected Couple';
  console.log(`Using sample couple: ${coupleName} (${couple.inquiryId})`);
  console.log(`Invoice PDF URL: ${couple.invoice.url}`);

  const dispatchResult = await dispatchTemplateMessage({
    recipientPhone: targetPhone,
    templateKey: 'edkl_gst_invoice_pass_reminder_v1',
    templateLanguage: 'gu',
    category: 'UTILITY',
    trigger: 'gst_invoice_dispatch',
    inquiryId: couple.inquiryId,
    registrationId: couple._id,
    eventId: 'prog-25oct-mega-seminar-2026',
    providerMode: 'META',
    variables: {
      customerName: coupleName,
      registrationId: couple.inquiryId,
      inquiryId: couple.inquiryId,
      invoiceUrl: couple.invoice.url,
      documentUrl: couple.invoice.url,
      headerDocumentUrl: couple.invoice.url,
      invoiceFilename: `EkDujeKeLiye_GST_Invoice_${couple.inquiryId}.pdf`,
      documentFilename: `EkDujeKeLiye_GST_Invoice_${couple.inquiryId}.pdf`
    }
  });

  console.log('Dispatch Result:');
  console.log(JSON.stringify(dispatchResult, null, 2));

  await mongoose.disconnect();
}

testDispatch().catch(console.error);
