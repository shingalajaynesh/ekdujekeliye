import { env } from '../../src/config/env.js';

async function checkMetaWaba() {
  console.log('Testing Meta Graph API connection...');
  console.log(`WABA ID: ${env.WHATSAPP_WABA_ID}`);
  console.log(`Phone ID: ${env.WHATSAPP_PHONE_NUMBER_ID}`);
  console.log(`API Version: ${env.META_GRAPH_API_VERSION}`);

  const url = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.WHATSAPP_WABA_ID}/message_templates?limit=10`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });

  const data = await res.json();
  console.log('HTTP Status:', res.status);
  if (data.error) {
    console.error('Meta API Error:', JSON.stringify(data.error, null, 2));
    return;
  }

  console.log(`Found ${(data.data || []).length} recent templates:`);
  for (const t of (data.data || [])) {
    console.log(` - ${t.name.padEnd(35)} [${t.status}] (${t.category}) lang=${t.language}`);
  }
}

checkMetaWaba().catch(console.error);
