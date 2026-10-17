import fs from 'fs';
import path from 'path';

// Read env variables directly from backend/.env
const envPath = path.resolve('.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
});

const TEMPLATE_NAME = 'edkl_sponsorship_brand_v1';
const WABA_ID = env.WHATSAPP_WABA_ID;
const ACCESS_TOKEN = env.WHATSAPP_ACCESS_TOKEN;
const API_VERSION = env.META_GRAPH_API_VERSION || 'v21.0';

const SAMPLE_VIDEO_PATH = 'C:/Users/jayne/Downloads/sponsorship_meta_sample.mp4';

async function getMetaUploadHandle(videoPath) {
  const stats = fs.statSync(videoPath);
  const fileLength = stats.size;
  const fileType = 'video/mp4';

  console.log(`Creating Meta upload session for sample video (${(fileLength / 1024).toFixed(1)} KB)...`);
  const sessionUrl = `https://graph.facebook.com/${API_VERSION}/app/uploads?file_length=${fileLength}&file_type=${fileType}&access_token=${ACCESS_TOKEN}`;
  const sessionRes = await fetch(sessionUrl, { method: 'POST' });
  const sessionData = await sessionRes.json();

  if (!sessionData.id) {
    throw new Error(`Failed to create upload session: ${JSON.stringify(sessionData)}`);
  }

  console.log(`Upload session created: ${sessionData.id}. Uploading binary to Meta...`);
  const uploadUrl = `https://graph.facebook.com/${API_VERSION}/${sessionData.id}`;
  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Authorization': `OAuth ${ACCESS_TOKEN}`,
      'file_offset': '0',
      'Content-Type': 'application/octet-stream'
    },
    body: fs.readFileSync(videoPath)
  });

  const uploadData = await uploadRes.json();
  if (!uploadData.h) {
    throw new Error(`Failed to obtain handle from Meta: ${JSON.stringify(uploadData)}`);
  }

  console.log(`✓ Meta Video Header Handle obtained: ${uploadData.h}`);
  return uploadData.h;
}

const bodyText = `🌍 *તમારી Brand ને 7,500+ લોકો સામે showcase કરવાની Historic Opportunity!* 🚀

✨ *EK DUJE KE LIYE – PRO EDITION* ✨
With *Manish Vaghasiya*

🏆 *World Record Attempt (વિશ્વ રેકોર્ડ પ્રયાસ)*
👩❤️👨 *3,500 Couples*
👥 *7,500+ Live Audience*
📍 *Indoor Stadium, Surat*
📅 *25 October 2026*

આ માત્ર એક Event નથી…
આ એક *Massive Brand Visibility & Marketing Opportunity* છે. 🔥

અમે selected *Brands, Businesses & Companies* માટે *Sponsorship & Brand Collaboration* open કરી રહ્યા છીએ.

તમારી Brand ને મળી શકે:
✨ *High Visibility Branding*
📺 LED Screen પર Brand Presence
🎤 Stage Branding & Brand Mentions
📸 Social Media Promotion
🎥 Reels, Photos & Video Content Exposure
🤝 Thousands of Couples સાથે Direct Audience Connect
🏆 *World Record Attempt* સાથે Association

જો તમે તમારી Brand ને *Suratના thousands of couples & families* સુધી પહોંચાડવા માંગતા હો, તો આ opportunity તમારા માટે છે. ❤️

📞 Contact: *97375 24900* | *95100 76071*
⚡ *Limited Sponsorship Slots Available*`;

const footerText = 'તમારી Brand માત્ર દેખાય નહીં… યાદ રહી જાય!';

async function main() {
  console.log('================================================================');
  console.log('SUBMITTING SPONSORSHIP MARKETING TEMPLATE TO META GRAPH API');
  console.log('================================================================');
  console.log(`Template Name : ${TEMPLATE_NAME}`);
  console.log(`Category      : MARKETING`);
  console.log(`Language      : gu`);
  console.log(`WABA ID       : ${WABA_ID}`);
  console.log(`Body Length   : ${bodyText.length} chars (Limit: 1024)`);
  console.log(`Footer Length : ${footerText.length} chars (Limit: 60)`);
  console.log('================================================================\n');

  // Obtain Meta Header Handle for the video sample
  const handle = await getMetaUploadHandle(SAMPLE_VIDEO_PATH);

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
        text: footerText
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'PHONE_NUMBER',
            text: 'Call for Sponsorship',
            phone_number: '+919737524900'
          },
          {
            type: 'URL',
            text: 'Visit Official Website',
            url: 'https://www.ekdujekeliye.in'
          }
        ]
      }
    ]
  };

  const createUrl = `https://graph.facebook.com/${API_VERSION}/${WABA_ID}/message_templates`;

  const res = await fetch(createUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log('Meta API Response:');
  console.log(JSON.stringify(data, null, 2));

  if (data.id) {
    console.log(`\n✓ Template successfully submitted! Meta ID: ${data.id}`);
    console.log('Waiting 5 seconds to query review status from Meta...\n');
    await new Promise(r => setTimeout(r, 5000));

    const checkUrl = `https://graph.facebook.com/${API_VERSION}/${WABA_ID}/message_templates?name=${TEMPLATE_NAME}&fields=name,status,category,language,rejected_reason,components`;
    const checkRes = await fetch(checkUrl, {
      headers: { Authorization: `Bearer ${ACCESS_TOKEN}` }
    });
    const checkData = await checkRes.json();
    console.log('Meta Review Status:');
    console.log(JSON.stringify(checkData, null, 2));
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
