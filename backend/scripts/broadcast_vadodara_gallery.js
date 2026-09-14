/**
 * Vadodara Post-Event Photo Gallery Broadcast Script
 * 
 * Audience: Confirmed attendees (328 unique contacts) from Vadodara (Pandit Dindayal Upadhyay Nagargruh) show on 13-09-2026.
 * Photo Gallery Link: https://events.samaro.ai/ek-dujhe-ke-liye-sep-2026/gallery/media
 * Template: edkl_vadodara_photos_utility_v1 (Category: UTILITY)
 * 
 * Usage:
 *   1. Dry Run / Audit:
 *      node --env-file=backend/.env backend/scripts/broadcast_vadodara_gallery.js
 * 
 *   2. Send Live Test Message:
 *      node --env-file=backend/.env backend/scripts/broadcast_vadodara_gallery.js --test=918320594829
 * 
 *   3. Execute Live Broadcast:
 *      node --env-file=backend/.env backend/scripts/broadcast_vadodara_gallery.js --execute
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function broadcastVadodaraGallery() {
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

  const templateName = 'edkl_vadodara_photos_utility_v1';
  const galleryUrl = 'https://events.samaro.ai/ek-dujhe-ke-liye-sep-2026/gallery/media';

  console.log('================================================================');
  console.log(`VADODARA POST-EVENT GALLERY BROADCAST`);
  console.log(`Mode: ${testPhone ? `🧪 TEST MESSAGE to ${testPhone}` : (isExecute ? '🔴 LIVE DISPATCH' : '🟡 DRY RUN / AUDIT')}`);
  console.log(`Template: ${templateName} (UTILITY)`);
  console.log(`Gallery Link: ${galleryUrl}`);
  console.log('================================================================\n');

  // 1. Check template status on Meta
  const wabaId = env.WHATSAPP_WABA_ID;
  const statusRes = await fetch(`https://graph.facebook.com/v26.0/${wabaId}/message_templates?name=${templateName}`, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const statusData = await statusRes.json();
  const template = statusData.data?.[0];

  console.log(`Meta Template Status: ${template?.status || 'NOT FOUND'} (Category: ${template?.category || 'N/A'}, Language: ${template?.language || 'N/A'})`);
  if (!template) {
    console.error(`❌ Template "${templateName}" not found on Meta WABA.`);
    process.exit(1);
  }

  if ((isExecute || testPhone) && template.status !== 'APPROVED') {
    console.log(`\n⏳ Template "${templateName}" is currently "${template.status}".`);
    console.log(`Meta is still reviewing it. Once APPROVED, sending will succeed.`);
    if (template.status === 'REJECTED') {
      console.error(`Rejected reason:`, template.rejected_reason);
      process.exit(1);
    }
  }

  // 2. If TEST mode requested
  if (testPhone) {
    if (template.status !== 'APPROVED') {
      console.log(`\n⚠️ Note: Sending test while status is "${template.status}". Meta may reject until fully approved.`);
    }
    const fullTestPhone = testPhone.length === 10 ? `91${testPhone}` : testPhone;
    console.log(`\n🚀 Sending single TEST message to: ${fullTestPhone}...`);

    const sendUrl = `https://graph.facebook.com/v26.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: fullTestPhone,
      type: 'template',
      template: {
        name: templateName,
        language: { code: template.language || 'gu' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: 'Jayneshbhai (Test)' }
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
      console.log('Meta Send Response:', JSON.stringify(data, null, 2));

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
    console.warn(`Database connection note: ${err.message}.`);
  }

  // 4. Parse CSV
  const csvCandidates = [
    path.resolve(process.cwd(), '../CSV/Vadodara - Ek Duje Ke Liye-Replies-13-9-2026 16-32.csv'),
    path.resolve(process.cwd(), 'CSV/Vadodara - Ek Duje Ke Liye-Replies-13-9-2026 16-32.csv'),
    'd:/WEBSITE DEVELOPMENT/ekdujekeliye/CSV/Vadodara - Ek Duje Ke Liye-Replies-13-9-2026 16-32.csv'
  ];
  const resolvedPath = csvCandidates.find(p => fs.existsSync(p));

  if (!resolvedPath) {
    console.error('CSV file not found.');
    process.exit(1);
  }

  const content = fs.readFileSync(resolvedPath, 'utf8');
  const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
  const rows = lines.slice(1);

  const phoneMap = new Map();
  let invalidCount = 0;

  rows.forEach((row) => {
    const parts = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === ',' && !inQuotes) {
        parts.push(cur);
        cur = '';
      } else cur += ch;
    }
    parts.push(cur);

    const name = (parts[0] || '').replace(/^"|"$/g, '').trim();
    const rawPhone = (parts[1] || '').replace(/^"|"$/g, '').trim();
    const payStatus = (parts[10] || '').replace(/^"|"$/g, '').trim();

    let clean = rawPhone.replace(/\D/g, '');
    if (clean.length > 10) clean = clean.slice(-10);

    if (!clean || clean.length !== 10 || /^0{10}$/.test(clean) || /^1{10}$/.test(clean)) {
      invalidCount++;
    } else {
      if (!phoneMap.has(clean)) {
        phoneMap.set(clean, { name: name || 'Respected Couple', phone: clean, payStatus });
      }
    }
  });

  const uniqueRecipients = Array.from(phoneMap.values());

  // Check already sent from database
  let pendingRecipients = uniqueRecipients;
  if (db) {
    const existing = await db.collection('whatsapp_messages').find({
      idempotencyKey: { $regex: '^VADODARA_GALLERY_' },
      status: { $in: ['SENT', 'DELIVERED', 'READ'] }
    }).project({ recipientPhone: 1, idempotencyKey: 1 }).toArray();

    const alreadySentPhones = new Set(existing.map(e => e.recipientPhone.replace(/\D/g, '').slice(-10)));
    pendingRecipients = uniqueRecipients.filter(r => !alreadySentPhones.has(r.phone));
    console.log(`Total CSV Rows       : ${rows.length}`);
    console.log(`Unique Recipients    : ${uniqueRecipients.length}`);
    console.log(`Invalid Phone Numbers: ${invalidCount}`);
    console.log(`Already Sent in DB   : ${alreadySentPhones.size}`);
    console.log(`Pending to Send      : ${pendingRecipients.length}`);
  }

  // Cost Estimation
  const utilityRatePerMsg = 0.12;
  const marketingRatePerMsg = 0.82;
  const totalUtilityCost = (uniqueRecipients.length * utilityRatePerMsg).toFixed(2);
  const totalMarketingCost = (uniqueRecipients.length * marketingRatePerMsg).toFixed(2);

  console.log('\n--- ESTIMATED META WHATSAPP COST (INDIA) ---');
  console.log(`Total Recipients    : ${uniqueRecipients.length}`);
  console.log(`Utility Rate        : ~₹${utilityRatePerMsg} per msg  --> Total: ₹${totalUtilityCost}`);
  console.log(`Marketing Rate      : ~₹${marketingRatePerMsg} per msg  --> Total: ₹${totalMarketingCost}`);
  console.log(`Money Saved         : ₹${(totalMarketingCost - totalUtilityCost).toFixed(2)} (~85% savings)`);
  console.log('--------------------------------------------');

  if (!isExecute) {
    console.log('\n================================================================');
    console.log('🟡 DRY RUN / AUDIT COMPLETE');
    console.log(`Pending to receive: ${pendingRecipients.length}`);
    console.log('\nNext Steps:');
    console.log(`1. Test on single mobile:`);
    console.log(`   node --env-file=backend/.env backend/scripts/broadcast_vadodara_gallery.js --test=YOUR_PHONE_NUMBER`);
    console.log(`2. Launch live broadcast:`);
    console.log(`   node --env-file=backend/.env backend/scripts/broadcast_vadodara_gallery.js --execute`);
    console.log('================================================================');
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    return;
  }

  // 5. Live Execution
  if (template.status !== 'APPROVED') {
    console.error(`\n❌ Cannot execute live broadcast: Template "${templateName}" is currently "${template.status}" (must be APPROVED).`);
    process.exit(1);
  }

  console.log(`\n🚀 STARTING LIVE BROADCAST DISPATCH to ${pendingRecipients.length} recipients...`);
  const sendUrl = `https://graph.facebook.com/v26.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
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
            name: templateName,
            language: { code: template.language || 'gu' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: rec.name || 'Respected Couple' }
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
            templateName,
            templateCategory: 'UTILITY',
            templateLanguage: template.language || 'gu',
            trigger: 'vadodara_gallery_broadcast',
            type: 'POST_EVENT_GALLERY',
            status: 'SENT',
            idempotencyKey: `VADODARA_GALLERY_${rec.phone}`,
            templateParameters: { customerName: rec.name },
            sentAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
            payload: { name: rec.name, galleryUrl }
          });
        }
        process.stdout.write(`[${sent}/${pendingRecipients.length}] Sent to ${rec.name} (${rec.phone})\r`);
      } else {
        failed++;
        dispatchLogs.push({ phone: rec.phone, name: rec.name, status: 'FAILED', error: data.error?.message });
        console.error(`\nFailed for ${rec.phone}:`, data.error?.message || 'Unknown error');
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
  console.log(`BROADCAST COMPLETE!`);
  console.log(`Successfully Sent: ${sent}`);
  console.log(`Failed           : ${failed}`);
  console.log(`================================================================`);

  // Save audit log
  const auditPath = path.resolve(process.cwd(), 'backups/vadodara_gallery_broadcast_audit.json');
  fs.mkdirSync(path.dirname(auditPath), { recursive: true });
  fs.writeFileSync(auditPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    template: templateName,
    galleryUrl,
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

broadcastVadodaraGallery().catch(console.error);
