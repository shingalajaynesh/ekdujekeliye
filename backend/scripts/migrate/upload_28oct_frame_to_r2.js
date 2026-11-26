import fs from 'fs';
import path from 'path';
import { r2Provider } from '../../src/integrations/r2/r2.provider.js';

async function main() {
  console.log('R2 enabled:', r2Provider.enabled);
  console.log('Public bucket:', r2Provider.publicBucket);
  console.log('Public base URL:', r2Provider.publicBaseUrl);

  const filePath = path.resolve('frontend/public/images/frames/couple_invite_28oct.png');
  const buffer = fs.readFileSync(filePath);

  console.log('Uploading couple_invite_28oct.png to R2 public bucket...');
  const url1 = await r2Provider.upload({
    data: buffer,
    folder: 'frames',
    filename: 'couple_invite_28oct',
    bucket: r2Provider.publicBucket,
    contentType: 'image/png'
  });
  console.log('Uploaded couple_invite_28oct.png:', url1);

  console.log('Uploading couple_invite_28nov.png to R2 public bucket...');
  const url2 = await r2Provider.upload({
    data: buffer,
    folder: 'frames',
    filename: 'couple_invite_28nov',
    bucket: r2Provider.publicBucket,
    contentType: 'image/png'
  });
  console.log('Uploaded couple_invite_28nov.png:', url2);
}

main().catch(console.error);
