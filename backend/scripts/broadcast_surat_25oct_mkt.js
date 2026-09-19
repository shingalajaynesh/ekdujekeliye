/**
 * PURPOSE: Marketing Broadcast for Surat 25 October 2026 Mega Seminar
 * TEMPLATE: edkl_surat_25oct_couple_exp_v1 (MARKETING, Gujarati, Video Header)
 * AUDIENCE: EKDK_ALL_NUMBER.pdf (4,762 unique verified couples)
 * SAFETY: Defaults to --dry-run. Requires --live --confirm-live for actual broadcast.
 * IDEMPOTENCY: Persists progress to CSV/broadcast_state_surat_25oct.json. Skips already sent numbers.
 * ENVIRONMENT: Production Meta Cloud API
 */

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

const TEMPLATE_NAME = 'edkl_surat_25oct_couple_exp_v1';
const VIDEO_PUBLIC_URL = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/campaigns/surat-25oct-couples-teaser.mp4';
const STATE_FILE = path.resolve('CSV/broadcast_state_surat_25oct.json');
const LOG_FILE = path.resolve('CSV/broadcast_surat_25oct.log');
const NAME_MAP_FILE = path.resolve('CSV/phone_to_name_map.json');

function loadAudience() {
  const jsonPath = path.resolve('CSV/cleaned_audience_4762.json');
  if (fs.existsSync(jsonPath)) {
    const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    return {
      totalPages: 77,
      testNumbers: ['9898989898', '9876543210', '9999999999'],
      recipients: raw.numbers || []
    };
  }
  throw new Error(`Audience file not found: ${jsonPath}`);
}

function loadState() {
  if (fs.existsSync(STATE_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    } catch {
      // ignore
    }
  }
  return {
    templateName: TEMPLATE_NAME,
    totalAudience: 0,
    sent: {},   // phone -> { messageId, sentAt }
    failed: {}, // phone -> { error, failedAt }
    startedAt: null,
    completedAt: null
  };
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
}

