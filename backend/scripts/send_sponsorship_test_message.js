import fs from 'fs';
import path from 'path';

// Read .env directly
const envPath = path.resolve('.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
});

const TEMPLATES = ['edkl_sponsorship_pro_v2', 'edkl_sponsorship_brand_v1'];
const VIDEO_PUBLIC_URL = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/campaigns/ekduje-sponsorship-pro-25oct.mp4';
const PHONE_NUMBER_ID = env.WHATSAPP_PHONE_NUMBER_ID;
const ACCESS_TOKEN = env.WHATSAPP_ACCESS_TOKEN;
const API_VERSION = env.META_GRAPH_API_VERSION || 'v21.0';
const WABA_ID = env.WHATSAPP_WABA_ID;

// Parse CLI arguments:
// node send_sponsorship_test_message.js [phone] [--v1 | --v2]
const args = process.argv.slice(2);
let chosenTemplate = null;
if (args.includes('--v1')) chosenTemplate = 'edkl_sponsorship_brand_v1';
if (args.includes('--v2')) chosenTemplate = 'edkl_sponsorship_pro_v2';

const phoneArg = args.find(a => !a.startsWith('--'));
let recipientPhone = phoneArg || (env.WHATSAPP_TEST_RECIPIENTS || '918320594829').split(',')[0].trim();

// Normalize phone
let clean = recipientPhone.replace(/\D/g, '');
if (clean.length === 10) clean = '91' + clean;
if (clean.length === 11 && clean.startsWith('0')) clean = '91' + clean.slice(1);

async function getTemplateStatus(templateName) {
  const checkUrl = `https://graph.facebook.com/${API_VERSION}/${WABA_ID}/message_templates?name=${templateName}&fields=name,status,category,language,rejected_reason`;
  const res = await fetch(checkUrl, { headers: { Authorization: `Bearer ${ACCESS_TOKEN}` } });
  const data = await res.json();
  const t = data.data?.[0];
  return t ? t.status : 'UNKNOWN';
}

async function sendTestMessage() {
  console.log('================================================================');
  console.log('SENDING TEST MESSAGE: SPONSORSHIP MARKETING VIDEO TEMPLATE');
  console.log('================================================================');
  console.log(`Recipient  : +${clean}`);
  console.log(`Video URL  : ${VIDEO_PUBLIC_URL}`);
  console.log('================================================================\n');

  console.log('Querying template approval status on Meta:');
  const statuses = {};
  for (const t of TEMPLATES) {
    const s = await getTemplateStatus(t);
    statuses[t] = s;
    console.log(`  - ${t}: ${s}`);
  }

  let templateToUse = chosenTemplate;
  if (!templateToUse) {
    templateToUse = TEMPLATES.find(t => statuses[t] === 'APPROVED') || TEMPLATES[0];
  }

  const activeStatus = statuses[templateToUse];
  console.log(`\nTargeting template: '${templateToUse}' (Status: ${activeStatus})`);

  if (activeStatus !== 'APPROVED') {
    console.log(`\n⏳ Template '${templateToUse}' is currently '${activeStatus}'.`);
    console.log('Meta typically completes template review within 5 to 30 minutes.');
    console.log('You can re-run this command once the status flips to APPROVED:');
    console.log(`  node scripts/send_sponsorship_test_message.js ${clean}`);
    return { success: false, status: activeStatus };
  }

  const sendUrl = `https://graph.facebook.com/${API_VERSION}/${PHONE_NUMBER_ID}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: clean,
    type: 'template',
    template: {
      name: templateToUse,
      language: { code: 'gu' },
      components: [
        {
          type: 'header',
          parameters: [
            {
              type: 'video',
              video: {
                link: VIDEO_PUBLIC_URL
              }
            }
          ]
        }
      ]
    }
  };

  console.log('Dispatching test message via Meta Cloud API...');
  const res = await fetch(sendUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log('\nMeta API Dispatch Response:');
  console.log(JSON.stringify(data, null, 2));

  if (data.messages?.[0]?.id) {
    console.log(`\n✓ SUCCESS! Test message sent to +${clean}`);
    console.log(`WhatsApp Message ID: ${data.messages[0].id}`);
    return { success: true, messageId: data.messages[0].id };
  } else {
    console.error(`\n❌ Failed to send message: ${data.error?.message || 'Unknown error'}`);
    return { success: false, error: data.error };
  }
}

sendTestMessage().catch(err => {
  console.error('Fatal dispatch error:', err);
  process.exit(1);
});
