import fs from 'fs';
import path from 'path';

// Read .env
const envContent = fs.readFileSync(path.resolve('.env'), 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim().replace(/^"|"$/g, '');
  }
});

const wabaId = env.WHATSAPP_WABA_ID;
const token = env.WHATSAPP_ACCESS_TOKEN;
const graphVer = env.META_GRAPH_API_VERSION || 'v26.0';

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
      'Authorization': `OAuth ${token}`,
      'file_offset': '0',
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

async function main() {
  const templateName = 'edkl_bhavnagar_1day_countdown_v1';
  console.log(`Checking if template "${templateName}" already exists on Meta...`);

  const checkUrl = `https://graph.facebook.com/${graphVer}/${wabaId}/message_templates?name=${templateName}&fields=name,status,category,language,rejected_reason`;
  const existingRes = await fetch(checkUrl, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const existingData = await existingRes.json();
  const existing = existingData.data?.find(t => t.name === templateName && t.language === 'gu');

  if (existing) {
    console.log(`Template already exists on Meta: Status = ${existing.status}`);
    return;
  }

  const imagePath = path.resolve('assets/bhavnagar_1day_reminder.jpeg');
  console.log(`Uploading header image handle for ${imagePath}...`);
  const handle = await getMetaUploadHandle(imagePath);
  console.log(`Header handle acquired: ${handle.substring(0, 20)}...`);

  const bodyText = `પ્રેમની આ ખાસ સાંજ માટે મળતા અદ્ભુત પ્રતિસાદ બદલ દિલથી આભાર. ❤️
હવે માત્ર 1 DAYS TO GO… ⏳

🎤 Manish Vaghasia સાથે
✨ એક દુજે કે લિયે..

🎟️ જો આપે હજુ આપની ટીકીટ બુક નથી કરી તો આપની Ticket આજે જ નીચે આપેલ લિંક પર ક્લિક કરી Book કરો!
https://wowsly.com/events/ek-duje-ke-liye/3413

વધુ માહિતી માટે..
📞 9033510511 | 9724862222

Seats are filling fast… ❤️

SHARE IT MAXIMUM`;

  const payload = {
    name: templateName,
    category: 'MARKETING',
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
        text: bodyText
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'Book Ticket',
            url: 'https://wowsly.com/events/ek-duje-ke-liye/3413'
          },
          {
            type: 'PHONE_NUMBER',
            text: 'Call Now',
            phone_number: '+919033510511'
          }
        ]
      }
    ]
  };

  console.log(`Submitting template "${templateName}" to Meta WABA (${wabaId})...`);
  const submitUrl = `https://graph.facebook.com/${graphVer}/${wabaId}/message_templates`;
  const submitRes = await fetch(submitUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const submitData = await submitRes.json();
  console.log('Submission Response:', JSON.stringify(submitData, null, 2));

  if (!submitRes.ok || submitData.error) {
    console.error('Failed to submit template to Meta.');
    return;
  }

  console.log('\nPolling Meta review status for up to 60 seconds...');
  for (let i = 0; i < 12; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const statusRes = await fetch(checkUrl, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const statusData = await statusRes.json();
    const t = statusData.data?.find(t => t.name === templateName && t.language === 'gu');
    console.log(`[T+${(i + 1) * 5}s] Status: ${t?.status || 'NOT_FOUND'}`);
    if (t?.status === 'APPROVED' || t?.status === 'REJECTED') {
      if (t.status === 'REJECTED') {
        console.log('Rejection reason:', t.rejected_reason);
      }
      break;
    }
  }
}

main().catch(console.error);
