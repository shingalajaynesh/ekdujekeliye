import fs from 'fs';
import { env } from '../src/config/env.js';

async function getMetaUploadHandle(imagePath) {
  const fileBuf = fs.readFileSync(imagePath);
  const fileLength = fileBuf.length;
  const fileType = 'image/jpeg';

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
    body: fileBuf
  });

  const uploadData = await uploadRes.json();
  if (!uploadData.h) {
    throw new Error(`Failed to get handle: ${JSON.stringify(uploadData)}`);
  }

  return uploadData.h;
}

async function submitBhavnagarTemplate() {
  const imagePath = 'C:/Users/jayne/Downloads/WhatsApp Image 2026-09-09 at 7.03.01 AM.jpeg';
  const handle = await getMetaUploadHandle(imagePath);
  console.log('Obtained header handle successfully.');

  const wabaId = env.WHATSAPP_WABA_ID;
  const templateName = 'edkl_bhavnagar_19sep_invite_v1';

  const bodyText = `❤️ કેમ છો {{1}}, તમારો દોસ્ત Manish Vaghasiya વાત કરું છું.

Bhavnagarના મારા વ્હાલા દોસ્તો, હું આવી રહ્યો છું તમારા શહેર Bhavnagarમાં, એક ખૂબ જ ખાસ સાંજ સાથે — “Ek Duje Ke Liye” ❤️

આ કાર્યક્રમ માત્ર એક seminar નથી. આપણે સાથે બેસીને relationship, understanding, communication અને જીવનસાથી સાથેનો સંબંધ વધુ સુંદર કેવી રીતે બનાવી શકાય તેની દિલથી વાત કરીશું.

📅 Date: Saturday, 19 September 2026
🕣 Time: 8:30 PM
📍 Venue: Zaverchand Meghani Auditorium, Bhavnagar

💑 Only for Couples
🚫 No Single Entry
🎟️ Couple Pass: ₹1,499/- Only

⚠️ Seats Limited છે, એટલે advance registration જરૂરથી કરાવી લેજો.

🎫 Program Details & Couple Pass Booking:
https://www.ekdujekeliye.in/event/bhavnagar-19-september-2026

📞 Booking & More Details:
Piyush Dhanani – 9374055302

Bhavnagar, 19 સપ્ટેમ્બરે મળીએ… તમારા Life Partner સાથે જરૂર આવજો. ❤️

તમારો દોસ્ત,
Manish Vaghasiya`;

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
        text: bodyText,
        example: {
          body_text: [['દોસ્ત']]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'Book Couple Pass',
            url: 'https://www.ekdujekeliye.in/event/bhavnagar-19-september-2026'
          },
          {
            type: 'PHONE_NUMBER',
            text: 'Call for Booking',
            phone_number: '+919374055302'
          }
        ]
      }
    ]
  };

  console.log(`Submitting template "${templateName}" to Meta...`);
  const res = await fetch(`https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${wabaId}/message_templates`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log('Meta Submission Response:', JSON.stringify(data, null, 2));

  return data;
}

submitBhavnagarTemplate().catch(console.error);
