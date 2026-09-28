import fs from 'fs';
import { env } from '../src/config/env.js';

async function uploadToMeta() {
  const filePath = 'C:/Users/jayne/Downloads/surat_25oct_hd_1080p.mp4';
  console.log(`Uploading ${filePath} to Meta Phone Number ID: ${env.WHATSAPP_PHONE_NUMBER_ID}...`);

  const blob = await fs.openAsBlob(filePath, { type: 'video/mp4' });
  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('type', 'video/mp4');
  form.append('file', blob, 'surat_25oct_hd_1080p.mp4');

  const url = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/media`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`
    },
    body: form
  });

  const data = await res.json();
  console.log('Upload Result:', JSON.stringify(data, null, 2));
  return data.id;
}

uploadToMeta().catch(console.error);
