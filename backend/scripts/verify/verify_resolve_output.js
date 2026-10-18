import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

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

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  await mongoose.connect(uri);

  const { resolveTrackingCode } = await import('../../src/modules/tracking/tracking.controller.js');
  const req = { query: { code: 'JAYDEEP' } };
  const res = {
    status: (s) => ({ json: (d) => console.log('STATUS', s, d) }),
    json: (d) => console.log('RESULT:\n', JSON.stringify(d, null, 2))
  };

  await resolveTrackingCode(req, res);
  await mongoose.disconnect();
}

run().catch(console.error);
