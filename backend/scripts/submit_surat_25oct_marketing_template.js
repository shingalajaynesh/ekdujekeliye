import fs from 'fs';

const envContent = fs.readFileSync('backend/.env', 'utf-8');
const wabaMatch = envContent.match(/WHATSAPP_WABA_ID=(.+)/);
const tokenMatch = envContent.match(/WHATSAPP_ACCESS_TOKEN=(.+)/);
const wabaId = wabaMatch ? wabaMatch[1].trim() : '';
const token = tokenMatch ? tokenMatch[1].trim() : '';

const templateName = 'edkl_surat_25oct_pro_invite_v1';

async function submitMarketingTemplate() {
  console.log(`Submitting template "${templateName}" as MARKETING to Meta WABA ${wabaId}...`);

  const bodyText = `ચાલો કોઈના સંબંધને સુધારવામાં સહભાગી બનીએ… ❤️
ચાલો દાંપત્ય જીવનને મઘમઘતું કરીએ… 💫

નમસ્કાર, હું *મનીષ વઘાસિયા*. 🙏🏻

તમે અગાઉ *Ek Duje Ke Liye* માં મારી સાથે જોડાયા હતા, એટલે તમે અમારા પરિવારનો ખાસ હિસ્સો છો. ❤️

હવે ફરી મળીએ —

✨ *EK DUJE KE LIYE – PRO EDITION* ✨
📅 25 October 2026 | Sunday
⏰ 1:30 PM
📍 Indoor Stadium, Surat

આ વખતે 3,400 Couples સાથે વિશાળ Couple Experience અને *વિશ્વ રેકોર્ડ પ્રયાસ (World Record Attempt)* માટેનો ખાસ પ્રયત્ન છે. 🌍❤️

તમારું એક Sharing કદાચ કોઈ Coupleના સંબંધમાં સુંદર બદલાવ લાવી શકે. ❤️
તો આજે જ તમારા Nears & Dears ને આજે જ આ લિંક મોકલીને તમે તેના દામપત્ય જીવનને મદદરૂપ બનો.

🔗 Registration:
https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026

📞 99780 78989 | 92742 36995 | 99049 36995

*25 Octoberએ ફરી મળીએ… ❤️*

પ્રેમ સાથે,
*મનીષ વઘાસિયા*`;

  const payload = {
    name: templateName,
    category: 'MARKETING',
    language: 'gu',
    components: [
      {
        type: 'BODY',
        text: bodyText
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
    console.log('Waiting 5 seconds to query review status from Meta...');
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

submitMarketingTemplate().catch(console.error);
