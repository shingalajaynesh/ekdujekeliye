import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { S3Client, ListObjectsV2Command } from '@aws-sdk/client-s3';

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

const s3 = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
  }
});

async function listAllWithPrefix(bucket, prefix) {
  let keys = [];
  let token = undefined;
  do {
    const res = await s3.send(new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix,
      ContinuationToken: token
    }));
    if (res.Contents) {
      keys.push(...res.Contents.map(c => ({ key: c.Key, size: c.Size, lastModified: c.LastModified })));
    }
    token = res.NextContinuationToken;
  } while (token);
  return keys;
}

// 1. Load private reg objects already saved
const privateRegObjects = JSON.parse(fs.readFileSync('backend/scripts/audit/r2_private_reg_objects.json', 'utf8'));
console.log(`Loaded ${privateRegObjects.length} private reg objects.`);

// 2. Fetch public couplePhotos
console.log('Fetching edkl-public-media couplePhotos/...');
const publicCouplePhotos = await listAllWithPrefix('edkl-public-media', 'couplePhotos/');
console.log(`Loaded ${publicCouplePhotos.length} public couplePhotos.`);

// 3. Fetch public prod/
console.log('Fetching edkl-public-media prod/...');
const publicProd = await listAllWithPrefix('edkl-public-media', 'prod/');
console.log(`Loaded ${publicProd.length} public prod objects.`);

// 4. Load missing 25 Oct registrations
const missingSubs = JSON.parse(fs.readFileSync('backend/scripts/audit/oct25_missing_subs.json', 'utf8'));
console.log(`Loaded ${missingSubs.length} missing 25 Oct submissions.`);

// Build index of private keys by inquiryId
// Key pattern: prod/events/EK01/registrations/{inquiryId}/couple/{hash}/normal.webp etc.
const privateMap = new Map(); // inquiryId -> array of keys
for (const obj of privateRegObjects) {
  // Regex to extract inquiryId
  // prod/events/[^/]+/registrations/([^/]+)/...
  const match = obj.key.match(/registrations\/([^/]+)\/couple\//);
  if (match) {
    const inq = match[1].toUpperCase();
    if (!privateMap.has(inq)) privateMap.set(inq, []);
    privateMap.get(inq).push(obj);
  }
}
console.log(`Indexed ${privateMap.size} unique inquiryIds with couple photos in edkl-private-media.`);

// Build index of public couplePhotos by inquiryId
const publicMap = new Map(); // inquiryId -> array of keys
for (const obj of publicCouplePhotos) {
  // couplePhotos/{inquiryId}_couple.jpg or similar
  const match = obj.key.match(/couplePhotos\/([^_/]+)/);
  if (match) {
    const inq = match[1].toUpperCase();
    if (!publicMap.has(inq)) publicMap.set(inq, []);
    publicMap.get(inq).push(obj);
  }
}
console.log(`Indexed ${publicMap.size} unique inquiryIds with couple photos in edkl-public-media/couplePhotos.`);

// Also check publicProd
const publicProdMap = new Map();
for (const obj of publicProd) {
  const match = obj.key.match(/registrations\/([^/]+)\/couple\//);
  if (match) {
    const inq = match[1].toUpperCase();
    if (!publicProdMap.has(inq)) publicProdMap.set(inq, []);
    publicProdMap.get(inq).push(obj);
  }
}
console.log(`Indexed ${publicProdMap.size} unique inquiryIds in edkl-public-media/prod.`);

// Cross-reference with missing 25 Oct submissions!
const matches = [];
const stillMissing = [];

for (const sub of missingSubs) {
  const inq = sub.inquiryId.toUpperCase();
  const priv = privateMap.get(inq);
  const pub = publicMap.get(inq);
  const pubProd = publicProdMap.get(inq);

  if (priv || pub || pubProd) {
    matches.push({
      inquiryId: sub.inquiryId,
      husbandName: sub.husbandName,
      wifeName: sub.wifeName,
      privateKeys: priv ? priv.map(p => p.key) : [],
      publicKeys: pub ? pub.map(p => p.key) : [],
      publicProdKeys: pubProd ? pubProd.map(p => p.key) : []
    });
  } else {
    stillMissing.push(sub.inquiryId);
  }
}

console.log(`\n========================================`);
console.log(`MATCH RESULTS FOR 25 OCT MISSING PHOTOS:`);
console.log(`Total checked: ${missingSubs.length}`);
console.log(`Found in R2: ${matches.length}`);
console.log(`Still genuinely missing in R2: ${stillMissing.length}`);
console.log(`========================================\n`);

if (matches.length > 0) {
  console.log(`First 10 matches:`);
  matches.slice(0, 10).forEach(m => {
    console.log(`- ${m.inquiryId} (${m.husbandName} & ${m.wifeName}):`);
    if (m.privateKeys.length) console.log(`    Private R2: ${m.privateKeys.join(', ')}`);
    if (m.publicKeys.length) console.log(`    Public R2: ${m.publicKeys.join(', ')}`);
    if (m.publicProdKeys.length) console.log(`    Public Prod: ${m.publicProdKeys.join(', ')}`);
  });
}

// Let's also check if any match by phone number or substring!
// Check if stillMissing tokens can be matched by numeric suffix or phone
const missingPhoneMap = new Map();
for (const sub of missingSubs) {
  if (sub.phoneNumber) missingPhoneMap.set(sub.phoneNumber.replace(/\D/g, '').slice(-10), sub.inquiryId);
}

// Save detailed report
fs.writeFileSync('backend/scripts/audit/oct25_photo_matches.json', JSON.stringify({
  totalMissingInDb: missingSubs.length,
  foundInR2Count: matches.length,
  genuinelyMissingCount: stillMissing.length,
  matches,
  stillMissing
}, null, 2));

console.log('\nWrote oct25_photo_matches.json.');
