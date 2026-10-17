import fs from 'fs';
import path from 'path';
import { env } from '../src/config/env.js';

const TEMPLATE_NAME = 'edkl_surat_25oct_pro_video_v1';
const VIDEO_PATH = 'C:/Users/jayne/Downloads/surat_25oct_hd_1080p.mp4';

async function getMetaUploadHandle(videoPath) {
  const stats = fs.statSync(videoPath);
  const fileLength = stats.size;
  const fileType = 'video/mp4';

  console.log(`Creating Meta upload session for Full HD video (${(fileLength / (1024 * 1024)).toFixed(2)} MB)...`);
  const sessionUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/app/uploads?file_length=${fileLength}&file_type=${fileType}&access_token=${env.WHATSAPP_ACCESS_TOKEN}`;
  const sessionRes = await fetch(sessionUrl, { method: 'POST' });
  const sessionData = await sessionRes.json();

  if (!sessionData.id) {
    throw new Error(`Failed to create upload session: ${JSON.stringify(sessionData)}`);
  }

  console.log(`Upload session created: ${sessionData.id}. Uploading binary data to Meta...`);
  const uploadUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${sessionData.id}`;
  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Authorization': `OAuth ${env.WHATSAPP_ACCESS_TOKEN}`,
      'file_offset': '0',
      'Content-Type': 'application/octet-stream'
    },
    body: fs.readFileSync(videoPath)
  });

  const uploadData = await uploadRes.json();
  if (!uploadData.h) {
    throw new Error(`Failed to obtain handle from Meta: ${JSON.stringify(uploadData)}`);
  }

  console.log(`✓ Meta Video Header Handle obtained successfully: ${uploadData.h}`);
  return uploadData.h;
}

async function submitVideoTemplate() {
  const wabaId = env.WHATSAPP_WABA_ID;

  console.log('================================================================');
  console.log('SUBMITTING SURAT 25 OCT VIDEO + FOOTER + BUTTONS TEMPLATE TO META');
  console.log('================================================================');
  console.log(`Template Name : ${TEMPLATE_NAME}`);
  console.log(`Category      : MARKETING`);
  console.log(`Language      : gu`);
  console.log(`Video File    : ${VIDEO_PATH}`);

  const handle = await getMetaUploadHandle(VIDEO_PATH);

  const bodyText = `ચાલો કોઈના સંબંધને સુધારવામાં સહભાગી બનીએ… ❤️
ચાલો દાંપત્ય જીવનને મઘમઘતું કરીએ… 💫

નમસ્કાર, હું *મનીષ વઘાસિયા*. 🙏🏻

તમે અગાઉ *Ek Duje Ke Liye* માં મારી સાથે જોડાયા હતા, એટલે તમે અમારા પરિવારનો ખાસ હિસ્સો છો. ❤️

હવે ફરી મળીએ —

✨ *EK DUJE KE LIYE – PRO EDITION* ✨
📅 25 October 2026 | Sunday
⏰ 1:30 PM
📍 Indoor Stadium, Surat

આ વખતે 3,400 Couples સાથે વિશાળ Couple Experience અને *વિશ્વ રેકોર્ડ પ્રયાસ (World Record Attempt)* માટેનો ખાસ પ્રયત્ન છે. 🌍❤️

તમારું એક Sharing કદાચ કોઈ Coupleના સંબંધમાં સુંદર બદલાવ લાવી શકે. ❤️
તો આજે જ તમારા Nears & Dears ને આજે જ આ લિંક મોકલીને તમે તેના દામપત્ય જીવનને મદદરૂપ બનો.

🔗 Registration:
https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026

📞 99780 78989 | 92742 36995 | 99049 36995

*25 Octoberએ ફરી મળીએ… ❤️*

પ્રેમ સાથે,
*મનીષ વઘાસિયા*`;

  const payload = {
    name: TEMPLATE_NAME,
    category: 'MARKETING',
    language: 'gu',
    components: [
      {
        type: 'HEADER',
        format: 'VIDEO',
        example: {
          header_handle: [handle]
        }
      },
      {
        type: 'BODY',
        text: bodyText
      },
      {
        type: 'FOOTER',
        text: 'Ek Duje Ke Liye • Surat 2026'
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'Book Couple Pass',
            url: 'https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026'
          },
          {
            type: 'PHONE_NUMBER',
            text: 'Call for Booking',
            phone_number: '+919978078989'
          }
        ]
      }
    ]
  };

  const createUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${wabaId}/message_templates`;
  console.log(`Submitting template payload to Meta Graph API...`);
  const res = await fetch(createUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log('\n=== META SUBMIT RESPONSE ===');
  console.log(JSON.stringify(data, null, 2));

  if (data.id) {
    console.log(`\nTemplate created with Meta ID: ${data.id}. Waiting 6 seconds to query review status...`);
    await new Promise(r => setTimeout(r, 6000));

    const checkUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${wabaId}/message_templates?name=${TEMPLATE_NAME}&fields=name,status,category,language,rejected_reason,components`;
    const checkRes = await fetch(checkUrl, {
      headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
    });
    const checkData = await checkRes.json();
    console.log('\n=== TEMPLATE REVIEW STATUS ===');
    console.log(JSON.stringify(checkData, null, 2));
  }
}

submitVideoTemplate().catch(console.error);
