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
const testPhone = '918320594829';

async function sendTest() {
  console.log('====================================================');
  console.log(`Sending TEST message to ${testPhone}...`);
  console.log(`Template: ${templateName} (MARKETING, gu)`);
  console.log(`Header Image: ${bannerUrl}`);
  console.log('====================================================\n');

  const sendUrl = `https://graph.facebook.com/${graphVer}/${phoneId}/messages`;
  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: testPhone,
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

  const res = await fetch(sendUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log('Meta API Response:\n', JSON.stringify(data, null, 2));

  if (data.messages && data.messages[0]?.id) {
    const wamid = data.messages[0].id;
    console.log(`\n✅ TEST MESSAGE SENT SUCCESSFULLY!`);
    console.log(`Provider Message ID (WAMID): ${wamid}`);

    // Persist to MongoDB
    const uri = env.PROD_MONGO_URI || env.MONGO_URI;
    if (uri) {
      const client = new MongoClient(uri);
      await client.connect();
      const db = client.db('ekdujekeliye');

      const maskedPhone = testPhone.slice(0, 4) + '****' + testPhone.slice(-2);
      const idempotencyKey = `TEST_BHAVNAGAR_1DAY_${Date.now()}`;

      await db.collection('whatsapp_messages').insertOne({
        recipientPhone: testPhone,
        maskedPhone,
        customerName: 'Jaynesh (Test)',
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
      console.log('Saved to whatsapp_messages collection for tracking.');
      await client.close();
    }
  } else {
    console.error('❌ Failed to send test message:', data.error);
  }
}

sendTest().catch(console.error);
