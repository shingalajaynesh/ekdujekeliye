/**
 * PURPOSE: WhatsApp Marketing Broadcast for GPBS 2022 Stall Exhibitors (Sponsorship Pitch)
 * TEMPLATE: edkl_sponsorship_pro_v2 (MARKETING, Gujarati, Video Header + Footer + Call Button)
 * AUDIENCE: CSV/gpbs_sponsorship_audience_462.json (462 unique verified business contacts)
 * SAFETY: Defaults to --dry-run. Requires --live --confirm-live for actual broadcast.
 * IDEMPOTENCY: Persists progress to CSV/broadcast_state_gpbs_sponsorship.json. Skips already sent numbers.
 * DB TRACKING: Persists to MongoDB whatsapp_messages collection for live Super Admin visibility.
 * RATE LIMITING: Enforces courteous pacing between sends to safeguard WABA health.
 */

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

// Read .env directly
const envPath = path.resolve('.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
});

const VIDEO_PUBLIC_URL = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/campaigns/ekduje-sponsorship-pro-25oct.mp4';
const PHONE_NUMBER_ID = env.WHATSAPP_PHONE_NUMBER_ID;
const ACCESS_TOKEN = env.WHATSAPP_ACCESS_TOKEN;
const API_VERSION = env.META_GRAPH_API_VERSION || 'v21.0';
const WABA_ID = env.WHATSAPP_WABA_ID;

const AUDIENCE_FILE = path.resolve('CSV/gpbs_sponsorship_audience_462.json');
const STATE_FILE = path.resolve('CSV/broadcast_state_gpbs_sponsorship.json');
const LOG_FILE = path.resolve('CSV/broadcast_gpbs_sponsorship.log');

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
}

function loadAudience() {
  if (!fs.existsSync(AUDIENCE_FILE)) {
    throw new Error(`Audience file not found: ${AUDIENCE_FILE}. Run prepare_gpbs_sponsorship_audience.py first.`);
  }
  const raw = JSON.parse(fs.readFileSync(AUDIENCE_FILE, 'utf8'));
  return raw.contacts || [];
}

function loadState(templateName) {
  if (fs.existsSync(STATE_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    } catch (e) {
      // fallback
    }
  }
  return {
    templateName: templateName || 'edkl_sponsorship_pro_v2',
    totalAudience: 0,
    sent: {},
    failed: {},
    startedAt: null,
    completedAt: null
  };
}

function saveState(state) {
  const tmp = STATE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, STATE_FILE);
}

