import { env } from '../src/config/env.js';

async function listTemplates() {
  const wabaId = env.WHATSAPP_WABA_ID;
  const url = `https://graph.facebook.com/v26.0/${wabaId}/message_templates?limit=100`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const data = await res.json();
  if (data.data) {
    console.log(`Found ${data.data.length} templates:`);
    data.data.forEach(t => {
      console.log(`- ${t.name} [${t.category}] (${t.language}): ${t.status}`);
    });
  } else {
    console.log('Error fetching templates:', JSON.stringify(data, null, 2));
  }
}

listTemplates().catch(console.error);
