import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import util from 'util';
import mongoose from 'mongoose';
import QRCode from '../../../frontend/node_modules/qrcode/lib/index.js';
import { R2StorageProvider } from '../../src/integrations/r2/r2.provider.js';
import { buildInvoiceHtml } from './invoice_builder.js';

const execAsync = util.promisify(exec);

// Invariant: The 21 Team 100 registrations are permanently excluded
export const TEAM100_EXCLUDED_INQUIRY_IDS = new Set([
  'EKDL-HB-0512', 'EKDL-HB-0515', 'EKDL-HB-0517', 'EKDL-HB-0518',
  'EKDL-HB-0519', 'EKDL-HB-0524', 'EKDL-HB-0525', 'EKDL-HB-0528',
  'EKDL-HB-0530', 'EKDL-HB-0531', 'EKDL-HB-0532', 'EKDL-HB-0533',
  'EKDL-HB-0534', 'EKDL-HB-0535', 'EKDL-HB-0539', 'EKDL-HB-0576',
  'EKDL-HB-0786', 'EKDL-HB-0804', 'EKDL-HB-0821', 'EKDL-HB-0824',
  'EKDL-HB-0825'
]);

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

async function run() {
  const args = process.argv.slice(2);
  let limitArg = 0;
  for (const arg of args) {
    if (arg.startsWith('--limit=')) {
      limitArg = parseInt(arg.split('=')[1], 10);
    }
  }

  console.log('====================================================');
  console.log('[Invoice Batch] Starting Batch GST Invoice Generator');
  console.log(`[Invoice Batch] Limit: ${limitArg > 0 ? limitArg : 'ALL (1425)'}`);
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

  // Pre-load static assets once in memory
  const ekLogoPath = path.resolve('../frontend/public/logo.png');
  const manasLogoPath = 'C:/Users/jayne/Downloads/MANAS NEW LOGO.png';
  const ekLogoBase64 = fs.existsSync(ekLogoPath) ? fs.readFileSync(ekLogoPath).toString('base64') : '';
  const manasLogoBase64 = fs.existsSync(manasLogoPath) ? fs.readFileSync(manasLogoPath).toString('base64') : '';

  // Setup storage directories
  const dataDir = path.resolve('data/invoices');
  const scratchDir = path.resolve('data/invoices_temp');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(scratchDir, { recursive: true });

  const r2 = new R2StorageProvider();
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

  // Query eligible registrations
  const query = {
    status: 'approved',
    'payment.status': 'captured',
    inquiryId: { $nin: Array.from(TEAM100_EXCLUDED_INQUIRY_IDS) }
  };

  let cursor = octDb.collection('submission').find(query).sort({ inquiryId: 1 });
  if (limitArg > 0) {
    cursor = cursor.limit(limitArg);
  }

  const submissions = await cursor.toArray();
  console.log(`[Invoice Batch] Fetched ${submissions.length} eligible submissions to process.`);

  let processedCount = 0;
  let skippedCount = 0;
  let successCount = 0;
  let errorCount = 0;
  const startTime = Date.now();

  // Concurrency pool runner
  const CONCURRENCY = 6;
  let queueIndex = 0;

  async function worker(workerId) {
    while (queueIndex < submissions.length) {
      const idx = queueIndex++;
      const s = submissions[idx];
      const inquiryId = s.inquiryId;

      try {
        const cleanId = String(inquiryId || '').replace(/[^0-9]/g, '') || '0001';
        const invoiceNo = `EDKL/2026-27/${cleanId.padStart(4, '0')}`;
        const pdfFileName = `EkDujeKeLiye_GST_Invoice_${inquiryId}.pdf`;
        const localPdfPath = path.join(dataDir, pdfFileName);
        const r2Key = `invoices/${pdfFileName}`;

        // Check if already uploaded and recorded in DB (idempotent)
        if (s.invoice?.url && fs.existsSync(localPdfPath)) {
          skippedCount++;
          processedCount++;
          if (processedCount % 50 === 0 || processedCount === submissions.length) {
            logProgress();
          }
          continue;
        }

        // 1. Generate QR Code Data URL
        const qrData = `https://ekdujekeliye.com/p/${s.customerToken || inquiryId}`;
        const qrBase64 = await QRCode.toDataURL(qrData, { margin: 1, width: 110, color: { dark: '#000000', light: '#ffffff' } });

        // 2. Build Clean Corporate HTML
        const html = buildInvoiceHtml(s, { ekLogoBase64, manasLogoBase64, qrBase64 });
        const tempHtmlPath = path.join(scratchDir, `temp_${workerId}_${inquiryId}.html`);
        fs.writeFileSync(tempHtmlPath, html, 'utf-8');

        // 3. Compile PDF via Headless Edge
        const cmd = `"${edgePath}" --headless --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${localPdfPath}" --no-margins --print-to-pdf-no-header "${tempHtmlPath}"`;
        await execAsync(cmd);

        // Clean temp HTML
        if (fs.existsSync(tempHtmlPath)) {
          fs.unlinkSync(tempHtmlPath);
        }

        // 4. Upload PDF Buffer to Cloudflare R2
        const pdfBuffer = fs.readFileSync(localPdfPath);
        const uploadRes = await r2.putObject({
          bucket: r2.publicBucket,
          key: r2Key,
          body: pdfBuffer,
          contentType: 'application/pdf',
          cacheControl: 'public, max-age=31536000, immutable'
        });

        // 5. Update submission record in MongoDB
        const totalAmount = Math.max(Number(s.zonePrice || 0), Number(s.payment?.amount || 0)) || 999;
        const gst = calculateGstInclusive(totalAmount);

        await octDb.collection('submission').updateOne(
          { _id: s._id },
          {
            $set: {
              'invoice.number': invoiceNo,
              'invoice.url': uploadRes.publicUrl,
              'invoice.r2Key': r2Key,
              'invoice.filename': pdfFileName,
              'invoice.generatedAt': new Date(),
              'invoice.taxableAmount': Number(gst.taxable),
              'invoice.cgst': Number(gst.cgst),
              'invoice.sgst': Number(gst.sgst),
              'invoice.totalTax': Number(gst.totalTax),
              'invoice.grossAmount': Number(gst.gross)
            }
          }
        );

        successCount++;
      } catch (itemErr) {
        errorCount++;
        console.error(`[Worker ${workerId}] Error processing ${inquiryId}:`, itemErr.message);
      } finally {
        processedCount++;
        if (processedCount % 25 === 0 || processedCount === submissions.length) {
          logProgress();
        }
      }
    }
  }

  function logProgress() {
    const elapsedSec = Math.round((Date.now() - startTime) / 1000);
    const rate = elapsedSec > 0 ? (processedCount / elapsedSec).toFixed(1) : '0';
    const remaining = submissions.length - processedCount;
    const estSec = rate > 0 ? Math.round(remaining / rate) : 0;
    console.log(
      `[Invoice Batch] Progress: ${processedCount}/${submissions.length} (${((processedCount / submissions.length) * 100).toFixed(1)}%) | ` +
      `Success: ${successCount} | Skipped: ${skippedCount} | Errors: ${errorCount} | Speed: ${rate}/sec | ETA: ${Math.round(estSec / 60)}m ${estSec % 60}s`
    );
  }

  console.log(`[Invoice Batch] Launching ${CONCURRENCY} concurrent Edge workers...`);
  const workers = Array.from({ length: CONCURRENCY }, (_, i) => worker(i + 1));
  await Promise.all(workers);

  const totalSec = Math.round((Date.now() - startTime) / 1000);
  console.log('====================================================');
  console.log(`[Invoice Batch] COMPLETE in ${Math.round(totalSec / 60)}m ${totalSec % 60}s!`);
  console.log(`[Invoice Batch] Total Processed: ${processedCount}`);
  console.log(`[Invoice Batch] Generated & Uploaded: ${successCount}`);
  console.log(`[Invoice Batch] Previously Cached: ${skippedCount}`);
  console.log(`[Invoice Batch] Errors: ${errorCount}`);
  console.log('====================================================');

  await mongoose.disconnect();
}

run().catch(err => {
  console.error('[Invoice Batch Fatal Error]:', err);
  process.exit(1);
});
