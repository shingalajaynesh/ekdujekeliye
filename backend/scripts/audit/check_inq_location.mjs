import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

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
const priDb = conn.useDb('ekdujekeliye');
const octDb = conn.useDb('ekdujekeliye_oct25');

const inq = 'EKDL-HB-0727';
const inPri = await priDb.collection('submission').findOne({ inquiryId: inq });
console.log('In primary db:', inPri ? {
  couplePhoto: inPri.couplePhoto,
  r2Media: inPri.r2Media,
  mediaProvider: inPri.mediaProvider
} : 'NOT FOUND IN PRI DB');

const inOct = await octDb.collection('submission').findOne({ inquiryId: inq });
console.log('In oct db:', inOct ? {
  couplePhoto: inOct.couplePhoto,
  r2Media: inOct.r2Media,
  mediaProvider: inOct.mediaProvider
} : 'NOT FOUND IN OCT DB');

// Also check media_archives or upload_sessions
const arch = await priDb.collection('media_archives').findOne({ registrationId: inq });
console.log('Media archive:', arch);

const octArch = await octDb.collection('media_archives').findOne({ registrationId: inq });
console.log('Oct Media archive:', octArch);

await conn.close();
