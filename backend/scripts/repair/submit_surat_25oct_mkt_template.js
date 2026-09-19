import fs from 'fs';
import path from 'path';
import { env } from '../../src/config/env.js';

async function getMetaUploadHandle(videoPath) {
  const stats = fs.statSync(videoPath);
  const fileLength = stats.size;
  const fileType = 'video/mp4';

  console.log(`Creating Meta upload session for video (${(fileLength / (1024 * 1024)).toFixed(2)} MB)...`);
  const sessionUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/app/uploads?file_length=${fileLength}&file_type=${fileType}&access_token=${env.WHATSAPP_ACCESS_TOKEN}`;
  const sessionRes = await fetch(sessionUrl, { method: 'POST' });
  const sessionData = await sessionRes.json();

  if (!sessionData.id) {
    throw new Error(`Failed to create upload session: ${JSON.stringify(sessionData)}`);
  }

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
    throw new Error(`Failed to obtain handle: ${JSON.stringify(uploadData)}`);
  }

  return uploadData.h;
}

async function submitSuratMarketingTemplate() {
  const wabaId = env.WHATSAPP_WABA_ID;
  const templateName = 'edkl_surat_25oct_couple_exp_v1';
  const videoPath = path.resolve('Video/IMG_1475_whatsapp.mp4');

  console.log('====================================================');
  console.log('SUBMITTING 25 OCT SURAT MARKETING TEMPLATE TO META');
  console.log('====================================================');
  console.log(`Template Name: ${templateName}`);
  console.log(`WABA ID: ${wabaId}`);
  console.log(`Language: gu (Gujarati)`);
  console.log(`Category: MARKETING`);

  const handle = await getMetaUploadHandle(videoPath);
  console.log(`✓ Meta Video Header Handle obtained.`);

  const bodyText = `❤️💫 એક તક… તમારા સંબંધને ફરી એકવાર ઉજવવાની! 💫❤️

લગ્નજીવનમાં રોજની દોડધામ વચ્ચે ક્યારેક એવું લાગે છે ને…

“પહેલા જેવો સમય હવે ક્યાં મળે છે?” ❤️

એટલે જ આવી રહ્યું છે Suratનું એક ખાસ Couple Experience Event…

✨ EK DUJE KE LIYE – PRO EDITION ✨
🎤 With Transformation Speaker Manish Vaghasiya

👫 3400 Couples | એક જ મંચ | એક યાદગાર અનુભવ

📅 25 October 2026 | Sunday
⏰ 1:30 PM
📍 Indoor Stadium, Surat

🔗 https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026

આ માત્ર Event નથી…
આ છે તમારા જીવનસાથી સાથે ફરીથી એકબીજાને અનુભવવાની તક. ❤️

👉 આ વખતે “ક્યાં જવું?” નહીં…
👉 “સાથે ક્યાં જવું?” એ નક્કી કરો! 😍

🎟️ Registration માટે આજે જ સંપર્ક કરો:
📞 99780 78989
📞 92742 36995
📞 99049 36995

⚠️ 3400 Couples માટે જ ખાસ આયોજન — તમારું Couple Registration આજે જ Confirm કરો!

#EkDujeKeLiye #BiggestCouplesExperience #ManishVaghasiya #Surat #3400Couples`;

  const payload = {
    name: templateName,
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

  console.log('\nSubmitting template payload to Meta Graph API...');
  const res = await fetch(`https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${wabaId}/message_templates`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log(`HTTP Status: ${res.status}`);
  console.log('Meta API Response:', JSON.stringify(data, null, 2));

  if (data.id) {
    console.log(`\n🎉 Template submitted successfully! Template ID: ${data.id}, Status: ${data.status}`);
  } else if (data.error) {
    console.error(`\n❌ Error from Meta:`, data.error);
  }
}

submitSuratMarketingTemplate().catch(console.error);
