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

const doc = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-HB-0788' });
console.log('EKDL-HB-0788 complete media fields:');
console.log({
  couplePhoto: doc.couplePhoto,
  photoThumbnailUrl: doc.photoThumbnailUrl,
  r2Media: doc.r2Media,
  mediaProvider: doc.mediaProvider,
  invitationCardUrl: doc.invitationCardUrl,
  invitationHash: doc.invitationHash,
  frameExportStatus: doc.frameExportStatus,
  photoZoom: doc.photoZoom,
  photoOffsetX: doc.photoOffsetX,
  photoOffsetY: doc.photoOffsetY
});

await conn.close();
