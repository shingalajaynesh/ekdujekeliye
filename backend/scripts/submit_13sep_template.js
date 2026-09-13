import { env } from '../src/config/env.js';

async function submitTemplate() {
  const wabaId = env.WHATSAPP_WABA_ID;
  const templateName = 'edkl_13sep_special_evening_v1';
  console.log(`Submitting template "${templateName}" to Meta WABA ${wabaId} as UTILITY...`);

  const bodyText = `❤️ એક ખાસ સાંજ… તમારા ખાસ વ્યક્તિ સાથે ❤️

કેટલીક પળો એવી હોય છે, જે માત્ર પસાર થતી નથી…
એ યાદ બનીને હંમેશા આપણી સાથે રહે છે. ❤️

“એક બીજાને માટે” એવી જ એક સુંદર સાંજ છે, જ્યાં તમે તમારા જીવનના સૌથી ખાસ વ્યક્તિ સાથે પ્રેમ, લાગણી અને સંબંધની સુંદર પળોને ફરીથી જીવી શકશો. ✨

📌 કૃપા કરીને નીચેની મહત્વપૂર્ણ બાબતોનું ખાસ ધ્યાન રાખશો:

🪑 બેઠક વ્યવસ્થા — વહેલા તે પહેલાના ધોરણે રહેશે.

👑 આગળની 3 લાઈનો ખાસ મહેમાનો માટે આરક્ષિત રહેશે.

🚫 આ કાર્યક્રમ માત્ર Couples માટે છે — Single Entry અને Children માટે Entry નથી.

🎁 તમારા માટે એક નાનું Surprise Gift પણ છે!
અમારા Instagram Handle @brotherseventofficial ને Follow કરો અને Show દરમિયાન તમારું Surprise Gift મેળવો. ❤️🎁

🔗 Instagram Link:
https://www.instagram.com/brotherseventofficial/

🕗 Entry: રાત્રે 8:00 વાગ્યાથી શરૂ થશે.

અને પછી…
મળીએ 13 સપ્ટેમ્બર , એક એવી સાંજે જ્યાં બે દિલની વાતો અને એક સુંદર સંબંધની લાગણીઓ સાથે ઉજવાશે. ❤️

❤️ મળીએ 13 September…

“એક બીજાને માટે” — એક યાદગાર સાંજ માટે. ✨

આયોજક:
સોહમ ગોંડલિયા
Brothers Event

આપનો આભાર. 🙏❤️`;

  const payload = {
    name: templateName,
    category: 'UTILITY',
    language: 'gu',
    components: [
      {
        type: 'BODY',
        text: bodyText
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
      console.log('Status Response:\n', JSON.stringify(statusData, null, 2));
    }
  } catch (e) {
    console.error('Error submitting template:', e.message);
  }
}

submitTemplate().catch(console.error);
