/**
 * PURPOSE: WhatsApp Broadcast for 25 Oct 2026 Post-Event Memories & Feedback
 * TEMPLATE: edkl_post_event_memories_feedback_v1 (UTILITY, Language: en_US)
 *   - BODY: Welcome + Event Name + Memories Ready + Registration ID + Thank You
 *   - BUTTON 0: View Event Photos (https://www.ekdujekeliye.in/gallery/{{1}})
 *   - BUTTON 1: Give Feedback (https://www.ekdujekeliye.in/feedback/{{1}})
 * AUDIENCE: All Approved Registrations for 25 Oct 2026 (~2,608 couples)
 * SAFETY: Defaults to --dry-run. Requires --execute to send live messages.
 * IDEMPOTENCY: Checkpoints to scripts/broadcast_state_25oct_post_event.json and MongoDB whatsapp_messages.
 */

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const envContent = fs.readFileSync('backend/.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const TEMPLATE_NAME = 'edkl_post_event_memories_feedback_v1';
const TEMPLATE_LANGUAGE = 'en_US';
const STATE_FILE = path.resolve('backend/scripts/broadcast_state_25oct_post_event.json');
const LOG_FILE = path.resolve('backend/scripts/broadcast_25oct_post_event.log');

const WABA_ID = env.WHATSAPP_WABA_ID;
const PHONE_NUMBER_ID = env.WHATSAPP_PHONE_NUMBER_ID;
const ACCESS_TOKEN = env.WHATSAPP_ACCESS_TOKEN;
const MONGO_URI = env.PROD_MONGO_URI || env.MONGO_URI;

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  try {
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
  } catch (_) {}
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function loadState() {
  if (fs.existsSync(STATE_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    } catch (_) {}
  }
  return {
    templateName: TEMPLATE_NAME,
    startedAt: null,
    completedAt: null,
    total: 0,
    sent: {},
    failed: {},
    skipped: {}
  };
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
}

async function sendTemplateMessage(recipientPhone, customerName, eventName, registrationId) {
  const cleanPhone = String(recipientPhone).replace(/\D/g, '');
  const fullPhone = cleanPhone.startsWith('91') && cleanPhone.length === 12 ? cleanPhone : `91${cleanPhone.slice(-10)}`;
  const sendUrl = `https://graph.facebook.com/v26.0/${PHONE_NUMBER_ID}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: fullPhone,
    type: 'template',
    template: {
      name: TEMPLATE_NAME,
      language: { code: TEMPLATE_LANGUAGE },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: customerName },
            { type: 'text', text: eventName },
            { type: 'text', text: registrationId }
          ]
        },
        {
          type: 'button',
          sub_type: 'url',
          index: '0',
          parameters: [
            { type: 'text', text: registrationId }
          ]
        },
        {
          type: 'button',
          sub_type: 'url',
          index: '1',
          parameters: [
            { type: 'text', text: registrationId }
          ]
        }
      ]
    }
  };

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(sendUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.messages && data.messages[0]) {
        return { success: true, messageId: data.messages[0].id };
      }
      if (data.error && data.error.code === 131048) {
        await sleep(2000 * attempt);
        continue;
      }
      return { success: false, error: data.error?.message || JSON.stringify(data) };
    } catch (err) {
      if (attempt === 3) return { success: false, error: err.message };
      await sleep(1000 * attempt);
    }
  }
  return { success: false, error: 'MAX_RETRIES_EXCEEDED' };
}

async function main() {
  const args = process.argv.slice(2);
  const isExecute = args.includes('--execute');
  let limitArg = 0;
  let testPhone = null;

  for (const arg of args) {
    if (arg.startsWith('--limit=')) limitArg = parseInt(arg.split('=')[1], 10);
    if (arg.startsWith('--test-phone=')) testPhone = arg.split('=')[1].replace(/\D/g, '');
  }

  log('====================================================');
  log('📢 25 OCT 2026 POST-EVENT MEMORIES & FEEDBACK BROADCAST');
  log(`Mode: ${isExecute ? '🔴 LIVE EXECUTION' : '🟡 DRY RUN (Preview)'}`);

  const conn = await mongoose.createConnection(MONGO_URI).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const primaryDb = conn.useDb('ekdujekeliye');

  // 1. Fetch all approved registrations for 25 Oct (optimized projection)
  const subs = await octDb.collection('submission').find(
    { status: 'approved', isDeleted: { $ne: true } },
    { projection: { inquiryId: 1, husbandName: 1, wifeName: 1, surname: 1, phoneNumber: 1 } }
  ).sort({ inquiryId: 1 }).toArray();

  log(`Total Approved Registrations in Oct25 DB: ${subs.length}`);

  // 2. Fetch already sent records to prevent duplicates
  const alreadySent = await primaryDb.collection('whatsapp_messages').find({
    eventId: { $in: ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026', '2026-10-25'] },
    templateName: TEMPLATE_NAME,
    status: { $in: ['SENT', 'DELIVERED', 'READ'] }
  }).project({ inquiryId: 1 }).toArray();

  const sentInquirySet = new Set(alreadySent.map(m => m.inquiryId).filter(Boolean));
  log(`Already successfully delivered in previous runs: ${sentInquirySet.size}`);

  // Filter remaining recipients
  const state = loadState();
  const alreadyInState = new Set(Object.keys(state.sent || {}));

  const eligibleRecipients = [];
  for (const sub of subs) {
    const inq = (sub.inquiryId || '').trim().toUpperCase();
    if (!inq) continue;
    // User requested "send to all again with duplicate okay"
    // Only skip registrations already sent in the current live session
    if (alreadyInState.has(inq)) {
      continue;
    }
    const cleanPhone = (sub.phoneNumber || '').replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 10) continue;

    const husband = (sub.husbandName || '').trim();
    const wife = (sub.wifeName || '').trim();
    const surname = (sub.surname || '').trim();
    const customerName = husband && wife ? `${husband} & ${wife} ${surname}`.trim() : (husband || wife || 'Respected Couple');

    eligibleRecipients.push({
      inquiryId: inq,
      customerName,
      eventName: 'Ek Duje Ke Liye - World Record Couple Seminar',
      phone: cleanPhone,
      regId: sub._id
    });
  }

  log(`Pending Eligible Recipients to Dispatch: ${eligibleRecipients.length}`);

  if (testPhone) {
    const fullTestPhone = testPhone.startsWith('91') && testPhone.length === 12 ? testPhone : `91${testPhone.slice(-10)}`;
    log(`Testing on phone: ${fullTestPhone}`);
    if (isExecute) {
      const sample = eligibleRecipients[0] || {
        inquiryId: 'EKDL-TEST-01',
        customerName: 'Test Couple',
        eventName: 'Ek Duje Ke Liye - World Record Couple Seminar'
      };
      const testRes = await sendTemplateMessage(fullTestPhone, sample.customerName, sample.eventName, sample.inquiryId);
      log(`Test Result: ${JSON.stringify(testRes)}`);
    } else {
      log('Dry run: Test message not sent. Pass --execute to dispatch test.');
    }
    await conn.close();
    return;
  }

  if (!isExecute) {
    log('====================================================');
    log('DRY RUN COMPLETE.');
    log(`• Total approved in 25 Oct DB: ${subs.length}`);
    log(`• Already received: ${sentInquirySet.size}`);
    log(`• Ready to send: ${eligibleRecipients.length}`);
    log('Sample message variables for first recipient:');
    if (eligibleRecipients[0]) {
      log(JSON.stringify(eligibleRecipients[0], null, 2));
    }
    log('\nTo launch live broadcast dispatch, run:');
    log('node backend/scripts/broadcast_25oct_post_event.mjs --execute');
    log('Or test on a specific phone first:');
    log('node backend/scripts/broadcast_25oct_post_event.mjs --test-phone=918320594829 --execute');
    await conn.close();
    return;
  }

  // Live Execution
  const candidates = limitArg > 0 ? eligibleRecipients.slice(0, limitArg) : eligibleRecipients;
  log(`Starting live dispatch for ${candidates.length} recipients...`);
  state.startedAt = state.startedAt || new Date().toISOString();
  state.total = subs.length;

  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < candidates.length; i++) {
    const item = candidates[i];
    const res = await sendTemplateMessage(item.phone, item.customerName, item.eventName, item.inquiryId);

    if (res.success) {
      successCount++;
      state.sent[item.inquiryId] = {
        messageId: res.messageId,
        phone: item.phone,
        sentAt: new Date().toISOString()
      };

      // Persist to MongoDB whatsapp_messages
      const ledgerKey = `BCAST_POST_EVENT:25OCT_V2:${item.inquiryId}`;
      await primaryDb.collection('whatsapp_messages').updateOne(
        { idempotencyKey: ledgerKey },
        {
          $set: {
            messageId: `WA-MSG-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            eventId: 'prog-25oct-mega-seminar-2026',
            inquiryId: item.inquiryId,
            recipientPhone: item.phone,
            recipientMasked: item.phone.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2'),
            templateName: TEMPLATE_NAME,
            templateLanguage: TEMPLATE_LANGUAGE,
            templateCategory: 'UTILITY',
            messageType: 'post_event',
            trigger: 'broadcast_25oct_post_event',
            executionSource: 'BROADCAST',
            providerMode: 'META',
            providerMessageId: res.messageId,
            status: 'SENT',
            sentAt: new Date(),
            updatedAt: new Date(),
            templateParameters: {
              customerName: item.customerName,
              eventName: item.eventName,
              registrationId: item.inquiryId,
              galleryToken: item.inquiryId,
              feedbackToken: item.inquiryId
            }
          },
          $setOnInsert: {
            createdAt: new Date(),
            idempotencyKey: ledgerKey
          }
        },
        { upsert: true }
      ).catch(err => log(`MongoDB ledger insert warning for ${item.inquiryId}: ${err.message}`));

      if ((i + 1) % 50 === 0 || i === candidates.length - 1) {
        log(`[${i + 1}/${candidates.length}] Sent to ${item.inquiryId} (${item.phone}). Total sent: ${successCount}, failed: ${failCount}`);
        saveState(state);
      }
    } else {
      failCount++;
      state.failed[item.inquiryId] = {
        phone: item.phone,
        error: res.error,
        failedAt: new Date().toISOString()
      };
      log(`[FAIL] ${item.inquiryId} (${item.phone}): ${res.error}`);
    }

    // Rate-limit throttle: 120ms between messages (~8 msgs/sec, safe under Meta 50/sec tier)
    await sleep(120);
  }

  state.completedAt = new Date().toISOString();
  saveState(state);
  log(`====================================================`);
  log(`BROADCAST FINISHED.`);
  log(`Total Sent Successfully: ${successCount}`);
  log(`Total Failed: ${failCount}`);
  await conn.close();
}

main().catch(err => {
  console.error('Fatal error in broadcast:', err);
  process.exit(1);
});
