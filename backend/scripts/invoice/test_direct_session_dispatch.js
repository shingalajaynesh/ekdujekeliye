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

const PHONE_ID = env.WHATSAPP_PHONE_NUMBER_ID;
const ACCESS_TOKEN = env.WHATSAPP_ACCESS_TOKEN;
const API_VERSION = env.META_GRAPH_API_VERSION || 'v21.0';
const TARGET_PHONE = '918320594829';

const PDF_URL = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/invoices/EkDujeKeLiye_GST_Invoice_EKDL-HB-0721.pdf';

const captionText = `નમસ્તે Kaushal & Beena Vaghani (EKDL-HB-0721), 🙏

એક દુજે કે લિયે (Ek Duje Ke Liye) સેમિનારમાં આપનું રજીસ્ટ્રેશન કન્ફર્મ થયેલ છે.
આપના પેમેન્ટનું સત્તાવાર GST Tax Invoice (બિલ) આ મેસેજ સાથે જોડેલ છે.

⏳ હવે માત્ર 6 દિવસ બાકી છે (Only 6 Days Left):
📅 તારીખ: 25 ઓક્ટોબર 2026, રવિવાર
⏰ સમય: બપોરે 1:30 વાગ્યે (1:30 PM)
📍 સ્થળ: ઇન્ડોર સ્ટેડિયમ, અઠવાલાઇન્સ, સુરત.

📲 ડિજિટલ પાસ: https://www.ekdujekeliye.in/pass/EKDL-HB-0721
👫 મિત્રો કે પરિવારજનોનું રજીસ્ટ્રેશન: https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026

📞 હેલ્પલાઇન સપોર્ટ:
• 88666 32835 | • 98985 32835 | • 92135 32835

આપની ઉપસ્થિતિની રાહ જોતા,
ટીમ એક દુજે કે લિયે (MANAS LIFE COACH)`;

async function testDirectMessage() {
  console.log(`Checking if 24-hr session window is active for +${TARGET_PHONE}...`);
  const url = `https://graph.facebook.com/${API_VERSION}/${PHONE_ID}/messages`;
  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: TARGET_PHONE,
    type: 'document',
    document: {
      link: PDF_URL,
      caption: captionText,
      filename: 'EkDujeKeLiye_GST_Invoice_EKDL-HB-0721.pdf'
    }
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log('Direct Document Dispatch Response:');
  console.log(JSON.stringify(data, null, 2));
}

testDirectMessage().catch(console.error);
