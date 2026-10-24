import fs from 'fs';

const envContent = fs.readFileSync('.env', 'utf-8');
const wabaMatch = envContent.match(/WHATSAPP_WABA_ID=(.+)/);
const tokenMatch = envContent.match(/WHATSAPP_ACCESS_TOKEN=(.+)/);
const wabaId = wabaMatch ? wabaMatch[1].trim() : '';
const token = tokenMatch ? tokenMatch[1].trim() : '';

const templateName = 'edkl_gate_parking_guidance_v1';

async function submitAndCheck() {
  console.log(`Submitting template "${templateName}" as UTILITY (gu) to Meta WABA ${wabaId}...`);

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
      }
    ]
  };

  const url = `https://graph.facebook.com/v26.0/${wabaId}/message_templates`;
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

    const checkUrl = `https://graph.facebook.com/v26.0/${wabaId}/message_templates?name=${templateName}&fields=name,status,category,language,rejected_reason,quality_score`;
    const checkRes = await fetch(checkUrl, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const checkData = await checkRes.json();
    console.log('\n=== REAL-TIME META STATUS CHECK ===');
    console.log(JSON.stringify(checkData, null, 2));
  }
}

submitAndCheck().catch(console.error);
