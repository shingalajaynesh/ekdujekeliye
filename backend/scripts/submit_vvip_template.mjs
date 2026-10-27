import fs from 'fs';
import path from 'path';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const WABA_ID = env.WHATSAPP_WABA_ID || '1058277913581760';
const PHONE_NUMBER_ID = env.WHATSAPP_PHONE_NUMBER_ID || '1212458621961809';
const ACCESS_TOKEN = env.WHATSAPP_ACCESS_TOKEN;

const TEMPLATE_NAME = 'edkl_vvip_stadium_guidance_v1';

async function main() {
  console.log(`Submitting template: [${TEMPLATE_NAME}] to Meta WABA [${WABA_ID}]...`);

  const payload = {
    name: TEMPLATE_NAME,
    language: 'gu',
    category: 'UTILITY',
    components: [
      {
        type: 'BODY',
        text: '💞 એક દુજે કે લિયે – વર્લ્ડ રેકોર્ડ કપલ સેમિનાર 💞\nવિશેષ VVIP અતિથિ પ્રવેશ અને પાર્કિંગ માર્ગદર્શન ✨\n\nનમસ્તે {{1}} 🙏,\n\'એક દુજે કે લિયે\' કાર્યક્રમમાં VVIP અતિથિ તરીકે આપનું હાર્દિક સ્વાગત છે. આપની વિશેષ સુવિધા અને સરળતા માટે તમામ જરૂરી વિગતો નીચે મુજબ છે:\n\n🔹 Entry: VVIP ({{2}})\n🔹 ગેટ: GATE B - VVIP Gate (ગેટ B)\n🔹 પાર્કિંગ: VVIP કાર પાર્કિંગ (PC)\n\n📍 સ્થળ લોકેશન (Venue Location):\nપંડિત દીનદયાળ ઉપાધ્યાય ઇન્ડોર સ્ટેડિયમ, અઠવાલાઇન્સ, સુરત\nhttps://maps.google.com/?q=Pandit+Dindayal+Upadhyay+Indoor+Stadium+Surat\n\n📞 આપના વિશેષ VVIP કોઓર્ડિનેટર:\n• Bhargav Zalavadiya: +91 95749 86862\n• Jaydeep Javaliya: +91 90338 57858\n\n👉 નોંધ: તમે સ્ટેડિયમ પહોંચો એટલે તરત જ આ નંબર પર સંપર્ક કરજો, આપની બધી જ વ્યવસ્થા અને સ્વાગત થઈ જશે.\n\n💫 ચાલો, સાથે મળીને આ સુંદર પ્રસંગને યાદગાર બનાવીએ! 💫',
        example: {
          body_text: [
            ['Sagarbhai Patil', 'EKDL-VVIP-01']
          ]
        }
      },
      {
        type: 'FOOTER',
        text: 'એક દુજે કે લિયે • Ek Duje Ke Liye'
      }
    ]
  };

  const res = await fetch(`https://graph.facebook.com/v26.0/${WABA_ID}/message_templates`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log('Submission Response:', JSON.stringify(data, null, 2));

  if (!res.ok) {
    if (data.error?.message?.includes('already exists')) {
      console.log('Template already exists, checking status...');
    } else {
      process.exit(1);
    }
  }

  const templateId = data.id;

  // Poll for approval status
  console.log('\nPolling Meta API for approval status...');
  let approved = false;
  for (let i = 1; i <= 20; i++) {
    await new Promise(r => setTimeout(r, 4000));
    const checkRes = await fetch(`https://graph.facebook.com/v26.0/${WABA_ID}/message_templates?name=${TEMPLATE_NAME}`, {
      headers: { 'Authorization': `Bearer ${ACCESS_TOKEN}` }
    });
    const checkData = await checkRes.json();
    const t = checkData.data?.find(x => x.name === TEMPLATE_NAME);
    console.log(`[Attempt ${i}/20] Status: ${t?.status || 'UNKNOWN'} | Category: ${t?.category || '-'}`);
    if (t?.status === 'APPROVED') {
      console.log(`\n🎉 TEMPLATE APPROVED! Template ID: ${t.id}`);
      approved = true;
      break;
    }
    if (t?.status === 'REJECTED') {
      console.log(`❌ TEMPLATE REJECTED! Reason: ${t.rejected_reason}`);
      break;
    }
  }

  if (!approved) {
    console.log('Still pending or rejected. Exiting seeder.');
  }
}

main().catch(console.error);
