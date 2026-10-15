import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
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

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();

const priDb = conn.useDb('ekdujekeliye');
const distinctProgramIds = await priDb.collection('submission').distinct('programId');
console.log('Distinct programId in ekdujekeliye.submission:', distinctProgramIds);

const distinctDates = await priDb.collection('submission').distinct('programDate');
console.log('Distinct programDate in ekdujekeliye.submission:', distinctDates);

const octDb = conn.useDb('ekdujekeliye_oct25');
console.log('Distinct programId in oct25.submission:', await octDb.collection('submission').distinct('programId'));
console.log('Distinct programDate in oct25.submission:', await octDb.collection('submission').distinct('programDate'));

await conn.close();
