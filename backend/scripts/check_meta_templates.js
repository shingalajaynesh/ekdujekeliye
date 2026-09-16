import { env } from '../src/config/env.js';

async function checkMetaTemplates() {
  const wabaId = env.WHATSAPP_WABA_ID;
  const url = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${wabaId}/message_templates?limit=100&fields=name,status,category,language,components,id`;
  
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const data = await res.json();
  if (data.error) {
    console.error('Meta Error:', data.error);
    return;
  }
  console.log(`Total Templates: ${data.data?.length || 0}`);
  for (const t of data.data || []) {
    console.log(`- ${t.name} [${t.category}] (${t.language}): ${t.status}`);
    const hdr = t.components?.find(c => c.type === 'HEADER');
    if (hdr) {
      console.log('   Header:', JSON.stringify(hdr));
    }
  }
}

checkMetaTemplates().catch(console.error);
