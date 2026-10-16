/**
 * RESTORE AND ASSOCIATE 25 OCT COUPLE PHOTOS FROM R2
 *
 * 1. Converts 47 public photos to private WebP variants (thumb, normal, large) in edkl-private-media.
 * 2. Links all 1,068 verified R2 couple photos to their respective registrations in ekdujekeliye_oct25.
 * 3. Re-audits database photo stats and verifies retrieval.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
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
console.log('Connecting to MongoDB...');
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
console.log(`Connected to database: ${octDb.name}`);

// Load match report
const reportPath = 'backend/scripts/audit/oct25_photo_matches.json';
if (!fs.existsSync(reportPath)) {
  console.error(`Report file not found: ${reportPath}`);
  await conn.close();
  process.exit(1);
}

const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const matches = report.matches;
console.log(`Loaded ${matches.length} matches to restore.\n`);

const privateObjects = JSON.parse(fs.readFileSync('backend/scripts/audit/r2_private_reg_objects.json', 'utf8'));

// Build lookup: inquiryId -> private keys
const privateLookup = new Map();
for (const obj of privateObjects) {
  const match = obj.key.match(/registrations\/([^/]+)\/couple\//);
  if (match) {
    const inq = match[1].toUpperCase();
    if (!privateLookup.has(inq)) privateLookup.set(inq, []);
    privateLookup.get(inq).push(obj);
  }
}

// Phase 1: Process public couple photos (47 records) into private variants
const publicOnlyMatches = matches.filter(m => (!m.privateKeys || m.privateKeys.length === 0) && m.publicKeys?.length > 0);
console.log(`Phase 1: Ingesting ${publicOnlyMatches.length} public couple photos into private R2 WebP variants...`);

let publicIngestedCount = 0;
for (const m of publicOnlyMatches) {
  const inquiryId = m.inquiryId;
  const pubKey = m.publicKeys[0];
  try {
    const origBuffer = await r2Provider.getObjectBuffer({ bucket: 'edkl-public-media', key: pubKey });
    
    // Generate WebP variants
    const [thumbBuffer, normalBuffer, largeBuffer] = await Promise.all([
      sharp(origBuffer)
        .resize({ width: 240, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer(),
      sharp(origBuffer)
        .resize({ width: 720, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer(),
      sharp(origBuffer)
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer()
    ]);

    const opaqueMediaId = crypto.randomBytes(16).toString('hex');
    const basePath = `prod/events/EK01/registrations/${inquiryId}/couple/${opaqueMediaId}`;
    const thumbKey = `${basePath}/thumb.webp`;
    const normalKey = `${basePath}/normal.webp`;
    const largeKey = `${basePath}/large.webp`;

    await Promise.all([
      r2Provider.putObject({
        bucket: 'edkl-private-media',
        key: thumbKey,
        body: thumbBuffer,
        contentType: 'image/webp'
      }),
      r2Provider.putObject({
        bucket: 'edkl-private-media',
        key: normalKey,
        body: normalBuffer,
        contentType: 'image/webp'
      }),
      r2Provider.putObject({
        bucket: 'edkl-private-media',
        key: largeKey,
        body: largeBuffer,
        contentType: 'image/webp'
      })
    ]);

    // Update lookup
    privateLookup.set(inquiryId.toUpperCase(), [
      { key: thumbKey },
      { key: normalKey },
      { key: largeKey }
    ]);

    publicIngestedCount++;
    if (publicIngestedCount % 10 === 0 || publicIngestedCount === publicOnlyMatches.length) {
      console.log(`  Ingested ${publicIngestedCount}/${publicOnlyMatches.length} public photos into private R2.`);
    }
  } catch (err) {
    console.error(`  Error ingesting public photo for ${inquiryId}:`, err.message);
  }
}

console.log(`\nPhase 1 Complete. Ingested ${publicIngestedCount} public couple photos.\n`);

// Phase 2: Bulk update ekdujekeliye_oct25.submission
console.log('Phase 2: Updating registrations in ekdujekeliye_oct25.submission...');
const bulkOps = [];
const verifiedNow = new Date();
let preparedCount = 0;

for (const m of matches) {
  const inq = m.inquiryId.toUpperCase();
  const keys = privateLookup.get(inq) || [];
  
  const normalObj = keys.find(k => k.key.endsWith('normal.webp'));
  const thumbObj = keys.find(k => k.key.endsWith('thumb.webp'));
  const largeObj = keys.find(k => k.key.endsWith('large.webp'));

  if (!normalObj) {
    console.warn(`No normal.webp found for ${inq}, skipping.`);
    continue;
  }

  const normalKey = normalObj.key;
  const thumbKey = thumbObj ? thumbObj.key : normalKey;
  const largeKey = largeObj ? largeObj.key : normalKey;

  bulkOps.push({
    updateOne: {
      filter: {
        inquiryId: m.inquiryId,
        $or: [
          { couplePhoto: null },
          { couplePhoto: '' },
          { couplePhoto: '/sample_couple.png' },
          { couplePhoto: { $regex: 'sample_couple', $options: 'i' } }
        ]
      },
      update: {
        $set: {
          couplePhoto: `/api/media/${m.inquiryId}/couple-photo?preset=normal`,
          photoThumbnailUrl: `/api/media/${m.inquiryId}/couple-photo?preset=thumb`,
          mediaProvider: 'R2',
          r2Media: {
            status: 'R2_PRIMARY',
            bucket: 'edkl-private-media',
            key: normalKey,
            isPrivate: true,
            thumbKey: thumbKey,
            normalKey: normalKey,
            largeKey: largeKey,
            thumbUrl: null,
            normalUrl: null,
            largeUrl: null,
            cloudinaryFallbackUrl: null,
            verifiedAt: verifiedNow
          }
        }
      }
    }
  });
  preparedCount++;
}

console.log(`Prepared ${bulkOps.length} bulk update operations.`);

// Execute bulkWrite
const bulkRes = await octDb.collection('submission').bulkWrite(bulkOps, { ordered: false });
console.log(`\nBulkWrite Result:`);
console.log(`  Matched:  ${bulkRes.matchedCount}`);
console.log(`  Modified: ${bulkRes.modifiedCount}`);

// Phase 3: Verification & Auditing
console.log('\n--- POST-RESTORE DATABASE AUDIT ---');
const total = await octDb.collection('submission').countDocuments({ isDeleted: { $ne: true } });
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

console.log(`Total active submissions: ${total}`);
console.log(`Uploaded / Restored photos: ${uploadedCount}`);
console.log(`Remaining missing photos:   ${missingCount}`);
console.log(`Verification sum: ${uploadedCount} + ${missingCount} = ${uploadedCount + missingCount} (matches total: ${uploadedCount + missingCount === total})`);

// Sample check on 5 restored documents
console.log('\nSample of restored registrations:');
const sampleRestored = await octDb.collection('submission').find({
  inquiryId: { $in: ['EKDL-HB-0727', 'EKDL-WH-0392', 'EKDL-HB-0703', 'EKDL-PL-142', 'EKDL-FL-130'] }
}).toArray();

sampleRestored.forEach(d => {
  console.log(`- ${d.inquiryId} (${d.husbandName} & ${d.wifeName}):`);
  console.log(`    couplePhoto: ${d.couplePhoto}`);
  console.log(`    r2Media.status: ${d.r2Media?.status}`);
  console.log(`    r2Media.normalKey: ${d.r2Media?.normalKey}`);
});

await conn.close();
console.log('\nDone.');
