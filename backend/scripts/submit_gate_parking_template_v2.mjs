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
const templateName = 'edkl_gate_parking_guidance_v2';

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
    console.log(`Template already exists on Meta: Status = ${existing.status}`);
    if (existing.status === 'REJECTED') {
      console.log('Existing template was rejected. Deleting and recreating...');
      await fetch(`https://graph.facebook.com/${graphVer}/${wabaId}/message_templates?name=${templateName}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
    } else {
      return;
    }
  }

  const imagePath = path.resolve('assets/sample_invitation_card.jpg');
  console.log(`Uploading header image handle for ${imagePath}...`);
  const handle = await getMetaUploadHandle(imagePath);
  console.log(`Header handle acquired: ${handle.substring(0, 25)}...`);

  const bodyText = `💞 એક દુજે કે લિયે – આપનું હાર્દિક સ્વાગત છે! 💞

આ ખાસ પ્રસંગને યાદગાર બનાવવા માટે, આપની સુવિધા અને સરળતા માટે અહીં એક જ મેસેજ માં મળશે તમામ જરૂરી માહિતી. ✨

🎟️ તમારી કેટેગરી પ્રમાણે જાણો:
🔹 પાસનો કલર : {{1}}
🔹ગેટ: {{2}}
Entry: {{3}}
{{4}}

🙏 આપને વિનંતી છે કે કાર્યક્રમમાં આવતાં પહેલાં લિંકમાં આપેલી માહિતી ધ્યાનથી જોઈ લેશો, જેથી આપને કોઈ મુશ્કેલી વિના યોગ્ય સ્થળે પહોંચવામાં સરળતા રહે.

💫 ચાલો, સાથે મળીને આ સુંદર પ્રસંગને યાદગાર બનાવીએ! 💫`;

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
              'golden',
              'gate c નીચેથી',
              'EKDL PL 1-150',
              'પાર્કિંગ 4 wheel: PA (https://maps.app.goo.gl/7rhvgqTRzvVZPBmY8) અને 2 wheel: PF (https://maps.app.goo.gl/ifw9ggXhjFUrGxXe9)'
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
            example: ['EKDL-WH-0979']
          }
        ]
      }
    ]
  };

  console.log(`Submitting template "${templateName}" to Meta WABA ${wabaId}...`);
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
    console.log(`\nTemplate submitted with Meta ID: ${data.id}. Waiting 6 seconds to query status...`);
    await new Promise(r => setTimeout(r, 6000));

    const checkRes2 = await fetch(checkUrl, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const checkData2 = await checkRes2.json();
    console.log('\n=== REAL-TIME META STATUS CHECK ===');
    console.log(JSON.stringify(checkData2, null, 2));
  }
}

submitAndCheck().catch(console.error);
