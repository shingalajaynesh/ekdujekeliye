import fs from 'fs';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const wabaId = env.WHATSAPP_WABA_ID;
const token = env.WHATSAPP_ACCESS_TOKEN;
const graphVer = env.META_GRAPH_API_VERSION || 'v26.0';
const templateName = 'edkl_gate_parking_utility_text_v1';

async function submit() {
  const bodyText = `💞 એક દુજે કે લિયે – કપલ સેમિનાર (સુરત) 💞
પ્રવેશ અને પાર્કિંગ માર્ગદર્શન (Entry & Parking Guidance)

નમસ્તે 🙏,
એક દુજે કે લિયે કપલ સેમિનાર માટે આપનું રજીસ્ટ્રેશન કન્ફર્મ થયેલ છે. આપની સુવિધા માટે પ્રવેશ ગેટ, પાર્કિંગ અને નિયમોની વિગત નીચે મુજબ છે:

🎟️ પ્રવેશ અને પાસ વિગત:
• Registration ID: {{1}}
• Pass Color: {{2}}
• Entry Gate: {{3}}

🚗 પાર્કિંગ વ્યવસ્થા:
🔹 4-Wheeler: {{4}}
{{5}}
🔹 2-Wheeler: {{6}}
{{7}}

⚠️ પ્રવેશ નિયમો અને માર્ગદર્શિકા (Strict Guidelines):
⏰ સમયસર પધારવું: કાર્યક્રમ બપોરે 1:30 વાગ્યે શરૂ થશે (ગેટ 12:30 PM ખૂલશે).
🚫 બાળકો માટે પ્રવેશ નથી (સેમિનાર ફક્ત દંપતીઓ માટે જ છે).
🚭 કોઈપણ નશાકારક પદાર્થ સ્ટેડિયમ પરિસરમાં સંપૂર્ણ પ્રતિબંધિત છે.
🍔 બહારથી ખાદ્ય સામગ્રી કે પીણાં લાવવાની સખત મનાઈ છે.

📲 સ્ટેડિયમ પ્રવેશ વખતે બતાવવા માટે નીચે આપેલા બટન પર ક્લિક કરી આપનો ડિજિટલ પાસ ડાઉનલોડ કરી સાચવી રાખવો.`;

  const payload = {
    name: templateName,
    category: 'UTILITY',
    language: 'gu',
    components: [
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

  console.log(`Submitting "${templateName}" as UTILITY (text-only without image header)...`);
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
    console.log(`\nWaiting 6 seconds to query status and category...`);
    await new Promise(r => setTimeout(r, 6000));

    const checkUrl = `https://graph.facebook.com/${graphVer}/${wabaId}/message_templates?name=${templateName}&fields=name,status,category,language,rejected_reason`;
    const checkRes2 = await fetch(checkUrl, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const checkData2 = await checkRes2.json();
    console.log('\n=== REAL-TIME META STATUS & CATEGORY CHECK ===');
    console.log(JSON.stringify(checkData2, null, 2));
  }
}

submit().catch(console.error);
