import { env } from '../src/config/env.js';

async function submitAndCheckGalleryTemplate() {
  const wabaId = env.WHATSAPP_WABA_ID;
  const templateName = 'edkl_vadodara_photos_utility_v1';
  console.log(`Submitting utility template "${templateName}" to Meta WABA ${wabaId}...`);

  const bodyText = `નમસ્તે {{1}},

13 સપ્ટેમ્બરના 'એક દુજે કે લિયે' વડોદરા કાર્યક્રમમાં ઉપસ્થિત રહેવા બદલ આપનો ખૂબ ખૂબ આભાર.

કાર્યક્રમ દરમિયાન લેવાયેલા સુંદર ફોટોગ્રાફ્સ હવે તૈયાર છે. આપ નીચે આપેલ લિંક પર ક્લિક કરીને ફોટા જોઈ અને ડાઉનલોડ કરી શકો છો:

🔗 https://events.samaro.ai/ek-dujhe-ke-liye-sep-2026/gallery/media

Thank you for attending Ek Duje Ke Liye Vadodara. Your event photo gallery is ready to view at the link above.

આભાર,
એક દુજે કે લિયે ટીમ`;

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
            ['Jayneshbhai']
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Photos',
            url: 'https://events.samaro.ai/ek-dujhe-ke-liye-sep-2026/gallery/media'
          }
        ]
      }
    ]
  };

  try {
    const res = await fetch(`https://graph.facebook.com/v26.0/${wabaId}/message_templates`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    console.log('Meta Submit Response:\n', JSON.stringify(data, null, 2));

    if (data.id) {
      console.log(`\nTemplate created with ID: ${data.id}. Checking status in 3 seconds...`);
      await new Promise(r => setTimeout(r, 3000));
      const statusRes = await fetch(`https://graph.facebook.com/v26.0/${wabaId}/message_templates?name=${templateName}`, {
        headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
      });
      const statusData = await statusRes.json();
      console.log('Template Status Query:\n', JSON.stringify(statusData, null, 2));
    }
  } catch (e) {
    console.error('Error submitting template:', e.message);
  }
}

submitAndCheckGalleryTemplate().catch(console.error);
