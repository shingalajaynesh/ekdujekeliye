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

const skippedIds = [
  'EKDL-HB-0645', 'EKDL-HB-0634', 'EKDL-PL-107', 'EKDL-HB-0477',
  'EKDL-HB-0371', 'EKDL-HB-0348', 'EKDL-BL-076', 'EKDL-PL-060',
  'EKDL-HB-0217', 'EKDL-WH-0133', 'EKDL-HB-0122', 'EKDL-PL-012'
];

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');

const publicBaseUrl = (process.env.R2_PUBLIC_BASE_URL || 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev').replace(/\/$/, '');

const ops = [];
for (const inq of skippedIds) {
  const pubKey = `couplePhotos/${inq}_couple.jpg`;
  const head = await r2Provider.headObject({ bucket: 'edkl-public-media', key: pubKey });
  if (head.exists) {
    const publicUrl = `${publicBaseUrl}/${pubKey}`;
    ops.push({
      updateOne: {
        filter: { inquiryId: inq },
        update: {
          $set: {
            couplePhoto: publicUrl,
            photoThumbnailUrl: publicUrl,
            mediaProvider: 'R2',
            r2Media: {
              status: 'R2_PRIMARY',
              bucket: 'edkl-public-media',
              key: pubKey,
              isPrivate: false,
              thumbKey: pubKey,
              normalKey: pubKey,
              largeKey: pubKey,
              thumbUrl: publicUrl,
              normalUrl: publicUrl,
              largeUrl: publicUrl,
              cloudinaryFallbackUrl: null,
              verifiedAt: new Date()
            }
          }
        }
      }
    });
    console.log(`Verified and prepared public link for ${inq}: ${publicUrl} (${head.contentLength} bytes)`);
  } else {
    console.warn(`Object not found in public bucket: ${pubKey}`);
  }
}

if (ops.length > 0) {
  const res = await octDb.collection('submission').bulkWrite(ops);
  console.log(`Updated ${res.modifiedCount} skipped public records with direct public R2 URLs!`);
}

// Final check on database
const missingCount = await octDb.collection('submission').countDocuments({
  isDeleted: { $ne: true },
  $or: [
    { couplePhoto: null },
    { couplePhoto: '' },
    { couplePhoto: '/sample_couple.png' },
    { couplePhoto: { $regex: 'sample_couple', $options: 'i' } }
  ]
});
const uploadedCount = await octDb.collection('submission').countDocuments({
  isDeleted: { $ne: true },
  couplePhoto: {
    $exists: true,
    $ne: null,
    $nin: ['', '/sample_couple.png'],
    $not: /sample_couple/i
  }
});
const total = await octDb.collection('submission').countDocuments({ isDeleted: { $ne: true } });

console.log(`\n--- FINAL UPDATED STATS ---`);
console.log(`Total active submissions: ${total}`);
console.log(`Uploaded / Restored photos: ${uploadedCount}`);
console.log(`Truly missing photos:       ${missingCount}`);

await conn.close();
