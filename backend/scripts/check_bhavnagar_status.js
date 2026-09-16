import { env } from '../src/config/env.js';

async function checkStatus() {
  const wabaId = env.WHATSAPP_WABA_ID;
  const res = await fetch(`https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${wabaId}/message_templates?name=edkl_bhavnagar_19sep_invite_v1`, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const data = await res.json();
  const t = data.data?.[0];
  console.log('Template:', t?.name);
  console.log('Status:', t?.status);
  console.log('Category:', t?.category);
  console.log('Language:', t?.language);
  if (t?.rejected_reason) {
    console.log('Rejected reason:', t.rejected_reason);
  }
}

checkStatus().catch(console.error);