async function sendTemplateMessageWithRetry(recipientPhone, templateName, maxRetries = 3) {
  const sendUrl = `https://graph.facebook.com/${API_VERSION}/${PHONE_NUMBER_ID}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: recipientPhone,
    type: 'template',
    template: {
      name: templateName,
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
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.ok && data.messages?.[0]?.id) {
        return { success: true, messageId: data.messages[0].id };
      }

      const errMsg = data.error?.message || `HTTP ${res.status}`;
      const errCode = data.error?.code;

      if (attempt < maxRetries && (res.status === 429 || res.status >= 500)) {
        const backoff = attempt * 2000;
        log(`Warning: Meta API error (${errMsg}). Retrying in ${backoff}ms...`);
        await new Promise(r => setTimeout(r, backoff));
        continue;
      }

      return { success: false, error: errMsg, code: errCode };
    } catch (err) {
      if (attempt < maxRetries) {
        await new Promise(r => setTimeout(r, attempt * 2000));
        continue;
      }
      return { success: false, error: err.message };
    }
  }
}

async function syncMessageToAdminDb(db, contact, messageId, templateName, status = 'SENT') {
  if (!db) return;
  try {
    const phone = contact.phone;
    const clean10 = phone.replace(/\D/g, '').slice(-10);
    const maskedPhone = clean10.length === 10 ? `${clean10.slice(0, 2)}******${clean10.slice(-2)}` : phone;
    await db.collection('whatsapp_messages').updateOne(
      { idempotencyKey: `broadcast-gpbs-sponsorship-${phone}` },
      {
        $set: {
          messageId: `WA-GPBS-SPONSOR-${clean10}`,
          providerMessageId: messageId || null,
          recipientPhone: `91${clean10}`,
          recipientMasked: maskedPhone,
          customerName: contact.contactName || contact.companyName || 'Business Owner',
          templateName: templateName,
          templateCategory: 'MARKETING',
          templateLanguage: 'gu',
          status: status,
          trigger: 'gpbs_2022_sponsorship_broadcast',
          content: `🚀 તમારી Brand ને 7,500+ લોકો સામે પહોંચાડવાની Historic Opportunity!\nEK DUJE KE LIYE – PRO EDITION\nIndoor Stadium, Surat | 25 October 2026`,
          templateParameters: {
            companyName: contact.companyName,
            contactName: contact.contactName,
            city: contact.city,
            stallNo: contact.stallNo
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
    // Non-blocking log
    log(`DB tracking error for +${contact.phone}: ${err.message}`);
  }
}

async function main() {
  const isLive = process.argv.includes('--live');
  const confirmLive = process.argv.includes('--confirm-live');
  const isDryRun = !isLive || !confirmLive;

  let limit = Infinity;
  const limitIdx = process.argv.indexOf('--limit');
  if (limitIdx !== -1 && process.argv[limitIdx + 1]) {
    limit = parseInt(process.argv[limitIdx + 1], 10);
  }

  const candidateTemplates = ['edkl_sponsorship_pro_v2', 'edkl_sponsorship_brand_v1'];
  let templateToUse = process.argv.includes('--v1')
    ? 'edkl_sponsorship_brand_v1'
    : (process.argv.includes('--v2') ? 'edkl_sponsorship_pro_v2' : null);

  log('================================================================');
  log(`GPBS 2022 SPONSORSHIP MARKETING BROADCAST`);
  log(`MODE: ${isDryRun ? 'DRY-RUN (Safe Simulation - No Messages Sent)' : 'LIVE DISPATCH'}`);
  log(`Video: ${VIDEO_PUBLIC_URL}`);
  if (limit !== Infinity) log(`Limit: ${limit} messages`);
  log('================================================================');

  // Verify template approval status on Meta
  const statuses = {};
  for (const t of candidateTemplates) {
    const checkUrl = `https://graph.facebook.com/${API_VERSION}/${WABA_ID}/message_templates?name=${t}&fields=name,status,category`;
    const tRes = await fetch(checkUrl, { headers: { Authorization: `Bearer ${ACCESS_TOKEN}` } });
    const tData = await tRes.json();
    statuses[t] = tData.data?.[0]?.status || 'NOT_FOUND';
    log(`Meta Template '${t}' Status: ${statuses[t]}`);
  }

  if (!templateToUse) {
    templateToUse = candidateTemplates.find(t => statuses[t] === 'APPROVED') || candidateTemplates[0];
  }

  const activeStatus = statuses[templateToUse];
  log(`Selected Template: ${templateToUse} (${activeStatus})`);

  if (activeStatus !== 'APPROVED') {
    log(`❌ ABORTING: Template '${templateToUse}' is currently '${activeStatus}'.`);
    log(`Broadcast cannot proceed until Meta review status is APPROVED.`);
    process.exit(1);
  }

  // Connect to DB for tracking if live
  let db = null;
  let conn = null;
  const dbUri = env.PROD_MONGO_URI || env.MONGO_URI;
  if (!isDryRun && dbUri) {
    try {
      conn = await mongoose.createConnection(dbUri).asPromise();
      db = conn.db;
      log('Connected to MongoDB for Super Admin WhatsApp Center message tracking.');
    } catch (e) {
      log(`MongoDB tracking warning: ${e.message}`);
    }
  }

  const audience = loadAudience();
  const state = loadState(templateToUse);
  state.templateName = templateToUse;
  state.totalAudience = audience.length;
  if (!state.startedAt) state.startedAt = new Date().toISOString();

  log(`Audience loaded: ${audience.length} contacts.`);
  log(`Already sent in state file: ${Object.keys(state.sent).length}`);
  log(`Previously failed: ${Object.keys(state.failed).length}`);

  let eligible = audience.filter(c => !state.sent[c.phone]);
  if (limit !== Infinity) eligible = eligible.slice(0, limit);

  log(`Contacts to process in this run: ${eligible.length}`);

  if (isDryRun) {
    log('\n[DRY RUN PREVIEW - First 5 Recipients]');
    eligible.slice(0, 5).forEach((c, i) => {
      log(`  ${i + 1}. +${c.phone} | ${c.contactName} | ${c.companyName} (${c.city})`);
    });
    log('\nTo launch live broadcast, run:');
    log('node scripts/broadcast_gpbs_sponsorship.js --live --confirm-live\n');
    return;
  }

  let sentCount = 0;
  let failCount = 0;

  for (let i = 0; i < eligible.length; i++) {
    const contact = eligible[i];
    const phone = contact.phone;

    log(`[${i + 1}/${eligible.length}] Sending to +${phone} (${contact.contactName} - ${contact.companyName})...`);

    const result = await sendTemplateMessageWithRetry(phone, templateToUse);

    if (result.success) {
      log(`  ✓ Sent! Message ID: ${result.messageId}`);
      state.sent[phone] = {
        messageId: result.messageId,
        sentAt: new Date().toISOString(),
        name: contact.contactName,
        company: contact.companyName
      };
      delete state.failed[phone];
      sentCount++;
      await syncMessageToAdminDb(db, contact, result.messageId, templateToUse, 'SENT');
    } else {
      log(`  ❌ Failed: ${result.error} (Code: ${result.code || 'N/A'})`);
      state.failed[phone] = {
        error: result.error,
        code: result.code,
        failedAt: new Date().toISOString(),
        name: contact.contactName,
        company: contact.companyName
      };
      failCount++;
      await syncMessageToAdminDb(db, contact, null, templateToUse, 'FAILED');
    }

    saveState(state);

    // Courteous delay between dispatches (600ms) to ensure WABA health
    await new Promise(r => setTimeout(r, 600));
  }

  state.completedAt = new Date().toISOString();
  saveState(state);

  if (conn) {
    await conn.close();
  }

  log('================================================================');
  log(`BROADCAST RUN FINISHED`);
  log(`Successfully Sent : ${sentCount}`);
  log(`Failed            : ${failCount}`);
  log(`Total In State    : ${Object.keys(state.sent).length} sent`);
  log('================================================================');
}

main().catch(err => {
  log(`Fatal broadcast error: ${err.message}`);
  process.exit(1);
});
