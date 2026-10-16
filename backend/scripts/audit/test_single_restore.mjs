import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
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

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');

const inq = 'EKDL-HB-0727';
const thumbKey = 'prod/events/EK01/registrations/EKDL-HB-0727/couple/5ce924fc1c2e7fa2255304db69110ef2/thumb.webp';
const normalKey = 'prod/events/EK01/registrations/EKDL-HB-0727/couple/5ce924fc1c2e7fa2255304db69110ef2/normal.webp';
const largeKey = 'prod/events/EK01/registrations/EKDL-HB-0727/couple/5ce924fc1c2e7fa2255304db69110ef2/large.webp';

// 1. Verify objects exist in R2
const [headThumb, headNormal, headLarge] = await Promise.all([
  r2Provider.headObject({ bucket: 'edkl-private-media', key: thumbKey }),
  r2Provider.headObject({ bucket: 'edkl-private-media', key: normalKey }),
  r2Provider.headObject({ bucket: 'edkl-private-media', key: largeKey })
]);

console.log('R2 Head check for EKDL-HB-0727:');
console.log('  Thumb exists:', headThumb.exists, 'size:', headThumb.contentLength);
console.log('  Normal exists:', headNormal.exists, 'size:', headNormal.contentLength);
console.log('  Large exists:', headLarge.exists, 'size:', headLarge.contentLength);

if (!headThumb.exists || !headNormal.exists || !headLarge.exists) {
  console.error('Keys do not exist in R2! Aborting.');
  await conn.close();
  process.exit(1);
}

// 2. Fetch buffer to confirm readability
const buf = await r2Provider.getObjectBuffer({ bucket: 'edkl-private-media', key: normalKey });
console.log('Successfully fetched buffer from R2, length:', buf.length);

await conn.close();
console.log('Verification passed successfully.');
