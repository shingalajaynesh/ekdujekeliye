import fs from 'fs';
import path from 'path';
import https from 'https';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { NodeHttpHandler } from '@smithy/node-http-handler';

// Read .env directly
const envContent = fs.readFileSync(path.resolve('.env'), 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
});

const R2_ENDPOINT = env.R2_ENDPOINT || (env.R2_ACCOUNT_ID ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : '');
const R2_PUBLIC_BUCKET = env.R2_PUBLIC_BUCKET || 'edkl-public-media';
const R2_PUBLIC_BASE_URL = (env.R2_PUBLIC_BASE_URL || 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev').replace(/\/$/, '');

const httpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 64,
  timeout: 120000
});

const client = new S3Client({
  region: 'auto',
  endpoint: R2_ENDPOINT,
  forcePathStyle: true,
  requestHandler: new NodeHttpHandler({
    httpsAgent,
    connectionTimeout: 10000,
    requestTimeout: 60000
  }),
  credentials: {
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY
  }
});

async function uploadSponsorshipVideoToR2() {
  const localVideoPath = 'C:/Users/jayne/Downloads/ekduje_sponsorship_hq.mp4';
  console.log(`Reading local video from: ${localVideoPath}`);

  if (!fs.existsSync(localVideoPath)) {
    throw new Error(`Local video not found: ${localVideoPath}`);
  }

  const buf = fs.readFileSync(localVideoPath);
  console.log(`Video size: ${(buf.length / (1024 * 1024)).toFixed(2)} MB (${buf.length} bytes)`);

  const key = 'campaigns/ekduje-sponsorship-pro-25oct.mp4';
  console.log(`Uploading to R2 public bucket [${R2_PUBLIC_BUCKET}] with key [${key}]...`);

  const cmd = new PutObjectCommand({
    Bucket: R2_PUBLIC_BUCKET,
    Key: key,
    Body: buf,
    ContentType: 'video/mp4',
    CacheControl: 'public, max-age=31536000, immutable'
  });

  await client.send(cmd);
  const publicUrl = `${R2_PUBLIC_BASE_URL}/${key}`;
  console.log('✓ Upload complete! Public URL:');
  console.log(publicUrl);
  return publicUrl;
}

uploadSponsorshipVideoToR2().catch(err => {
  console.error('Upload failed:', err);
  process.exit(1);
});
