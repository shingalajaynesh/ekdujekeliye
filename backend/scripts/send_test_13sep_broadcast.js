import { env } from '../src/config/env.js';

async function sendTest13SepBroadcast() {
  const recipient = process.argv[2] || '918320594829';
  const cleanPhone = recipient.replace(/\D/g, '');
  const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  const templateName = process.argv[3] || 'edkl_13sep_special_evening_mkt_v1';

  console.log('====================================================');
  console.log('SENDING TEST 13 SEP BROADCAST MESSAGE');
  console.log('====================================================');
  console.log(`Recipient: ${fullPhone}`);
  console.log(`Template: ${templateName} (gu)`);
  console.log('====================================================\n');

  const wabaId = env.WHATSAPP_WABA_ID;
  const statusRes = await fetch(`https://graph.facebook.com/v26.0/${wabaId}/message_templates?name=${templateName}`, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const statusData = await statusRes.json();
  const template = statusData.data?.[0];

  console.log(`Template Status on Meta: ${template?.status || 'NOT FOUND'} (Category: ${template?.category})`);
  if (template?.status !== 'APPROVED') {
    console.error(`❌ Template is not approved yet (Current status: ${template?.status}). Cannot send.`);
    if (template?.rejected_reason) {
      console.error(`Rejected Reason: ${template?.rejected_reason}`);
    }
    process.exit(1);
  }

  const sendUrl = `https://graph.facebook.com/v26.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: fullPhone,
    type: 'template',
    template: {
      name: templateName,
      language: {
        code: 'gu'
      }
    }
  };

  try {
    const res = await fetch(sendUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    console.log('Meta API Response:\n', JSON.stringify(data, null, 2));

    if (data.messages && data.messages[0]?.id) {
      console.log(`\n✅ TEST MESSAGE SENT SUCCESSFULLY to ${fullPhone}!`);
      console.log(`Provider Message ID (WAMID): ${data.messages[0].id}`);
    } else {
      console.error(`\n❌ FAILED TO SEND:`, data.error?.message || 'Unknown error');
    }
  } catch (e) {
    console.error('Error sending message:', e.message);
  }
}

sendTest13SepBroadcast().catch(console.error);
