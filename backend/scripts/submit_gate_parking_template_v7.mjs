import fs from 'fs';
import path from 'path';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const wabaId = env.WHATSAPP_WABA_ID;
const token = env.WHATSAPP_ACCESS_TOKEN;
const graphVer = env.META_GRAPH_API_VERSION || 'v26.0';
const templateName = 'edkl_gate_parking_guidance_v7';

async function getMetaUploadHandle(imagePath) {
  const fileBuf = fs.readFileSync(imagePath);
  const fileLength = fileBuf.length;
  const fileType = 'image/jpeg';

  const sessionUrl = `https://graph.facebook.com/${graphVer}/app/uploads?file_length=${fileLength}&file_type=${fileType}&access_token=${token}`;
  const sessionRes = await fetch(sessionUrl, { method: 'POST' });
  const sessionData = await sessionRes.json();

  if (!sessionData.id) {
    throw new Error(`Failed to create upload session: ${JSON.stringify(sessionData)}`);
  }

  const uploadUrl = `https://graph.facebook.com/${graphVer}/${sessionData.id}`;
  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `OAuth ${token}`,
      file_offset: '0',
      'Content-Type': 'application/octet-stream'
    },
    body: fileBuf
  });

  const uploadData = await uploadRes.json();
  if (!uploadData.h) {
    throw new Error(`Failed to get handle: ${JSON.stringify(uploadData)}`);
  }

  return uploadData.h;
}

async function submitAndCheck() {
  console.log(`Checking if template "${templateName}" already exists on Meta...`);
  const checkUrl = `https://graph.facebook.com/${graphVer}/${wabaId}/message_templates?name=${templateName}&fields=name,status,category,language,rejected_reason`;
  const existingRes = await fetch(checkUrl, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const existingData = await existingRes.json();
  const existing = existingData.data?.find(t => t.name === templateName && t.language === 'gu');

  if (existing) {
    console.log(`Template already exists on Meta: Status = ${existing.status}, Category = ${existing.category}`);
    return existing;
  }

  const imagePath = path.resolve('assets/sample_invitation_card.jpg');
  console.log(`Uploading header image handle for ${imagePath}...`);
  const handle = await getMetaUploadHandle(imagePath);
  console.log(`Header handle acquired: ${handle.substring(0, 25)}...`);

  // Transactional / Utility body text (Event instruction & gate guidance)
  const bodyText = `💞 એક દુજે કે લિયે – કપલ સેમિનાર 💞
પ્રવેશ અને પાર્કિંગ માર્ગદર્શન (Entry & Parking Guidance)

નમસ્તે 🙏,
કાર્યક્રમમાં આપનું હાર્દિક સ્વાગત છે! ઉપર આપેલો આપનો ડિજિટલ આમંત્રણ ફોટો કાર્ડ છે. આપની સુવિધા માટે પ્રવેશ અને પાર્કિંગની તમામ માહિતી નીચે મુજબ છે:

🎟️ પ્રવેશ અને ગેટ વિગત:
• Reg ID: {{1}}
• Pass Color: {{2}}
• Entry Gate: {{3}}

🚗 પાર્કિંગ વ્યવસ્થા:
🔹 4-Wheeler: {{4}}
{{5}}
🔹 2-Wheeler: {{6}}
{{7}}

⚠️ મહત્વપૂર્ણ નિયમો (Strict Guidelines):
⏰ સમયસર પધારવું: કાર્યક્રમ બપોરે 1:30 વાગ્યે શરૂ થશે (ગેટ 12:30 PM ખૂલશે).
🚫 બાળકો માટે પ્રવેશ નથી (સેમિનાર ફક્ત દંપતીઓ માટે છે).
🚭 ગુટખા, તમાકુ કે નશો સ્ટેડિયમમાં સદંતર પ્રતિબંધિત છે.
🍔 બહારથી ખાવા-પીવાની વસ્તુ લાવવાની સખત મનાઈ છે.

📲 સ્ટેડિયમમાં સરળ પ્રવેશ માટે નીચે આપેલા બટન પર ક્લિક કરી આપનો ડિજિટલ પાસ ડાઉનલોડ કરી રાખવો.`;

  const payload = {
    name: templateName,
    category: 'UTILITY',
    language: 'gu',
    components: [
      {
        type: 'HEADER',
        format: 'IMAGE',
        example: {
          header_handle: [handle]
        }
      },
      {
        type: 'BODY',
        text: bodyText,
        example: {
          body_text: [
            [
              'EKDL-WH-0002',
              'RED',
              'Gate C Upper (ગેટ C ઉપર)',
              'PE',
              'https://maps.app.goo.gl/96w498x5XLKGGL2v9',
              'PF',
              'https://maps.app.goo.gl/ifw9ggXhjFUrGxXe9'
            ]
          ]
        }
      },
      {
        type: 'FOOTER',
        text: 'એક દુજે કે લિયે • Ek Duje Ke Liye'
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Digital Pass',
            url: 'https://www.ekdujekeliye.in/pass/{{1}}',
            example: ['EKDL-WH-0002']
          }
        ]
      }
    ]
  };

  console.log(`Submitting template "${templateName}" as UTILITY to Meta WABA ${wabaId}...`);
  const url = `https://graph.facebook.com/${graphVer}/${wabaId}/message_templates`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log('=== META SUBMISSION RESPONSE ===');
  console.log(JSON.stringify(data, null, 2));

  if (data.id) {
    console.log(`\nTemplate submitted with Meta ID: ${data.id}. Waiting 6 seconds to query status and category...`);
    await new Promise(r => setTimeout(r, 6000));

    const checkRes2 = await fetch(checkUrl, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const checkData2 = await checkRes2.json();
    console.log('\n=== REAL-TIME META STATUS & CATEGORY CHECK ===');
    console.log(JSON.stringify(checkData2, null, 2));
    return checkData2.data?.[0];
  }
}

submitAndCheck().catch(console.error);
