import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { S3Client, ListObjectsV2Command, ListBucketsCommand } from '@aws-sdk/client-s3';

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

console.log('Listing R2 Buckets...');
const bucketsRes = await s3.send(new ListBucketsCommand({}));
console.log('Buckets:', bucketsRes.Buckets?.map(b => b.Name));

async function listAllKeys(bucket) {
  let keys = [];
  let token = undefined;
  do {
    const res = await s3.send(new ListObjectsV2Command({
      Bucket: bucket,
      ContinuationToken: token
    }));
    if (res.Contents) {
      keys.push(...res.Contents.map(c => ({ key: c.Key, size: c.Size, lastModified: c.LastModified })));
    }
    token = res.NextContinuationToken;
  } while (token);
  return keys;
}

const publicBucket = process.env.R2_PUBLIC_BUCKET || 'edkl-public-media';
const privateBucket = process.env.R2_PRIVATE_BUCKET || 'edkl-private-media';

console.log(`\nFetching objects from ${publicBucket}...`);
const publicObjects = await listAllKeys(publicBucket);
console.log(`Total objects in ${publicBucket}: ${publicObjects.length}`);

console.log(`\nFetching objects from ${privateBucket}...`);
const privateObjects = await listAllKeys(privateBucket);
console.log(`Total objects in ${privateBucket}: ${privateObjects.length}`);

// Sample keys from both buckets
console.log(`\nSample keys from ${publicBucket} (first 20):`);
publicObjects.slice(0, 20).forEach(o => console.log(`  ${o.key} (${o.size} bytes)`));

console.log(`\nSample keys from ${privateBucket} (first 20):`);
privateObjects.slice(0, 20).forEach(o => console.log(`  ${o.key} (${o.size} bytes)`));

// Save inventory of keys to scratch for rapid analysis
fs.writeFileSync('backend/scripts/audit/r2_public_inventory.json', JSON.stringify(publicObjects, null, 2));
fs.writeFileSync('backend/scripts/audit/r2_private_inventory.json', JSON.stringify(privateObjects, null, 2));
console.log('\nSaved R2 inventories to JSON.');
