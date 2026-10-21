import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import util from 'util';
import mongoose from 'mongoose';
import QRCode from '../../../frontend/node_modules/qrcode/lib/index.js';
import { R2StorageProvider } from '../../src/integrations/r2/r2.provider.js';
import { buildInvoiceHtml } from './invoice_builder.js';

const execAsync = util.promisify(exec);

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

  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const r2 = new R2StorageProvider();

  const pdfName = 'EkDujeKeLiye_GST_Invoice_EKDL-WH-0280_REVISED.pdf';
  const localPdf = path.resolve('data/invoices', pdfName);
  const r2Key = 'invoices/' + pdfName;

  const qrData = 'https://ekdujekeliye.com/p/' + (s.customerToken || s.inquiryId);
  const qrBase64 = await QRCode.toDataURL(qrData, { margin: 1, width: 110 });
  const ekLogoPath = path.resolve('../frontend/public/logo.png');
  const manasLogoPath = 'C:/Users/jayne/Downloads/MANAS NEW LOGO.png';
  const ekLogoBase64 = fs.existsSync(ekLogoPath) ? fs.readFileSync(ekLogoPath).toString('base64') : '';
  const manasLogoBase64 = fs.existsSync(manasLogoPath) ? fs.readFileSync(manasLogoPath).toString('base64') : '';

  // Ensure s.payment.amount and zonePrice are 1499
  s.payment = s.payment || {};
  s.payment.amount = 1499;
  s.zonePrice = 1499;

  const html = buildInvoiceHtml(s, { ekLogoBase64, manasLogoBase64, qrBase64 });
  const tempHtml = path.resolve('data/invoices_temp/test_wh0280.html');
  fs.writeFileSync(tempHtml, html, 'utf-8');

  if (fs.existsSync(localPdf)) fs.unlinkSync(localPdf);
  const cmd = `"${edgePath}" --headless --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${localPdf}" --no-margins --print-to-pdf-no-header "${tempHtml}"`;
  await execAsync(cmd);

  const imgPath = 'C:\\Users\\jayne\\.gemini\\antigravity-ide\\brain\\42c442f6-686d-4fdb-8729-22c48497efc0\\scratch\\wh0280_verified.png';
  const imgCmd = `"${edgePath}" --headless --disable-gpu --screenshot="${imgPath}" --window-size=1240,1754 "${tempHtml}"`;
  await execAsync(imgCmd);
  console.log('Screenshot rendered to:', imgPath);

  if (fs.existsSync(tempHtml)) fs.unlinkSync(tempHtml);

  const pdfBuf = fs.readFileSync(localPdf);
  console.log('PDF Compiled, local size:', pdfBuf.length);

  const uploadRes = await r2.putObject({
    bucket: r2.publicBucket,
    key: r2Key,
    body: pdfBuf,
    contentType: 'application/pdf',
    cacheControl: 'no-cache, no-store, must-revalidate'
  });
  console.log('Uploaded to R2:', uploadRes.publicUrl);

  await mongoose.disconnect();
}

main().catch(console.error);
