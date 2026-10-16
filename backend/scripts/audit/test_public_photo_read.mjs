import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { r2Provider } from '../../src/integrations/r2/r2.provider.js';

// Load .env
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

const key = 'couplePhotos/EKDL-HB-0703_couple.jpg';
console.log('Checking head of public object:', key);
const head = await r2Provider.headObject({ bucket: 'edkl-public-media', key });
console.log('Exists:', head.exists, 'size:', head.contentLength, 'type:', head.contentType);

if (head.exists) {
  const buf = await r2Provider.getObjectBuffer({ bucket: 'edkl-public-media', key });
  console.log('Fetched buffer length:', buf.length);

  // Test sharp conversion
  const thumbBuf = await sharp(buf).resize({ width: 240, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  console.log('Generated thumb WebP:', thumbBuf.length, 'bytes');
}
