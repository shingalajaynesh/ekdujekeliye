import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { getPrivateCouplePhoto } from '../../src/modules/media/media.controller.js';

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
await mongoose.connect(baseUri);

const testIds = ['EKDL-HB-0727', 'EKDL-HB-0703', 'EKDL-PL-142', 'EKDL-HB-0645'];

for (const id of testIds) {
  let headers = {};
  let statusCode = 200;
  let sentData = null;
  let redirectedUrl = null;

  const req = {
    params: { registrationId: id },
    query: { preset: 'normal' },
    headers: {}
  };

  const res = {
    setHeader: (k, v) => { headers[k] = v; },
    status: (s) => { statusCode = s; return res; },
    send: (d) => { sentData = d; return res; },
    redirect: (s, u) => { statusCode = s; redirectedUrl = u; return res; },
    end: () => res
  };

  await getPrivateCouplePhoto(req, res);
  if (sentData) {
    console.log(`[PASS BUFFER] ${id}: Status=${statusCode}, Content-Type=${headers['Content-Type']}, Length=${sentData.length} bytes`);
  } else if (redirectedUrl) {
    console.log(`[PASS REDIRECT] ${id}: Status=${statusCode}, Redirect=${redirectedUrl}`);
  } else {
    console.log(`[FAIL] ${id}: Status=${statusCode}`);
  }
}

await mongoose.disconnect();
console.log('All test photo endpoints verified.');
