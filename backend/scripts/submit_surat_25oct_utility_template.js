import fs from 'fs';

const envContent = fs.readFileSync('backend/.env', 'utf-8');
const wabaMatch = envContent.match(/WHATSAPP_WABA_ID=(.+)/);
const tokenMatch = envContent.match(/WHATSAPP_ACCESS_TOKEN=(.+)/);
const wabaId = wabaMatch ? wabaMatch[1].trim() : '';
const token = tokenMatch ? tokenMatch[1].trim() : '';

const templateName = 'edkl_surat_25oct_update_util_v1';

async function submitAndCheck() {
  console.log(`Submitting template "${templateName}" as UTILITY to Meta WABA ${wabaId}...`);

  const bodyText = `નમસ્કાર {{1}}, હું *મનીષ વઘાસિયા*. 🙏🏻

*Ek Duje Ke Liye* પરિવારના સભ્ય તરીકે આપના માટે એક મહત્વપૂર્ણ અપડેટ:

આપણા આગામી સુરત સેમિનારની તારીખ અને સ્થળ જાહેર કરવામાં આવ્યા છે:

✨ *EK DUJE KE LIYE – PRO EDITION* ✨
📅 તારીખ: 25 October 2026 | રવિવાર
⏰ સમય: બપોરે 1:30 વાગ્યે
📍 સ્થળ: ઇન્ડોર સ્ટેડિયમ, અઠવાલાઇન્સ, સુરત

આ સેમિનાર સંબંધિત વધુ વિગતો અને માહિતી માટે નીચે આપેલ લિંકની મુલાકાત લો:
🔗 https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026

સહાયતા માટે સંપર્ક: 9978078989 / 9274236995

આભાર,
*એક દુજે કે લિયે ટીમ*`;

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
            ['રાજેશભાઈ & ભાવનાબેન']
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
    console.log(`\nTemplate submitted with Meta ID: ${data.id}. Status: ${data.status || 'PENDING'}`);
    console.log('Waiting 5 seconds to query real-time review status from Meta...');
    await new Promise(r => setTimeout(r, 5000));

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