async function sendTemplateMessageWithRetry(recipientPhone, maxRetries = 3) {
  const fullPhone = recipientPhone.startsWith('91') && recipientPhone.length === 12
    ? recipientPhone
    : `91${recipientPhone.slice(-10)}`;

  const sendUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: fullPhone,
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
        // Rate limit hit: backoff
        const waitTime = attempt * 3000;
        console.warn(`[THROTTLE] Meta rate limit hit on ${recipientPhone}. Waiting ${waitTime}ms (Attempt ${attempt}/${maxRetries})...`);
        await new Promise(r => setTimeout(r, waitTime));
        continue;
      }

      if (!res.ok || data.error) {
        throw new Error(data.error?.message || `HTTP ${res.status}`);
      }

      return data.messages?.[0]?.id || 'OK';
    } catch (err) {
      if (attempt === maxRetries) {
        throw err;
      }
      await new Promise(r => setTimeout(r, 1000 * attempt));
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const isLive = args.includes('--live') && args.includes('--confirm-live');

  console.log('====================================================');
  console.log('SURAT 25 OCT 2026 MEGA SEMINAR MARKETING BROADCAST');
  console.log('====================================================');
  console.log(`MODE: ${isLive ? '🔴 LIVE DISPATCH' : '🟡 DRY-RUN / PREVIEW'}`);
  console.log(`TEMPLATE: ${TEMPLATE_NAME}`);
  console.log(`VIDEO HEADER: ${VIDEO_PUBLIC_URL}`);

  // 1. Verify Meta Template Status
  const tUrl = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.WHATSAPP_WABA_ID}/message_templates?name=${TEMPLATE_NAME}`;
  const tRes = await fetch(tUrl, {
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
  });
  const tData = await tRes.json();
  const template = (tData.data || [])[0];

  if (!template) {
    console.error(`❌ Error: Template "${TEMPLATE_NAME}" not found on Meta WABA.`);
    process.exit(1);
  }

  console.log(`Template Status on Meta: [${template.status}]`);
  if (template.status !== 'APPROVED') {
    console.error(`❌ Error: Template must be APPROVED before broadcasting. Current status: ${template.status}`);
    process.exit(1);
  }

  // 2. Extract & Validate Audience
  const { totalPages, testNumbers, recipients } = loadAudience();
  console.log(`\nAudience Summary:`);
  console.log(`  - Total Pages in PDF: ${totalPages}`);
  console.log(`  - Test / Dummy Numbers Excluded: ${testNumbers.length} (${testNumbers.join(', ')})`);
  console.log(`  - Verified Unique Recipients: ${recipients.length}`);

  // 3. Cost Estimate
  const costPerMsg = 0.88; // INR incl. typical rate
  const gstRate = 0.18;
  const totalBaseCost = recipients.length * costPerMsg;
  const totalCostWithGst = totalBaseCost * (1 + gstRate);

  console.log(`\nCost Projection:`);
  console.log(`  - Total Recipients: ${recipients.length.toLocaleString('en-IN')}`);
  console.log(`  - Rate per Message: ~₹${costPerMsg.toFixed(2)} + 18% GST`);
  console.log(`  - Estimated Total Campaign Cost: ~₹${totalCostWithGst.toFixed(2)} INR`);

  if (!isLive) {
    console.log('\n[DRY RUN COMPLETE] To launch the live broadcast, run:');
    console.log('  node backend/scripts/broadcast_surat_25oct_mkt.js --live --confirm-live');
    return;
  }

  // 4. Live Broadcast Execution with Idempotency State & MongoDB Integration
  let dbCol = null;
  const dbUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  if (dbUri) {
    try {
      const conn = await mongoose.createConnection(dbUri, { family: 4 }).asPromise();
      dbCol = conn.collection('whatsapp_messages');
      console.log(`Connected to database [${conn.name}] for live broadcast tracking.`);
    } catch (dbErr) {
      console.warn('Database connection warning:', dbErr.message);
    }
  }
  const phoneToName = fs.existsSync(NAME_MAP_FILE) ? JSON.parse(fs.readFileSync(NAME_MAP_FILE, 'utf8')) : {};

  const state = loadState();
  state.totalAudience = recipients.length;
  if (!state.startedAt) state.startedAt = new Date().toISOString();

  const alreadySentCount = Object.keys(state.sent).length;
  const pendingRecipients = recipients.filter(p => !state.sent[p]);

  console.log(`\n🚀 Launching LIVE broadcast!`);
  console.log(`  - Already Sent: ${alreadySentCount}`);
  console.log(`  - Remaining to Send: ${pendingRecipients.length}`);
  console.log(`  - State File: ${STATE_FILE}`);
  console.log(`  - Log File: ${LOG_FILE}\n`);

  let currentSent = alreadySentCount;
  let currentFail = Object.keys(state.failed).length;
  const CONCURRENCY = 5;

  for (let i = 0; i < pendingRecipients.length; i += CONCURRENCY) {
    const chunk = pendingRecipients.slice(i, i + CONCURRENCY);

    await Promise.all(
      chunk.map(async (phone) => {
        try {
          const msgId = await sendTemplateMessageWithRetry(phone);
          currentSent++;
          state.sent[phone] = { messageId: msgId, sentAt: new Date().toISOString() };
          delete state.failed[phone];
          fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] SUCCESS | ${phone} | ${msgId}\n`);

          if (dbCol) {
            const phone10 = phone.slice(-10);
            const fullPhone = `91${phone10}`;
            const masked = fullPhone.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2');
            const customerName = phoneToName[phone10] || 'Respected Couple';
            await dbCol.updateOne(
              { idempotencyKey: `SURAT_25OCT_${phone10}` },
              {
                $setOnInsert: {
                  messageId: msgId,
                  providerMessageId: msgId,
                  recipientPhone: fullPhone,
                  recipientMasked: masked,
                  templateName: TEMPLATE_NAME,
                  templateCategory: 'MARKETING',
                  templateLanguage: 'gu',
                  trigger: 'surat_25oct_marketing_broadcast',
                  type: 'MARKETING_INVITATION',
                  status: 'SENT',
                  idempotencyKey: `SURAT_25OCT_${phone10}`,
                  templateParameters: { customerName },
                  content: '❤️💫 એક તક… તમારા સંબંધને ફરી એકવાર ઉજવવાની! 💫❤️ (Surat 25 Oct Couple Seminar)',
                  sentAt: new Date(),
                  createdAt: new Date(),
                  updatedAt: new Date(),
                  payload: { videoUrl: VIDEO_PUBLIC_URL, coupleName: customerName }
                }
              },
              { upsert: true }
            );
          }
        } catch (err) {
          currentFail++;
          state.failed[phone] = { error: err.message, failedAt: new Date().toISOString() };
          fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] FAILED  | ${phone} | ${err.message}\n`);
        }
      })
    );

    // Save checkpoint every 25 messages or at the end
    if (currentSent % 25 === 0 || i + CONCURRENCY >= pendingRecipients.length) {
      saveState(state);
      const pct = ((currentSent / recipients.length) * 100).toFixed(1);
      console.log(`Progress: ${currentSent}/${recipients.length} (${pct}%) sent | ${currentFail} failed`);
    }

    // Rate pacing: 200ms delay between chunks of 5 (~20 requests/second)
    await new Promise(r => setTimeout(r, 200));
  }

  state.completedAt = new Date().toISOString();
  saveState(state);

  console.log('\n====================================================');
  console.log('BROADCAST FINISHED');
  console.log(`Total Sent Successfully: ${Object.keys(state.sent).length}`);
  console.log(`Total Failed: ${Object.keys(state.failed).length}`);
  console.log(`State File: ${STATE_FILE}`);
  console.log(`Log File: ${LOG_FILE}`);
  console.log('====================================================');
}

main().catch((err) => {
  console.error('Fatal broadcast error:', err);
  process.exit(1);
});
