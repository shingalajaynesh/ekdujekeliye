import { env } from '../src/config/env.js';

async function checkStatus() {
  const templateName = process.argv[2] || 'edkl_13sep_special_evening_v1';
  const wabaId = env.WHATSAPP_WABA_ID;
  const res = await fetch(`https://graph.facebook.com/v26.0/${wabaId}/message_templates?name=${templateName}`, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const data = await res.json();
  const t = data.data?.[0];
  if (t) {
    console.log(`========================================`);
    console.log(`Template Name : ${t.name}`);
    console.log(`Status        : ${t.status}`);
    console.log(`Category      : ${t.category}`);
    console.log(`Language      : ${t.language}`);
    console.log(`ID            : ${t.id}`);
    if (t.rejected_reason) {
      console.log(`Rejected Reason: ${t.rejected_reason}`);
    }
    console.log(`========================================`);
  } else {
    console.log('No template found or error:', JSON.stringify(data, null, 2));
  }
}

checkStatus().catch(console.error);
