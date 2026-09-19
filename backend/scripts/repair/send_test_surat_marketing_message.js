import { env } from '../../src/config/env.js';

const TEMPLATE_NAME = 'edkl_surat_25oct_couple_exp_v1';
const VIDEO_PUBLIC_URL = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/campaigns/surat-25oct-couples-teaser.mp4';

async function sendTestMessage() {
  const args = process.argv.slice(2);
  const toIdx = args.indexOf('--to');
  const targetPhoneArg = toIdx !== -1 && args[toIdx + 1] ? args[toIdx + 1] : (env.WHATSAPP_TEST_RECIPIENTS[0] || '918320594829');
  const cleanPhone = targetPhoneArg.replace(/\D/g, '');
  const recipient = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  console.log('====================================================');
  console.log('SENDING TEST MARKETING MESSAGE VIA META CLOUD API');
  console.log('====================================================');
  console.log(`Template Name: ${TEMPLATE_NAME}`);
  console.log(`Target Recipient: ${recipient}`);
  console.log(`Video Header URL: ${VIDEO_PUBLIC_URL}`);

  // 1. Check template status on Meta
  const tUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.WHATSAPP_WABA_ID}/message_templates?name=${TEMPLATE_NAME}`;
  const tRes = await fetch(tUrl, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const tData = await tRes.json();
  const template = (tData.data || [])[0];

  if (!template) {
    console.error(`❌ Template "${TEMPLATE_NAME}" not found on Meta WABA.`);
    process.exit(1);
  }

  console.log(`Template Status on Meta: [${template.status}]`);
  if (template.status !== 'APPROVED') {
    console.warn(`⚠️ Warning: Template status is currently "${template.status}".`);
    console.warn(`Meta Cloud API requires status to be "APPROVED" before live WhatsApp delivery will succeed.`);
    if (!args.includes('--force')) {
      console.log('To attempt delivery anyway, run with --force');
      return;
    }
  }

  // 2. Dispatch template message
  const sendUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: recipient,
    type: 'template',
    template: {
      name: TEMPLATE_NAME,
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

  console.log('\nDispatching message payload to Meta...');
  const res = await fetch(sendUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log(`HTTP Status: ${res.status}`);
  console.log('Meta API Response:\n', JSON.stringify(data, null, 2));

  if (data.messages && data.messages[0]) {
    console.log(`\n🎉 Test message dispatched successfully! Message ID: ${data.messages[0].id}`);
  } else if (data.error) {
    console.error(`\n❌ Error dispatching message:`, data.error.message);
  }
}

sendTestMessage().catch(console.error);
