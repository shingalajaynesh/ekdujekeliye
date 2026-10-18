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

const TEMPLATE_NAME = 'edkl_gst_invoice_pass_reminder_v1';
const WABA_ID = env.WHATSAPP_WABA_ID;
const ACCESS_TOKEN = env.WHATSAPP_ACCESS_TOKEN;
const API_VERSION = env.META_GRAPH_API_VERSION || 'v21.0';

const SAMPLE_PDF_PATH = path.resolve('data/invoices/EkDujeKeLiye_GST_Invoice_EKDL-BL-002.pdf');

async function getMetaUploadHandle(pdfPath) {
  const stats = fs.statSync(pdfPath);
  const fileLength = stats.size;
  const fileType = 'application/pdf';

  console.log(`Creating Meta upload session for sample PDF (${(fileLength / 1024).toFixed(1)} KB)...`);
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
    body: fs.readFileSync(pdfPath)
  });

  const uploadData = await uploadRes.json();
  if (!uploadData.h) {
    throw new Error(`Failed to obtain handle from Meta: ${JSON.stringify(uploadData)}`);
  }

  console.log(`✓ Meta Document Header Handle obtained: ${uploadData.h}`);
  return uploadData.h;
}

const bodyText = `નમસ્તે {{1}} ({{2}}), 🙏

એક દુજે કે લિયે (Ek Duje Ke Liye) સેમિનારમાં આપનું રજીસ્ટ્રેશન કન્ફર્મ થયેલ છે.
આપના પેમેન્ટનું સત્તાવાર GST Tax Invoice (બિલ) આ મેસેજ સાથે જોડેલ છે.
(Official GST Tax Invoice is attached above.)

⏳ હવે માત્ર 6 દિવસ બાકી છે (Only 6 Days Left):
📅 તારીખ (Date): 25 ઓક્ટોબર 2026, રવિવાર
⏰ સમય (Time): બપોરે 1:30 વાગ્યે (1:30 PM)
📍 સ્થળ (Venue): ઇન્ડોર સ્ટેડિયમ, અઠવાલાઇન્સ, સુરત.

📲 ડિજિટલ પાસ (Digital QR Pass):
પ્રવેશ માટે તમારો Digital QR Pass નીચે આપેલ બટન પર ક્લિક કરીને હમણાં જ ડાઉનલોડ કરી લેશો.
(Kindly keep your Digital QR Pass ready for entry.)

👫 મહત્વપૂર્ણ સૂચના:
જો આપની સાથે આવનાર કોઈ મિત્ર કે પરિવારજનનું રજીસ્ટ્રેશન બાકી હોય, તો તેઓને પણ સમયસર જાણ કરી પાસ બુક કરાવી લેશો.

📞 હેલ્પલાઇન સપોર્ટ (Helpline):
• 88666 32835
• 98985 32835
• 92135 32835

આપની ઉપસ્થિતિની રાહ જોતા,
ટીમ એક દુજે કે લિયે (MANAS LIFE COACH)`;

async function main() {
  console.log('================================================================');
  console.log('SUBMITTING GST INVOICE + PASS REMINDER TEMPLATE TO META GRAPH API');
  console.log('================================================================');
  console.log(`Template Name : ${TEMPLATE_NAME}`);
  console.log(`Category      : UTILITY`);
  console.log(`Language      : gu`);
  console.log(`WABA ID       : ${WABA_ID}`);
  console.log(`Body Length   : ${bodyText.length} chars (Limit: 1024)`);
  console.log('================================================================\n');

  const headerHandle = await getMetaUploadHandle(SAMPLE_PDF_PATH);

  const templatePayload = {
    name: TEMPLATE_NAME,
    category: 'UTILITY',
    language: 'gu',
    components: [
      {
        type: 'HEADER',
        format: 'DOCUMENT',
        example: {
          header_handle: [headerHandle]
        }
      },
      {
        type: 'BODY',
        text: bodyText,
        example: {
          body_text: [
            ['Kaushal & Beena Vaghani', 'EKDL-HB-0721']
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Digital Pass',
            url: 'https://www.ekdujekeliye.in/pass/{{1}}',
            example: ['EKDL-HB-0721']
          },
          {
            type: 'URL',
            text: 'Event Details',
            url: 'https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026'
          }
        ]
      }
    ]
  };

  console.log('Submitting template payload to Meta...');
  const res = await fetch(`https://graph.facebook.com/${API_VERSION}/${WABA_ID}/message_templates`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(templatePayload)
  });

  const data = await res.json();
  console.log('Meta Response Status:', res.status);
  console.log('Meta Response Body:', JSON.stringify(data, null, 2));

  if (!res.ok || data.error) {
    console.error('FAILED TO SUBMIT TEMPLATE TO META');
    process.exit(1);
  }

  console.log(`\n✓ SUCCESS! Template created on Meta. ID: ${data.id}, Status: ${data.status}`);
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
