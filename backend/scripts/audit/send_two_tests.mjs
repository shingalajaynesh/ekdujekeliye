import fs from 'fs';
import path from 'path';
import { MongoClient } from 'mongodb';

// Read .env
const envContent = fs.readFileSync(path.resolve('.env'), 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim().replace(/^"|"$/g, '');
  }
});

const token = env.WHATSAPP_ACCESS_TOKEN;
const phoneId = env.WHATSAPP_PHONE_NUMBER_ID;
const graphVer = env.META_GRAPH_API_VERSION || 'v26.0';
const bannerUrl = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/marketing/bhavnagar_08oct_1day_reminder.jpeg';
const templateName = 'edkl_bhavnagar_1day_countdown_v1';

const testNumbers = [
  { phone: '919724862222', name: 'Organizer Test (9724862222)' },
  { phone: '919723043224', name: 'Organizer Test (9723043224)' }
];

async function sendTestBatch() {
  console.log('====================================================');
  console.log(`Sending TEST messages to ${testNumbers.length} recipients...`);
  console.log(`Template: ${templateName} (MARKETING, gu)`);
  console.log(`Header Image: ${bannerUrl}`);
  console.log('====================================================\n');

  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('ekdujekeliye');

  for (const item of testNumbers) {
    const sendUrl = `https://graph.facebook.com/${graphVer}/${phoneId}/messages`;
    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: item.phone,
      type: 'template',
      template: {
        name: templateName,
        language: { code: 'gu' },
        components: [
          {
            type: 'header',
            parameters: [
              {
                type: 'image',
                image: {
                  link: bannerUrl
                }
              }
            ]
          }
        ]
      }
    };

    console.log(`Sending to: ${item.phone} (${item.name})...`);
    try {
      const res = await fetch(sendUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      console.log(`Meta API Response for ${item.phone}:`, JSON.stringify(data, null, 2));

      if (data.messages && data.messages[0]?.id) {
        const wamid = data.messages[0].id;
        console.log(`✅ SUCCESS! WAMID: ${wamid}\n`);

        const maskedPhone = item.phone.slice(0, 4) + '****' + item.phone.slice(-2);
        const idempotencyKey = `TEST_BHAVNAGAR_1DAY_${item.phone}_${Date.now()}`;

        await db.collection('whatsapp_messages').insertOne({
          recipientPhone: item.phone,
          maskedPhone,
          customerName: item.name,
          templateName,
          providerMessageId: wamid,
          wamid,
          trigger: 'test_bhavnagar_1day_reminder',
          category: 'MARKETING',
          status: 'SENT',
          idempotencyKey,
          sentAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date()
        });
      } else {
        console.error(`❌ FAILED for ${item.phone}:`, data.error);
      }
    } catch (err) {
      console.error(`❌ ERROR for ${item.phone}:`, err.message);
    }

    // Delay between sends
    await new Promise(r => setTimeout(r, 500));
  }

  await client.close();
  console.log('Finished test dispatches.');
}

sendTestBatch().catch(console.error);
