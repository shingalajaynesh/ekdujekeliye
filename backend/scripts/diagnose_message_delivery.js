import { env } from '../src/config/env.js';

async function diagnose() {
  console.log('--- 1. Checking Sender Phone Number on Meta ---');
  const phoneUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}?fields=display_phone_number,verified_name,code_verification_status,quality_rating,status,messaging_limit_tier`;
  const phoneRes = await fetch(phoneUrl, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const phoneData = await phoneRes.json();
  console.log('Sender Phone Data:', JSON.stringify(phoneData, null, 2));

  console.log('\n--- 2. Checking Template Status on Meta ---');
  const tplUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.WHATSAPP_WABA_ID}/message_templates?name=edkl_surat_25oct_pro_video_v1`;
  const tplRes = await fetch(tplUrl, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const tplData = await tplRes.json();
  console.log('Template Data:', JSON.stringify(tplData, null, 2));

  console.log('\n--- 3. Checking R2 Video Header Accessibility ---');
  const videoUrl = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/campaigns/surat-25oct-pro-hd-1686.mp4';
  const headRes = await fetch(videoUrl, { method: 'HEAD' });
  console.log('Video Head Status:', headRes.status);
  console.log('Content-Type:', headRes.headers.get('content-type'));
  console.log('Content-Length:', headRes.headers.get('content-length'));
}

diagnose().catch(console.error);
