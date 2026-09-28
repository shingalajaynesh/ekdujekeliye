import fs from 'fs';
import path from 'path';
import { r2Provider } from '../src/integrations/r2/r2.provider.js';

async function uploadNewVideoToR2() {
  const localVideoPath = 'C:/Users/jayne/Downloads/surat_25oct_hd_1080p.mp4';
  console.log(`Reading local video from: ${localVideoPath}`);
  
  if (!fs.existsSync(localVideoPath)) {
    throw new Error(`Local video not found: ${localVideoPath}`);
  }

  const buf = fs.readFileSync(localVideoPath);
  console.log(`Video size: ${(buf.length / (1024 * 1024)).toFixed(2)} MB`);

  const key = 'campaigns/surat-25oct-pro-hd-1686.mp4';
  console.log(`Uploading to R2 public bucket [${r2Provider.publicBucket}] with key [${key}]...`);

  const res = await r2Provider.putObject({
    bucket: r2Provider.publicBucket,
    key,
    body: buf,
    contentType: 'video/mp4',
    cacheControl: 'public, max-age=31536000, immutable'
  });

  console.log('✓ Upload complete! Public URL:', res.publicUrl);
  return res.publicUrl;
}

uploadNewVideoToR2().catch(err => {
  console.error('Upload failed:', err);
  process.exit(1);
});
