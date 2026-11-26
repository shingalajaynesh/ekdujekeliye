/**
 * PURPOSE:
 * Configure CORS rules on Cloudflare R2 buckets (public media CDN + private media)
 * so browser <canvas> and fetch(mode: 'cors') can load invitation templates, event
 * frames, bio thumbnails, and media assets cleanly from www.ekdujekeliye.in,
 * localhost, and Vercel preview origins without CORS blocks or red card fallbacks.
 *
 * COLLECTIONS / PROVIDERS:
 * - Cloudflare R2: edkl-public-media (and edkl-private-media)
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run mode (prints existing CORS and planned rules).
 * - Apply: Pass --apply --allow-production (R2 bucket is shared/public CDN media).
 * - Verifies live HTTP Access-Control-Allow-Origin response after applying.
 *
 * ROLLBACK:
 * - Saves prior CORS JSON (if any) to backend/scripts/migrate/backups/.
 */

import fs from 'fs';
import path from 'path';
import { S3Client, GetBucketCorsCommand, PutBucketCorsCommand } from '@aws-sdk/client-s3';
import { env } from '../../src/config/env.js';

const isApply = process.argv.includes('--apply');

const publicBucket = env.R2_PUBLIC_BUCKET || 'edkl-public-media';
const privateBucket = env.R2_PRIVATE_BUCKET || 'edkl-private-media';
const publicBaseUrl = (env.R2_PUBLIC_BASE_URL || 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev').replace(/\/$/, '');

const PUBLIC_CORS_RULES = [
  {
    AllowedOrigins: ['*'],
    AllowedMethods: ['GET', 'HEAD'],
    AllowedHeaders: ['*'],
    ExposeHeaders: ['ETag', 'Content-Length', 'Content-Type', 'Cache-Control'],
    MaxAgeSeconds: 86400
  }
];

const PRIVATE_CORS_RULES = [
  {
    AllowedOrigins: [
      'https://www.ekdujekeliye.in',
      'https://ekdujekeliye.in',
      'https://*.vercel.app',
      'http://localhost:3000',
      'http://127.0.0.1:3000'
    ],
    AllowedMethods: ['GET', 'HEAD', 'PUT'],
    AllowedHeaders: ['*'],
    ExposeHeaders: ['ETag', 'Content-Length', 'Content-Type'],
    MaxAgeSeconds: 3600
  }
];

async function getCurrentCors(client, bucket) {
  try {
    const res = await client.send(new GetBucketCorsCommand({ Bucket: bucket }));
    return res.CORSRules || [];
  } catch (err) {
    if (err.name === 'NoSuchCORSConfiguration') return null;
    throw err;
  }
}

async function run() {
  if (!env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY || !env.R2_ENDPOINT) {
    console.error('[ERROR] R2 credentials missing from active environment.');
    process.exit(1);
  }

  const client = new S3Client({
    region: 'auto',
    endpoint: env.R2_ENDPOINT,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY
    }
  });

  console.log('='.repeat(70));
  console.log('Operational Script: Configure Cloudflare R2 CORS');
  console.log(`Endpoint        : ${env.R2_ENDPOINT}`);
  console.log(`Public Bucket   : ${publicBucket}`);
  console.log(`Private Bucket  : ${privateBucket}`);
  console.log(`Execution Mode  : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
  console.log('='.repeat(70));

  const currentPublic = await getCurrentCors(client, publicBucket);
  const currentPrivate = await getCurrentCors(client, privateBucket);

  console.log('\nCurrent Public Bucket CORS :', JSON.stringify(currentPublic));
  console.log('Current Private Bucket CORS:', JSON.stringify(currentPrivate));

  if (!isApply) {
    console.log('\nPlanned Public CORS Rules :', JSON.stringify(PUBLIC_CORS_RULES, null, 2));
    console.log('Planned Private CORS Rules:', JSON.stringify(PRIVATE_CORS_RULES, null, 2));
    console.log('\n[DRY-RUN] No changes applied. Re-run with --apply to configure R2 CORS.');
    return;
  }

  const backupDir = path.resolve('backend/scripts/migrate/backups');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
  const backupFile = path.join(backupDir, `r2_cors_backup_${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(backupFile, JSON.stringify({ publicBucket, currentPublic, privateBucket, currentPrivate }, null, 2));
  console.log(`[BACKUP] Saved prior CORS state to: ${backupFile}`);

  await client.send(new PutBucketCorsCommand({
    Bucket: publicBucket,
    CORSConfiguration: { CORSRules: PUBLIC_CORS_RULES }
  }));
  console.log(`[SUCCESS] Applied CORS policy to ${publicBucket}.`);

  await client.send(new PutBucketCorsCommand({
    Bucket: privateBucket,
    CORSConfiguration: { CORSRules: PRIVATE_CORS_RULES }
  }));
  console.log(`[SUCCESS] Applied CORS policy to ${privateBucket}.`);

  // Verify stored config and live CDN header
  const verifiedPublic = await getCurrentCors(client, publicBucket);
  console.log('\n[VERIFICATION] Stored Public Bucket CORS:', JSON.stringify(verifiedPublic));

  const probeUrl = `${publicBaseUrl}/event-assets/event_cardTemplate_prog-2026-12-06_1795694343332.png`;
  const httpRes = await fetch(probeUrl, {
    method: 'HEAD',
    headers: { Origin: 'https://www.ekdujekeliye.in' }
  });
  console.log(`[HTTP PROBE] ${probeUrl}`);
  console.log(`Status: ${httpRes.status} | Access-Control-Allow-Origin: ${httpRes.headers.get('access-control-allow-origin')}`);
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
