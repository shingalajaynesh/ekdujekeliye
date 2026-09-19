import fs from 'fs';
import path from 'path';
import { env } from '../../src/config/env.js';

async function testVideoUpload() {
  const videoPath = path.resolve('Video/IMG_1475_whatsapp.mp4');
  console.log(`Reading optimized video from: ${videoPath}`);
  const stats = fs.statSync(videoPath);
  console.log(`Video size: ${(stats.size / (1024 * 1024)).toFixed(2)} MB (${stats.size} bytes)`);

  const fileLength = stats.size;
  const fileType = 'video/mp4';

  console.log('Creating Meta upload session...');
  const sessionUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/app/uploads?file_length=${fileLength}&file_type=${fileType}&access_token=${env.WHATSAPP_ACCESS_TOKEN}`;
  const sessionRes = await fetch(sessionUrl, { method: 'POST' });
  const sessionData = await sessionRes.json();

  if (!sessionData.id) {
    console.error('Failed to create upload session:', sessionData);
    return;
  }

  console.log(`Upload session created: ${sessionData.id}`);
  console.log('Uploading video file buffer...');

  const fileBuf = fs.readFileSync(videoPath);
  const uploadUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${sessionData.id}`;
  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Authorization': `OAuth ${env.WHATSAPP_ACCESS_TOKEN}`,
      'file_offset': '0',
      'Content-Type': 'application/octet-stream'
    },
    body: fileBuf
  });

  const uploadData = await uploadRes.json();
  if (!uploadData.h) {
    console.error('Failed to obtain handle:', uploadData);
    return;
  }

  console.log('✓ Successfully obtained Meta Video Header Handle:');
  console.log(uploadData.h);
  return uploadData.h;
}

testVideoUpload().catch(console.error);
