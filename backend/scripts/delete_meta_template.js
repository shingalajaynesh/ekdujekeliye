import { env } from '../src/config/env.js';

async function deleteTemplate() {
  const templateName = process.argv[2] || 'edkl_13sep_special_evening_v1';
  console.log(`Deleting template "${templateName}" from Meta WABA...`);
  const res = await fetch(`https://graph.facebook.com/v26.0/${env.WHATSAPP_WABA_ID}/message_templates?name=${templateName}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const data = await res.json();
  console.log('Delete Response:', JSON.stringify(data, null, 2));
}

deleteTemplate().catch(console.error);
