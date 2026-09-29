/**
 * PURPOSE: Marketing Broadcast for Surat 25 October 2026 Pro Edition Seminar
 * TEMPLATE: edkl_surat_25oct_pro_invite_v1 (MARKETING, Gujarati, Body Only)
 * AUDIENCE: CSV/surat_approved_audience_3839.json (3,839 unique verified Surat couples)
 * SAFETY: Defaults to --dry-run. Requires --live --confirm-live for actual broadcast.
 * DAILY LIMIT SAFETY: Supports --limit (e.g. 1950 for Batch 1) to respect the 2,000 Meta API daily limit.
 * IDEMPOTENCY: Persists progress to CSV/broadcast_state_surat_25oct_pro.json. Skips already sent numbers.
 * ENVIRONMENT: Production Meta Cloud API
 */

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

const TEMPLATE_NAME = 'edkl_surat_25oct_pro_video_v1';
const META_MEDIA_ID = '1511378487462240';
const VIDEO_PUBLIC_URL = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/campaigns/surat-25oct-pro-hd-1686.mp4';
const STATE_FILE = path.resolve('CSV/broadcast_state_surat_25oct_pro.json');
const LOG_FILE = path.resolve('CSV/broadcast_surat_25oct_pro.log');
const AUDIENCE_FILE = path.resolve('CSV/surat_approved_audience_3839.json');

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
}

function loadAudience() {
  if (!fs.existsSync(AUDIENCE_FILE)) {
    throw new Error(`Audience file not found: ${AUDIENCE_FILE}`);
  }
  const raw = JSON.parse(fs.readFileSync(AUDIENCE_FILE, 'utf8'));
  return raw.couples || [];
}

function loadState(templateName) {
  if (fs.existsSync(STATE_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    } catch {
      // ignore
    }
  }
  return {
    templateName: templateName || TEMPLATE_NAME,
    totalAudience: 0,
    sent: {},   // phone -> { messageId, sentAt, name, isVip }
    failed: {}, // phone -> { error, failedAt, name, isVip }
    startedAt: null,
    completedAt: null
  };
}

function saveState(state) {
  const tmp = STATE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, STATE_FILE);
}

async function sendTemplateMessageWithRetry(recipientPhone, templateName = TEMPLATE_NAME, maxRetries = 3) {
  const fullPhone = recipientPhone.startsWith('91') && recipientPhone.length === 12
    ? recipientPhone
    : `91${recipientPhone.slice(-10)}`;

  const sendUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const isVideo = templateName.includes('video') || templateName.includes('couple_exp');
  const templateObj = {
    name: templateName,
    language: { code: 'gu' }
  };

  if (isVideo) {
    templateObj.components = [
      {
        type: 'header',
        parameters: [
          {
            type: 'video',
            video: META_MEDIA_ID ? { id: META_MEDIA_ID } : { link: VIDEO_PUBLIC_URL }
          }
        ]
      }
    ];
  }

  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: fullPhone,
    type: 'template',
    template: templateObj
  };

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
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
      if (res.status === 429 || data.error?.code === 130429 || data.error?.code === 80007) {
        const waitTime = attempt * 3000;
        log(`[RATE LIMIT] Phone ${fullPhone} hit 429. Backing off ${waitTime}ms (Attempt ${attempt}/${maxRetries})`);
        await new Promise(r => setTimeout(r, waitTime));
        continue;
      }

      if (!res.ok || data.error) {
        const errMsg = data.error?.message || `HTTP ${res.status}`;
        return { success: false, error: errMsg, code: data.error?.code, data };
      }

      const msgId = data.messages?.[0]?.id;
      return { success: true, messageId: msgId, data };
    } catch (err) {
      if (attempt === maxRetries) {
        return { success: false, error: err.message };
      }
      await new Promise(r => setTimeout(r, attempt * 1500));
    }
  }

  return { success: false, error: 'Max retries exhausted' };
}

async function syncMessageToAdminDb(db, recipient, messageId, status = 'SENT') {
  if (!db) return;
  try {
    const phone = recipient.phone;
    const clean10 = phone.replace(/\D/g, '').slice(-10);
    const maskedPhone = clean10.length === 10 ? `${clean10.slice(0, 2)}******${clean10.slice(-2)}` : phone;
    await db.collection('whatsapp_messages').updateOne(
      { idempotencyKey: `broadcast-surat-25oct-pro-${phone}` },
      {
        $set: {
          messageId: `WA-SURAT-PRO-${clean10}`,
          providerMessageId: messageId,
          recipientPhone: `91${clean10}`,
          recipientMasked: maskedPhone,
          customerName: recipient.name || 'Respected Couple',
          templateName: TEMPLATE_NAME,
          templateCategory: 'MARKETING',
          templateLanguage: 'gu',
          status: status,
          trigger: 'surat_25oct_pro_broadcast',
          isVip: Boolean(recipient.isVip),
          content: `✨ EK DUJE KE LIYE – PRO EDITION ✨\n📅 25 October 2026 | Sunday\n⏰ 1:30 PM\n📍 Indoor Stadium, Surat\n3,400 Couples સાથે વિશાળ Couple Experience અને Guinness World Records™ Attempt`,
          templateParameters: {
            customerName: recipient.name || 'Respected Couple'
          },
          sentAt: new Date(),
          updatedAt: new Date()
        },
        $setOnInsert: {
          createdAt: new Date()
        }
      },
      { upsert: true }
    );
  } catch (err) {
    // Non-blocking
  }
}

