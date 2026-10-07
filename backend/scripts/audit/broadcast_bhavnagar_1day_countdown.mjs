/**
 * Bhavnagar 1-Day Countdown Marketing Broadcast
 * Template: edkl_bhavnagar_1day_countdown_v1 (MARKETING, gu)
 * Header: Image (R2 hosted banner)
 * 
 * Usage:
 *   1. Dry Run / Audit:
 *      node --env-file=.env scripts/audit/broadcast_bhavnagar_1day_countdown.mjs
 * 
 *   2. Single Test Message:
 *      node --env-file=.env scripts/audit/broadcast_bhavnagar_1day_countdown.mjs --test=918320594829
 * 
 *   3. Live Send to DB Audience (556 contacts):
 *      node --env-file=.env scripts/audit/broadcast_bhavnagar_1day_countdown.mjs --execute
 * 
 *   4. Live Send to DB + CSV Audience (726 contacts):
 *      node --env-file=.env scripts/audit/broadcast_bhavnagar_1day_countdown.mjs --execute --include-csv
 */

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

const META_MKT_RATE = 0.82;
const META_MKT_GST = 0.9676;

async function run() {
  const isExecute = process.argv.includes('--execute');
  const includeCsv = process.argv.includes('--include-csv');
  const testArg = process.argv.find(a => a.startsWith('--test=') || a.startsWith('--test'));

  let testPhone = null;
  if (testArg) {
    if (testArg.includes('=')) {
      testPhone = testArg.split('=')[1].replace(/\D/g, '');
    } else {
      const idx = process.argv.indexOf(testArg);
      if (process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) {
        testPhone = process.argv[idx + 1].replace(/\D/g, '');
      } else {
        testPhone = '8320594829';
      }
    }
  }

  console.log('====================================================');
  console.log('BHAVNAGAR 1-DAY COUNTDOWN BROADCAST');
  console.log(`Mode: ${testPhone ? `🧪 TEST to ${testPhone}` : (isExecute ? '🔴 LIVE DISPATCH' : '🟡 DRY RUN / PREVIEW')}`);
  console.log(`Template: ${templateName} (MARKETING, gu)`);
  console.log(`Header Image: ${bannerUrl}`);
  console.log('====================================================\n');

  // Verify template status on Meta
  const wabaId = env.WHATSAPP_WABA_ID;
  const tUrl = `https://graph.facebook.com/${graphVer}/${wabaId}/message_templates?name=${templateName}&fields=name,status,category,language`;
  const tRes = await fetch(tUrl, { headers: { Authorization: `Bearer ${token}` } });
  const tData = await tRes.json();
  const templateMeta = tData.data?.find(t => t.name === templateName && t.language === 'gu');

  if (!templateMeta || templateMeta.status !== 'APPROVED') {
    console.error(`❌ Template not approved. Current status: ${templateMeta?.status || 'NOT FOUND'}`);
    process.exit(1);
  }
  console.log(`✓ Meta Template Status: ${templateMeta.status} (${templateMeta.category}, ${templateMeta.language})`);

  // Handle single test
  if (testPhone) {
    const fullTestPhone = testPhone.length === 10 ? `91${testPhone}` : testPhone;
    console.log(`\n🚀 Sending single TEST message to: ${fullTestPhone}...`);
    const sendRes = await fetch(`https://graph.facebook.com/${graphVer}/${phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: fullTestPhone,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'gu' },
          components: [
            {
              type: 'header',
              parameters: [{ type: 'image', image: { link: bannerUrl } }]
            }
          ]
        }
      })
    });
    const sData = await sendRes.json();
    console.log('Meta API Response:\n', JSON.stringify(sData, null, 2));
    return;
  }

  // Connect to DB
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('ekdujekeliye');

  // Collect audience
  const dbDocs = await db.collection('submission').find({
    $or: [{ programId: 'prog-2026-09-19' }, { programDate: '2026-09-19' }]
  }).toArray();

  const phoneMap = new Map();
  const statusBreakdown = { approved: 0, pending: 0, rejected: 0 };

  dbDocs.forEach(d => {
    const raw = d.phoneNumber || '';
    const clean = String(raw).replace(/\D/g, '').slice(-10);
    if (clean.length === 10 && !/^0{10}$/.test(clean)) {
      if (['approved', 'pending', 'rejected'].includes(d.status)) {
        statusBreakdown[d.status] = (statusBreakdown[d.status] || 0) + 1;
      }
      if (!phoneMap.has(clean)) {
        const hName = (d.husbandName || '').trim();
        const wName = (d.wifeName || '').trim();
        let displayName = 'દોસ્ત';
        if (hName && wName) displayName = `${hName} & ${wName}`;
        else if (hName) displayName = hName;
        else if (wName) displayName = wName;

        phoneMap.set(clean, {
          phone: clean,
          name: displayName,
          source: `DB (${d.status})`,
          status: d.status,
          inquiryId: d.inquiryId
        });
      }
    }
  });

  if (includeCsv) {
    const csvCandidates = ['../CSV/bhavnagar_contacts.csv', 'CSV/bhavnagar_contacts.csv'];
    const resolvedCsv = csvCandidates.find(p => fs.existsSync(p));
    if (resolvedCsv) {
      const csvContent = fs.readFileSync(resolvedCsv, 'utf8');
      csvContent.split(/\r?\n/).forEach(line => {
        const parts = line.split(',');
        const name = (parts[1] || '').trim();
        const clean = (parts[2] || '').replace(/\D/g, '').slice(-10);
        if (clean.length === 10 && !/^0{10}$/.test(clean) && !phoneMap.has(clean)) {
          phoneMap.set(clean, {
            phone: clean,
            name: name || 'દોસ્ત',
            source: 'CSV',
            status: 'inquiry',
            inquiryId: null
          });
        }
      });
    }
  }

  const allRecipients = Array.from(phoneMap.values());

  // Check already sent from DB
  const existingSent = await db.collection('whatsapp_messages').find({
    idempotencyKey: { $regex: '^BHAVNAGAR_08OCT_1DAY_' },
    status: { $in: ['SENT', 'DELIVERED', 'READ'] }
  }).project({ recipientPhone: 1 }).toArray();

  const sentPhones = new Set(existingSent.map(e => e.recipientPhone.replace(/\D/g, '').slice(-10)));
  const pendingRecipients = allRecipients.filter(r => !sentPhones.has(r.phone));

  console.log('Audience Summary:');
  console.log(`- DB Submissions: ${dbDocs.length} (Approved: ${statusBreakdown.approved}, Pending: ${statusBreakdown.pending}, Rejected: ${statusBreakdown.rejected})`);
  console.log(`- Unique Target Contacts: ${allRecipients.length}`);
  console.log(`- Already Dispatched: ${sentPhones.size}`);
  console.log(`- Pending to Dispatch: ${pendingRecipients.length}`);
  console.log(`- Estimated Cost: ₹${(pendingRecipients.length * META_MKT_RATE).toFixed(2)} (Base) / ₹${(pendingRecipients.length * META_MKT_GST).toFixed(2)} (incl. 18% GST)`);

  if (!isExecute) {
    console.log('\n🟡 DRY RUN COMPLETE. No live messages sent.');
    console.log('To execute live broadcast, run with --execute');
    await client.close();
    return;
  }

  console.log(`\n🔴 EXECUTING LIVE BROADCAST TO ${pendingRecipients.length} RECIPIENTS...`);

  let successCount = 0;
  let failureCount = 0;

  for (let i = 0; i < pendingRecipients.length; i++) {
    const rec = pendingRecipients[i];
    const fullPhone = `91${rec.phone}`;
    const idempotencyKey = `BHAVNAGAR_08OCT_1DAY_${rec.phone}`;

    try {
      const sendRes = await fetch(`https://graph.facebook.com/${graphVer}/${phoneId}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fullPhone,
          type: 'template',
          template: {
            name: templateName,
            language: { code: 'gu' },
            components: [
              {
                type: 'header',
                parameters: [{ type: 'image', image: { link: bannerUrl } }]
              }
            ]
          }
        })
      });

      const resData = await sendRes.json();
      if (resData.messages && resData.messages[0]?.id) {
        const wamid = resData.messages[0].id;
        successCount++;

        const maskedPhone = fullPhone.slice(0, 4) + '****' + fullPhone.slice(-2);
        const internalId = `WA-BCAST-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        await db.collection('whatsapp_messages').insertOne({
          messageId: internalId,
          recipientPhone: fullPhone,
          maskedPhone,
          customerName: rec.name,
          templateName,
          providerMessageId: wamid,
          wamid,
          trigger: 'bhavnagar_08oct_1day_countdown_broadcast',
          category: 'MARKETING',
          status: 'SENT',
          idempotencyKey,
          source: rec.source,
          inquiryId: rec.inquiryId,
          sentAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date()
        });

        console.log(`[${i + 1}/${pendingRecipients.length}] ✓ Sent to ${maskedPhone} (${rec.name}) - WAMID: ${wamid}`);
      } else {
        failureCount++;
        console.error(`[${i + 1}/${pendingRecipients.length}] ❌ Failed for ${rec.phone}:`, resData.error?.message);
      }
    } catch (err) {
      failureCount++;
      console.error(`[${i + 1}/${pendingRecipients.length}] ❌ Network error for ${rec.phone}:`, err.message);
    }

    // Rate-limiting delay: 50ms between sends (~20 msgs/sec)
    await new Promise(r => setTimeout(r, 50));
  }

  console.log('\n====================================================');
  console.log('BROADCAST EXECUTION COMPLETED');
  console.log(`Successfully Sent: ${successCount}`);
  console.log(`Failed: ${failureCount}`);
  console.log('====================================================');

  await client.close();
}

run().catch(console.error);
