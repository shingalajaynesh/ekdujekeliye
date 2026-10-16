import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { S3Client, ListObjectsV2Command, HeadObjectCommand } from '@aws-sdk/client-s3';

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

console.log('--- 25 OCT DATABASE AUDIT ---');
const total = await octDb.collection('submission').countDocuments({ isDeleted: { $ne: true } });
console.log(`Total active submissions: ${total}`);

// Check photo conditions
const missingQuery = {
  isDeleted: { $ne: true },
  $or: [
    { couplePhoto: null },
    { couplePhoto: '' },
    { couplePhoto: '/sample_couple.png' },
    { couplePhoto: { $regex: 'sample_couple', $options: 'i' } }
  ]
};

const missingCount = await octDb.collection('submission').countDocuments(missingQuery);
console.log(`Missing photos count: ${missingCount}`);

const uploadedQuery = {
  isDeleted: { $ne: true },
  couplePhoto: {
    $exists: true,
    $ne: null,
    $nin: ['', '/sample_couple.png'],
    $not: /sample_couple/i
  }
};
const uploadedCount = await octDb.collection('submission').countDocuments(uploadedQuery);
console.log(`Uploaded photos count: ${uploadedCount}`);
console.log(`Sum check: ${missingCount} + ${uploadedCount} = ${missingCount + uploadedCount} (Total: ${total})`);

// Sample of uploaded couple photos
const uploadedSample = await octDb.collection('submission').find(uploadedQuery).limit(10).toArray();
console.log('\nSample of uploaded photos (first 10):');
uploadedSample.forEach(s => {
  console.log(`  ${s.inquiryId}:`);
  console.log(`    couplePhoto: ${s.couplePhoto}`);
  console.log(`    r2Media: ${JSON.stringify(s.r2Media)}`);
  console.log(`    photoThumbnailUrl: ${s.photoThumbnailUrl}`);
});

// Now fetch all missing submissions
const missingSubs = await octDb.collection('submission').find(missingQuery, {
  projection: {
    inquiryId: 1,
    husbandName: 1,
    wifeName: 1,
    phoneNumber: 1,
    customerToken: 1,
    status: 1,
    couplePhoto: 1,
    r2Media: 1,
    createdAt: 1
  }
}).toArray();

console.log(`\nFetched ${missingSubs.length} missing photo records.`);
// Save missing inquiryIds list
fs.writeFileSync('backend/scripts/audit/oct25_missing_subs.json', JSON.stringify(missingSubs, null, 2));

await conn.close();
