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
const octDb = conn.useDb('ekdujekeliye_oct25');

const sampleInquiries = ['EKDL-HB-0727', 'EKDL-WH-0392', 'EKDL-HB-0725', 'EKDL-PL-142', 'EKDL-FL-130'];
const docs = await octDb.collection('submission').find({ inquiryId: { $in: sampleInquiries } }).toArray();

for (const doc of docs) {
  console.log(`\n--- Document ${doc.inquiryId} ---`);
  console.log('couplePhoto:', doc.couplePhoto);
  console.log('photoThumbnailUrl:', doc.photoThumbnailUrl);
  console.log('r2Media:', doc.r2Media);
  console.log('mediaProvider:', doc.mediaProvider);
}

await conn.close();