async function run() {
  const args = process.argv.slice(2);
  const isLive = args.includes('--live');
  const isConfirmed = args.includes('--confirm-live');
  const dryRun = !isLive || !isConfirmed;

  const limitIdx = args.indexOf('--limit');
  const sendLimit = limitIdx !== -1 ? parseInt(args[limitIdx + 1], 10) : Infinity;

  const delayIdx = args.indexOf('--delay');
  const delayMs = delayIdx !== -1 ? parseInt(args[delayIdx + 1], 10) : 250;

  const templateArgIdx = args.indexOf('--template');
  const activeTemplate = templateArgIdx !== -1 ? args[templateArgIdx + 1] : TEMPLATE_NAME;
  const isVideo = activeTemplate.includes('video');

  console.log('================================================================');
  console.log('EK DUJE KE LIYE — SURAT 25 OCT PRO EDITION BROADCAST');
  console.log('================================================================');
  console.log(`MODE            : ${dryRun ? 'DRY-RUN (Safe Simulation)' : 'LIVE BROADCAST (Real WhatsApp Messages)'}`);
  console.log(`TEMPLATE        : ${activeTemplate} (MARKETING, gu)`);
  console.log(`VIDEO HEADER    : ${isVideo ? (META_MEDIA_ID ? `Meta Media ID [${META_MEDIA_ID}]` : VIDEO_PUBLIC_URL) : 'NONE'}`);
  console.log(`SEND LIMIT      : ${sendLimit === Infinity ? 'ALL (3,839 Recipients in One Go)' : sendLimit}`);
  console.log(`RATE DELAY      : ${delayMs}ms between dispatches`);
  console.log(`STATE FILE      : ${STATE_FILE}`);
  console.log('================================================================\n');

  const testIdx = args.indexOf('--test');
  const testPhone = testIdx !== -1 ? args[testIdx + 1] : null;

  if (testPhone) {
    console.log(`🧪 SENDING SINGLE TEST MESSAGE TO: ${testPhone}`);
    console.log(`Template     : ${activeTemplate}`);
    console.log(`Video Header : ${isVideo ? (META_MEDIA_ID ? `Meta Media ID [${META_MEDIA_ID}]` : VIDEO_PUBLIC_URL) : 'None'}\n`);
    const res = await sendTemplateMessageWithRetry(testPhone, activeTemplate);
    console.log('Result:', JSON.stringify(res, null, 2));
    if (res.success) {
      console.log(`\n✓ Test message sent successfully! Message ID: ${res.messageId}`);
    } else {
      console.error(`\n❌ Test message failed: ${res.error}`);
    }
    process.exit(res.success ? 0 : 1);
  }

  const audience = loadAudience();
  const state = loadState(activeTemplate);
  state.totalAudience = audience.length;

  log(`Loaded ${audience.length} unique Surat couples from audience file.`);
  log(`State currently has ${Object.keys(state.sent).length} already sent, ${Object.keys(state.failed).length} failed.`);

  // Connect to DB for message tracking
  let db = null;
  const dbUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI || env.MONGO_URI;
  if (!dryRun && dbUri) {
    try {
      const conn = await mongoose.createConnection(dbUri).asPromise();
      db = conn.db;
      log('Connected to MongoDB for Super Admin WhatsApp Center message tracking.');
    } catch (e) {
      log(`MongoDB tracking warning: ${e.message}`);
    }
  }

  const pending = audience.filter(c => !state.sent[c.phone]);
  log(`Remaining pending recipients: ${pending.length}`);

  if (pending.length === 0 && Object.keys(state.failed).length === 0) {
    log('All recipients in audience have already been processed! Nothing to send.');
    process.exit(0);
  }

  const toProcess = pending.slice(0, sendLimit);
  log(`This batch will process: ${toProcess.length} recipients.`);

  if (dryRun) {
    console.log('\n--- DRY RUN PREVIEW (First 5 recipients) ---');
    toProcess.slice(0, 5).forEach((c, idx) => {
      console.log(`[${idx + 1}] Phone: ${c.fullPhone} | Name: "${c.name}" | VIP: ${c.isVip ? 'YES' : 'NO'}`);
    });
    console.log('\nTo execute live broadcast for all 3,839 in one run, execute:');
    console.log(`node backend/scripts/broadcast_surat_25oct_pro.js --live --confirm-live`);
    process.exit(0);
  }

  if (!state.startedAt) state.startedAt = new Date().toISOString();

  let sentInThisRun = 0;
  let failedInThisRun = 0;

  for (let i = 0; i < toProcess.length; i++) {
    const c = toProcess[i];
    const progress = `[${i + 1}/${toProcess.length}]`;

    const res = await sendTemplateMessageWithRetry(c.phone, activeTemplate);

    if (res.success) {
      state.sent[c.phone] = {
        messageId: res.messageId,
        sentAt: new Date().toISOString(),
        name: c.name,
        isVip: c.isVip
      };
      delete state.failed[c.phone];
      sentInThisRun++;
      log(`${progress} SENT -> ${c.phone} (${c.name}) [MsgId: ${res.messageId}]`);
      await syncMessageToAdminDb(db, c, res.messageId, 'SENT');
    } else {
      state.failed[c.phone] = {
        error: res.error,
        code: res.code,
        failedAt: new Date().toISOString(),
        name: c.name,
        isVip: c.isVip
      };
      failedInThisRun++;
      log(`${progress} FAILED -> ${c.phone} (${c.name}) [Error: ${res.error}]`);
    }

    if ((i + 1) % 25 === 0 || i === toProcess.length - 1) {
      saveState(state);
    }

    if (delayMs > 0 && i < toProcess.length - 1) {
      await new Promise(r => setTimeout(r, delayMs));
    }
  }

  saveState(state);
  log(`\nFirst pass finished! Sent: ${sentInThisRun}, Failed: ${failedInThisRun}`);

  // AUTOMATIC RETRY SWEEP FOR FAILED CONTACTS
  const failedPhones = Object.keys(state.failed);
  let recoveredCount = 0;

  if (failedPhones.length > 0) {
    log(`\n================================================================`);
    log(`STARTING AUTOMATIC RETRY SWEEP FOR ${failedPhones.length} FAILED NUMBERS...`);
    log(`================================================================`);
    await new Promise(r => setTimeout(r, 4000)); // Brief pause before retry sweep

    for (let rIdx = 0; rIdx < failedPhones.length; rIdx++) {
      const phone = failedPhones[rIdx];
      const failInfo = state.failed[phone];
      const c = audience.find(x => x.phone === phone) || { phone, name: failInfo.name, isVip: failInfo.isVip };
      const progress = `[Retry ${rIdx + 1}/${failedPhones.length}]`;

      const res = await sendTemplateMessageWithRetry(phone, activeTemplate);
      if (res.success) {
        state.sent[phone] = {
          messageId: res.messageId,
          sentAt: new Date().toISOString(),
          name: c.name,
          isVip: c.isVip,
          recoveredOnRetry: true
        };
        delete state.failed[phone];
        recoveredCount++;
        log(`${progress} RECOVERED -> ${phone} (${c.name}) [MsgId: ${res.messageId}]`);
        await syncMessageToAdminDb(db, c, res.messageId, 'SENT');
      } else {
        log(`${progress} STILL FAILED -> ${phone} (${c.name}) [Error: ${res.error}]`);
      }

      if (delayMs > 0 && rIdx < failedPhones.length - 1) {
        await new Promise(r => setTimeout(r, delayMs));
      }
    }

    saveState(state);
    log(`Retry sweep completed! Recovered: ${recoveredCount}/${failedPhones.length}`);
  }

  state.completedAt = new Date().toISOString();
  saveState(state);

  const totalSuccess = Object.keys(state.sent).length;
  const totalStillFailed = Object.keys(state.failed).length;
  const costEstimate = (totalSuccess * 0.972).toFixed(2);

  log('\n================================================================');
  log('FINAL BROADCAST CAMPAIGN REPORT');
  log('================================================================');
  log(`Total Audience   : ${audience.length} Surat Verified Couples`);
  log(`Successfully Sent: ${totalSuccess} (${((totalSuccess / audience.length) * 100).toFixed(1)}%)`);
  log(`Permanently Failed: ${totalStillFailed}`);
  log(`Est. Meta Cost   : ~₹${costEstimate} INR (including 18% GST)`);
  log(`Completed At     : ${state.completedAt}`);
  log('================================================================\n');

  process.exit(0);
}

run().catch(err => {
  log(`FATAL ERROR: ${err.message}`);
  process.exit(1);
});
