import fs from 'fs';
import path from 'path';
import { r2Provider } from '../../src/integrations/r2/r2.provider.js';

const SOURCE_PATH = 'C:\\Users\\jayne\\Downloads\\WhatsApp Image 2026-11-26 at 2.21.27 PM.jpeg';

async function main() {
  if (!fs.existsSync(SOURCE_PATH)) {
    throw new Error(`Source file not found at: ${SOURCE_PATH}`);
  }

  const fileBuffer = fs.readFileSync(SOURCE_PATH);
  console.log(`Read source file (${fileBuffer.length} bytes).`);

  // 1. Copy to frontend/public/images/linktree/rajkot_08dec.jpg
  const frontendDir = path.resolve('frontend/public/images/linktree');
  if (!fs.existsSync(frontendDir)) {
    fs.mkdirSync(frontendDir, { recursive: true });
  }
  const frontendTarget = path.join(frontendDir, 'rajkot_08dec.jpg');
  fs.writeFileSync(frontendTarget, fileBuffer);
  console.log(`Copied to frontend: ${frontendTarget}`);

  // 2. Copy to backend/uploads/linktree/rajkot_08dec.jpg
  const backendDir = path.resolve('backend/uploads/linktree');
  if (!fs.existsSync(backendDir)) {
    fs.mkdirSync(backendDir, { recursive: true });
  }
  const backendTarget = path.join(backendDir, 'rajkot_08dec.jpg');
  fs.writeFileSync(backendTarget, fileBuffer);
  console.log(`Copied to backend: ${backendTarget}`);

  // 3. Upload to Cloudflare R2
  console.log('Uploading to Cloudflare R2 public bucket...');
  const r2Url = await r2Provider.upload({
    data: fileBuffer,
    folder: 'linktree',
    filename: 'rajkot_08dec',
    bucket: r2Provider.publicBucket,
    contentType: 'image/jpeg'
  });
  console.log(`Uploaded to Cloudflare R2: ${r2Url}`);
}

main().catch((err) => {
  console.error('[ERROR]', err);
  process.exit(1);
});
