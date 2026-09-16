/**
 * Bhavnagar 19 September Marketing Broadcast Script
 * 
 * Audience: bhavnagar_contacts.csv (172 unique contacts)
 * Template: edkl_bhavnagar_19sep_invite_v1 (Category: MARKETING, Language: gu)
 * Header: Image (Bhavnagar Event Banner)
 * Personalization: {{1}} = Contact Name (from CSV)
 * 
 * Usage:
 *   1. Dry Run / Audit & Cost Estimation:
 *      node --env-file=backend/.env backend/scripts/broadcast_bhavnagar_marketing.js
 * 
 *   2. Send Live Test Message to Admin / Specific Number:
 *      node --env-file=backend/.env backend/scripts/broadcast_bhavnagar_marketing.js --test=918320594829
 * 
 *   3. Execute Live Broadcast to all Bhavnagar Contacts:
 *      node --env-file=backend/.env backend/scripts/broadcast_bhavnagar_marketing.js --execute
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

const TEMPLATE_NAME = 'edkl_bhavnagar_19sep_invite_v1';
const BANNER_IMAGE_URL = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/marketing/bhavnagar_sept19_banner.jpeg';

// Meta pricing for India (Category: MARKETING)
const META_MARKETING_RATE_INR = 0.82; // Base per message delivered in India
const META_MARKETING_WITH_GST_INR = 0.97; // Approx with 18% GST

async function runBhavnagarBroadcast() {
  const isExecute = process.argv.includes('--execute');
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

  console.log('================================================================');
  console.log('BHAVNAGAR 19 SEPTEMBER — PERSONALIZED MARKETING BROADCAST');
  console.log(`Mode: ${testPhone ? `🧪 TEST MODE to ${testPhone}` : (isExecute ? '🔴 LIVE DISPATCH' : '🟡 DRY RUN / AUDIT')}`);
  console.log(`Template: ${TEMPLATE_NAME} (MARKETING, gu)`);
  console.log(`Header Image: ${BANNER_IMAGE_URL}`);
  console.log('================================================================\n');

  // 1. Check template status on Meta
  const wabaId = env.WHATSAPP_WABA_ID;
  const statusRes = await fetch(`https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${wabaId}/message_templates?name=${TEMPLATE_NAME}`, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const statusData = await statusRes.json();
  const template = statusData.data?.[0];

  console.log(`Meta Template Status: ${template?.status || 'NOT FOUND'} (Category: ${template?.category || 'N/A'}, Language: ${template?.language || 'N/A'})`);
  if (!template) {
    console.error(`❌ Template "${TEMPLATE_NAME}" not found on Meta WABA.`);
    process.exit(1);
  }

  if (template.status === 'REJECTED') {
    console.error(`❌ Template was REJECTED by Meta.`);
    if (template.rejected_reason) {
      console.error(`Reason:`, template.rejected_reason);
    }
    process.exit(1);
  }

  // 2. TEST Mode Execution
  if (testPhone) {
    if (template.status !== 'APPROVED') {
      console.warn(`\n⚠️ Warning: Template status is "${template.status}" on Meta.`);
      console.warn(`Meta requires templates to be "APPROVED" before live delivery succeeds.`);
    }

    const clean10 = testPhone.slice(-10);
    const fullTestPhone = `91${clean10}`;
    const testRecipientName = 'Jayneshbhai (Test)';

    console.log(`\n🚀 Sending single TEST message to: ${fullTestPhone}`);
    console.log(`Personalized Variable {{1}}: "${testRecipientName}"`);

    const sendUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: fullTestPhone,
      type: 'template',
      template: {
        name: TEMPLATE_NAME,
        language: { code: template.language || 'gu' },
        components: [
          {
            type: 'header',
            parameters: [
              {
                type: 'image',
                image: {
                  link: BANNER_IMAGE_URL
                }
              }
            ]
          },
          {
            type: 'body',
            parameters: [
              {
                type: 'text',
                text: testRecipientName
              }
            ]
          }
        ]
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
      console.log('\nMeta API Response:\n', JSON.stringify(data, null, 2));

      if (data.messages && data.messages[0]?.id) {
        console.log(`\n✅ TEST MESSAGE SENT SUCCESSFULLY!`);
        console.log(`Provider Message ID (WAMID): ${data.messages[0].id}`);
      } else {
        console.error(`\n❌ Failed to send test: ${data.error?.message || 'Unknown error'}`);
      }
    } catch (err) {
      console.error('Error sending test message:', err.message);
    }
    return;
  }

  // 3. Connect to Database for Idempotency
  const dbUri = env.PROD_MONGO_URI || env.MONGO_URI;
  let db = null;
  try {
    await mongoose.connect(dbUri, { family: 4 });
    db = mongoose.connection.db;
    console.log(`Connected to database: ${mongoose.connection.name}`);
  } catch (err) {
    console.warn(`Database connection note: ${err.message}. Proceeding without local persistence.`);
  }

  // 4. Parse CSV
  const csvCandidates = [
    path.resolve(process.cwd(), 'CSV/bhavnagar_contacts.csv'),
    path.resolve(process.cwd(), '../CSV/bhavnagar_contacts.csv'),
    'D:/WEBSITE DEVELOPMENT/ekdujekeliye/CSV/bhavnagar_contacts.csv'
  ];
  const resolvedPath = csvCandidates.find(p => fs.existsSync(p));

  if (!resolvedPath) {
    console.error('CSV file not found.');
    process.exit(1);
  }

  const content = fs.readFileSync(resolvedPath, 'utf8');
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  const dataLines = lines.filter(l => !l.startsWith('Bhavnagar Contact List') && !l.startsWith('City,Name,Mobile Number'));

  const phoneMap = new Map();
  let invalidCount = 0;

  dataLines.forEach((line) => {
    const parts = line.split(',').map(s => s.trim().replace(/^"|"$/g, ''));
    const city = parts[0] || 'Bhavnagar';
    const name = parts[1] || '';
    const rawMobile = parts[2] || '';
    const clean = rawMobile.replace(/\D/g, '').slice(-10);

    if (!clean || clean.length !== 10 || /^0{10}$/.test(clean) || /^1{10}$/.test(clean)) {
      invalidCount++;
    } else {
      if (!phoneMap.has(clean)) {
        // Personalization name logic:
        // Use name if available, otherwise default to friendly 'દોસ્ત'
        const displayName = name.trim() || 'દોસ્ત';
        phoneMap.set(clean, {
          name: displayName,
          rawName: name,
          city,
          phone: clean,
          rawPhone: rawMobile
        });
      }
    }
  });

  const uniqueRecipients = Array.from(phoneMap.values());

  // Check already sent from database
  let pendingRecipients = uniqueRecipients;
  let alreadySentCount = 0;

  if (db) {
    const existing = await db.collection('whatsapp_messages').find({
      idempotencyKey: { $regex: '^BHAVNAGAR_19SEP_' },
      status: { $in: ['SENT', 'DELIVERED', 'READ'] }
    }).project({ recipientPhone: 1, idempotencyKey: 1 }).toArray();

    const alreadySentPhones = new Set(existing.map(e => e.recipientPhone.replace(/\D/g, '').slice(-10)));
    alreadySentCount = alreadySentPhones.size;
    pendingRecipients = uniqueRecipients.filter(r => !alreadySentPhones.has(r.phone));
  }

  // 5. Cost Breakdown
  const totalBaseCost = (uniqueRecipients.length * META_MARKETING_RATE_INR).toFixed(2);
  const totalWithGst = (uniqueRecipients.length * META_MARKETING_WITH_GST_INR).toFixed(2);

  console.log('\n================================================================');
  console.log('AUDIENCE & MARKETING COST SUMMARY');
  console.log('================================================================');
  console.log(`Total CSV Data Rows    : ${dataLines.length}`);
  console.log(`Unique Valid Contacts  : ${uniqueRecipients.length}`);
  console.log(`Invalid Phone Numbers  : ${invalidCount}`);
  console.log(`Already Sent in DB     : ${alreadySentCount}`);
  console.log(`Pending to Dispatch    : ${pendingRecipients.length}`);
  console.log('----------------------------------------------------------------');
  console.log(`Meta Marketing Rate/Msg : ~₹${META_MARKETING_RATE_INR} (Base) / ~₹${META_MARKETING_WITH_GST_INR} (with GST)`);
  console.log(`Total Campaign Base Cost: ₹${totalBaseCost}`);
  console.log(`Total Estimated Cost    : ₹${totalWithGst} (incl. 18% GST)`);
  console.log('================================================================\n');

  // Preview first 5 personalized messages
  console.log('Sample Personalized Messages (First 5):');
  uniqueRecipients.slice(0, 5).forEach((rec, idx) => {
    console.log(`  [${idx + 1}] ${rec.name} (${rec.phone}) -> "❤️ કેમ છો ${rec.name}, તમારો દોસ્ત Manish Vaghasiya વાત કરું છું..."`);
  });

  if (!isExecute) {
    console.log('\n================================================================');
    console.log('🟡 DRY RUN / AUDIT COMPLETE (No messages were sent)');
    console.log('----------------------------------------------------------------');
    console.log('Next Steps:');
    console.log('1. Verify Meta Template Approval:');
    console.log('   node --env-file=backend/.env backend/scripts/check_bhavnagar_status.js');
    console.log('2. Send a Live Test Message to your phone:');
    console.log('   node --env-file=backend/.env backend/scripts/broadcast_bhavnagar_marketing.js --test=YOUR_PHONE_NUMBER');
    console.log('3. Once approved and tested, execute live broadcast:');
    console.log('   node --env-file=backend/.env backend/scripts/broadcast_bhavnagar_marketing.js --execute');
    console.log('================================================================\n');

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    return;
  }

  // 6. Live Execution Guard
  if (template.status !== 'APPROVED') {
    console.error(`\n❌ Cannot execute live broadcast: Template "${TEMPLATE_NAME}" is currently "${template.status}" (must be APPROVED).`);
    process.exit(1);
  }

  console.log(`\n🚀 STARTING LIVE BROADCAST DISPATCH to ${pendingRecipients.length} recipients...`);
  const sendUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  let sent = 0;
  let failed = 0;
  const dispatchLogs = [];

  for (let i = 0; i < pendingRecipients.length; i++) {
    const rec = pendingRecipients[i];
    const fullPhone = `91${rec.phone}`;

    try {
      const res = await fetch(sendUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fullPhone,
          type: 'template',
          template: {
            name: TEMPLATE_NAME,
            language: { code: template.language || 'gu' },
            components: [
              {
                type: 'header',
                parameters: [
                  {
                    type: 'image',
                    image: {
                      link: BANNER_IMAGE_URL
                    }
                  }
                ]
              },
              {
                type: 'body',
                parameters: [
                  {
                    type: 'text',
                    text: rec.name
                  }
                ]
              }
            ]
          }
        })
      });

      const data = await res.json();

      if (data.messages && data.messages[0]?.id) {
        sent++;
        const wamid = data.messages[0].id;
        dispatchLogs.push({ phone: rec.phone, name: rec.name, status: 'SENT', wamid });

        if (db) {
          const masked = fullPhone.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2');
          await db.collection('whatsapp_messages').insertOne({
            messageId: wamid,
            providerMessageId: wamid,
            recipientPhone: fullPhone,
            recipientMasked: masked,
            templateName: TEMPLATE_NAME,
            templateCategory: 'MARKETING',
            templateLanguage: template.language || 'gu',
            trigger: 'bhavnagar_marketing_broadcast',
            type: 'MARKETING_INVITATION',
            status: 'SENT',
            idempotencyKey: `BHAVNAGAR_19SEP_${rec.phone}`,
            templateParameters: { customerName: rec.name },
            sentAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
            payload: { name: rec.name, bannerUrl: BANNER_IMAGE_URL }
          });
        }
        process.stdout.write(`[${sent}/${pendingRecipients.length}] Sent to ${rec.name} (${rec.phone})\r`);
      } else {
        failed++;
        dispatchLogs.push({ phone: rec.phone, name: rec.name, status: 'FAILED', error: data.error?.message });
        console.error(`\nFailed for ${rec.phone} (${rec.name}):`, data.error?.message || 'Unknown error');
      }
    } catch (err) {
      failed++;
      dispatchLogs.push({ phone: rec.phone, name: rec.name, status: 'ERROR', error: err.message });
      console.error(`\nNetwork/system error for ${rec.phone}:`, err.message);
    }

    // Rate limit: 100ms
    await new Promise(r => setTimeout(r, 100));
  }

  console.log(`\n\n================================================================`);
  console.log(`BHAVNAGAR BROADCAST COMPLETE!`);
  console.log(`Successfully Sent: ${sent}`);
  console.log(`Failed           : ${failed}`);
  console.log(`================================================================`);

  // Save audit log
  const auditPath = path.resolve(process.cwd(), 'backups/bhavnagar_marketing_broadcast_audit.json');
  fs.mkdirSync(path.dirname(auditPath), { recursive: true });
  fs.writeFileSync(auditPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    template: TEMPLATE_NAME,
    bannerUrl: BANNER_IMAGE_URL,
    total: pendingRecipients.length,
    sent,
    failed,
    logs: dispatchLogs
  }, null, 2));

  console.log(`Audit log written to: ${auditPath}`);

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

runBhavnagarBroadcast().catch(console.error);
