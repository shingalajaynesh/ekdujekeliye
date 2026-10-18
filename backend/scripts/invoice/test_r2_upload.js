import fs from 'fs';
import { R2StorageProvider } from '../../src/integrations/r2/r2.provider.js';

async function testR2Upload() {
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  const r2 = new R2StorageProvider();
  console.log('R2 public bucket:', r2.publicBucket);
  console.log('R2 public base URL:', r2.publicBaseUrl);

  const samplePdfPath = 'C:/Users/jayne/Downloads/EkDujeKeLiye_GST_Invoice_Sample.pdf';
  if (!fs.existsSync(samplePdfPath)) {
    throw new Error('Sample PDF not found at ' + samplePdfPath);
  }

  const pdfBuffer = fs.readFileSync(samplePdfPath);
  console.log(`Read sample PDF buffer (${pdfBuffer.length} bytes)`);

  const key = `invoices/test/EkDujeKeLiye_GST_Invoice_Sample.pdf`;
  const uploadRes = await r2.putObject({
    bucket: r2.publicBucket,
    key,
    body: pdfBuffer,
    contentType: 'application/pdf',
    cacheControl: 'public, max-age=31536000, immutable'
  });

  console.log('Upload successful!');
  console.log('Public URL:', uploadRes.publicUrl);

  // Check head
  const head = await r2.headObject({ bucket: r2.publicBucket, key });
  console.log('Head verified:', head.exists, head.contentLength, head.contentType);
}

testR2Upload().catch(console.error);
