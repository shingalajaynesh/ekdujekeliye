/**
 * PURPOSE: WhatsApp Broadcast for Remaining 25 VVIPs using edkl_vvip_gate_parking_v1
 * TEMPLATE: edkl_vvip_gate_parking_v1 (APPROVED, UTILITY)
 *   - Gate B - VVIP
 *   - Parking 4-Wheel: PC (https://maps.app.goo.gl/STWnWgxeTQaew7ZSA)
 *   - Coordinators: Bhargav Zalavadiya (+91 95749 86862) & Jaydeep Javaliya (+91 90338 57858)
 */

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const PHONE_NUMBER_ID = env.WHATSAPP_PHONE_NUMBER_ID || '1212458621961809';
const ACCESS_TOKEN = env.WHATSAPP_ACCESS_TOKEN;
const MONGO_URI = env.PROD_MONGO_URI || env.MONGO_URI;

const STATE_FILE = path.resolve('scripts/broadcast_state_remaining_25.json');
const LOG_FILE = path.resolve('scripts/broadcast_remaining_25.log');

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  try {
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
  } catch (_) {}
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

export const SPECIAL_20_INQUIRY_IDS = [
  "EKDL-VVIP-01", "EKDL-VVIP-03", "EKDL-VVIP-04", "EKDL-VVIP-06",
  "EKDL-VVIP-08", "EKDL-VVIP-11", "EKDL-VVIP-14", "EKDL-VVIP-19",
  "EKDL-VVIP-21", "EKDL-VVIP-22", "EKDL-VVIP-24", "EKDL-VVIP-25",
  "EKDL-VVIP-26", "EKDL-VVIP-30", "EKDL-VVIP-31", "EKDL-VVIP-33",
  "EKDL-VVIP-37", "EKDL-VVIP-38", "EKDL-VVIP-39", "EKDL-VVIP-43"
];

async function sendRemainingVvipMessage(recipientPhone, vvip) {
  const fullPhone = recipientPhone.startsWith('91') && recipientPhone.length === 12
    ? recipientPhone
    : `91${recipientPhone.slice(-10)}`;

  const sendUrl = `https://graph.facebook.com/v26.0/${PHONE_NUMBER_ID}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: fullPhone,
    type: 'template',
    template: {
      name: 'edkl_vvip_gate_parking_v1',
      language: { code: 'gu' },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: `VVIP (${vvip.inquiryId})` }
          ]
        }
      ]
    }
  };

  const res = await fetch(sendUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${ACCESS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const body = await res.json();
  if (!res.ok) {
    throw new Error(`Meta error (${res.status}): ${body?.error?.message || JSON.stringify(body)}`);
  }
  return { messageId: body?.messages?.[0]?.id, fullPhone };
}

async function main() {
  const args = process.argv.slice(2);
  const isExecute = args.includes('--execute');
  const isDryRun = !isExecute || args.includes('--dry-run');

  log(`================================================================`);
  log(`Remaining 25 VVIPs WhatsApp Broadcast (Template: edkl_vvip_gate_parking_v1)`);
  log(`MODE: ${isDryRun ? 'DRY-RUN' : 'LIVE DISPATCH'}`);
  log(`================================================================`);

  const conn = await mongoose.createConnection(MONGO_URI).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const allVvips = await octDb.collection('submission').find({
    status: 'approved',
    isDeleted: { $ne: true },
    $or: [
      { inquiryId: /^EKDL-VVIP/i },
      { zoneId: 'zone-vvip-guest' },
      { freeSeatType: 'VVIP' }
    ]
  }).toArray();

  allVvips.sort((a, b) => {
    const numA = parseInt((a.inquiryId || '').replace(/\D/g, '') || '0', 10);
    const numB = parseInt((b.inquiryId || '').replace(/\D/g, '') || '0', 10);
    return numA - numB;
  });

  const remaining = allVvips.filter(v => !SPECIAL_20_INQUIRY_IDS.includes(v.inquiryId));
  log(`Found ${remaining.length} Remaining VVIPs for Template edkl_vvip_gate_parking_v1.`);

  console.table(remaining.map(v => ({
    Token: v.inquiryId,
    Name: `${v.husbandName || ''} ${v.surname || ''}`.trim(),
    Phone: v.phoneNumber,
    Gate: 'GATE B - VVIP',
    Parking: 'PC (4W)'
  })));

  if (isDryRun) {
    log(`[DRY RUN COMPLETE] To dispatch, run with: --execute`);
    await conn.close();
    return;
  }

  let state = {};
  if (fs.existsSync(STATE_FILE)) {
    try { state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8')); } catch (_) {}
  }
  state.sent = state.sent || {};
  state.failed = state.failed || {};

  for (let i = 0; i < remaining.length; i++) {
    const v = remaining[i];
    if (state.sent[v.inquiryId]) {
      log(`[SKIP] Already sent to ${v.inquiryId}`);
      continue;
    }
    try {
      const res = await sendRemainingVvipMessage(v.phoneNumber, v);
      log(`[${i + 1}/${remaining.length}] ✓ ${v.inquiryId} (${v.husbandName} ${v.surname || ''}) -> ${res.fullPhone} [ID: ${res.messageId}]`);
      state.sent[v.inquiryId] = {
        name: `${v.husbandName || ''} ${v.surname || ''}`.trim(),
        phone: res.fullPhone,
        messageId: res.messageId,
        sentAt: new Date().toISOString()
      };
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
      await sleep(1500);
    } catch (err) {
      log(`[${i + 1}/${remaining.length}] ❌ ${v.inquiryId} -> ${err.message}`);
      state.failed[v.inquiryId] = { error: err.message, failedAt: new Date().toISOString() };
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
    }
  }

  log(`\n================================================================`);
  log(`Remaining 25 VVIPs Broadcast Complete: Sent: ${Object.keys(state.sent).length}, Failed: ${Object.keys(state.failed).length}`);
  log(`================================================================`);

  await conn.close();
}

main().catch(console.error);
