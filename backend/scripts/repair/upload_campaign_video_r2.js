import fs from 'fs';
import path from 'path';
import { r2Provider } from '../../src/integrations/r2/r2.provider.js';

async function uploadVideoToR2() {
  const localVideoPath = path.resolve('Video/IMG_1475_whatsapp.mp4');
  console.log(`Reading local video from: ${localVideoPath}`);
  const buf = fs.readFileSync(localVideoPath);
  console.log(`Video size: ${(buf.length / (1024 * 1024)).toFixed(2)} MB`);

  const key = 'campaigns/surat-25oct-couples-teaser.mp4';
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

uploadVideoToR2().catch(console.error);
