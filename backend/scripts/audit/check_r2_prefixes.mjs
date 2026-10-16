import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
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

async function listWithPrefix(bucket, prefix, maxTotal = 20000) {
  let keys = [];
  let token = undefined;
  let page = 0;
  do {
    page++;
    const res = await s3.send(new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix,
      ContinuationToken: token
    }));
    if (res.Contents) {
      keys.push(...res.Contents.map(c => ({ key: c.Key, size: c.Size, lastModified: c.LastModified })));
    }
    console.log(`Bucket ${bucket} prefix '${prefix}' page ${page}: fetched ${res.Contents?.length || 0} items (total ${keys.length})`);
    token = res.NextContinuationToken;
    if (keys.length >= maxTotal) break;
  } while (token);
  return keys;
}

console.log('1. Checking edkl-private-media with prefix "prod/events/EK01/registrations/"...');
const privateRegObjects = await listWithPrefix('edkl-private-media', 'prod/events/EK01/registrations/');
console.log(`Total objects in privateRegObjects: ${privateRegObjects.length}`);

console.log('\n2. Checking other prefixes in edkl-private-media (root delimiters):');
const rootPrivateRes = await s3.send(new ListObjectsV2Command({
  Bucket: 'edkl-private-media',
  Delimiter: '/'
}));
console.log('CommonPrefixes in edkl-private-media:', rootPrivateRes.CommonPrefixes?.map(p => p.Prefix));

console.log('\n3. Checking other prefixes in edkl-public-media (root delimiters):');
const rootPublicRes = await s3.send(new ListObjectsV2Command({
  Bucket: 'edkl-public-media',
  Delimiter: '/'
}));
console.log('CommonPrefixes in edkl-public-media:', rootPublicRes.CommonPrefixes?.map(p => p.Prefix));

// Save private keys
fs.writeFileSync('backend/scripts/audit/r2_private_reg_objects.json', JSON.stringify(privateRegObjects, null, 2));
