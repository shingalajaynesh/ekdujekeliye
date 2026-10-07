import fs from 'fs';
import path from 'path';

const envContent = fs.readFileSync(path.resolve('.env'), 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim().replace(/^"|"$/g, '');
  }
});

const wabaId = env.WHATSAPP_WABA_ID;
const token = env.WHATSAPP_ACCESS_TOKEN;
const graphVer = env.META_GRAPH_API_VERSION || 'v26.0';

async function check() {
  const templateName = 'edkl_bhavnagar_1day_countdown_v1';
  const url = `https://graph.facebook.com/${graphVer}/${wabaId}/message_templates?name=${templateName}&fields=name,status,category,language,rejected_reason,quality_score`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const data = await res.json();
  console.log('Result:', JSON.stringify(data, null, 2));
}

check().catch(console.error);
