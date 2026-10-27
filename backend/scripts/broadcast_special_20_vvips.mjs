/**
 * PURPOSE: WhatsApp Broadcast for the 20 Special VVIPs with "પાર્કિંગ: VVIP"
 * TEMPLATES: edkl_vvip_special_parking_v1 / edkl_vvip_special_parking_v2
 *   - Gate: ગેટ B - VVIP Gate
 *   - Entry: VVIP
 *   - Parking: VVIP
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

const WABA_ID = env.WHATSAPP_WABA_ID || '1058277913581760';
const PHONE_NUMBER_ID = env.WHATSAPP_PHONE_NUMBER_ID || '1212458621961809';
const ACCESS_TOKEN = env.WHATSAPP_ACCESS_TOKEN;
const MONGO_URI = env.PROD_MONGO_URI || env.MONGO_URI;

const STATE_FILE = path.resolve('scripts/broadcast_state_special_20.json');
const LOG_FILE = path.resolve('scripts/broadcast_special_20.log');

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

async function checkTemplateStatus(templateName) {
  try {
    const res = await fetch(`https://graph.facebook.com/v26.0/${WABA_ID}/message_templates?name=${templateName}`, {
      headers: { 'Authorization': `Bearer ${ACCESS_TOKEN}` }
    });
    const data = await res.json();
    const t = data.data?.find(x => x.name === templateName);
    return t ? { status: t.status, category: t.category, id: t.id } : null;
  } catch (err) {
    return null;
  }
}

async function sendSpecial20Message(recipientPhone, vvip, activeTemplate) {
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
      name: activeTemplate,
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
  log(`Special 20 VVIPs WhatsApp Broadcast (Parking: VVIP)`);
  log(`MODE: ${isDryRun ? 'DRY-RUN' : 'LIVE DISPATCH'}`);
  log(`================================================================`);

  const t1 = await checkTemplateStatus('edkl_vvip_special_parking_v1');
  const t2 = await checkTemplateStatus('edkl_vvip_special_parking_v2');

  log(`Template edkl_vvip_special_parking_v1: ${t1?.status || 'NOT_FOUND'}`);
  log(`Template edkl_vvip_special_parking_v2: ${t2?.status || 'NOT_FOUND'}`);

  let activeTemplate = null;
  if (t1?.status === 'APPROVED') activeTemplate = 'edkl_vvip_special_parking_v1';
  else if (t2?.status === 'APPROVED') activeTemplate = 'edkl_vvip_special_parking_v2';

  if (!activeTemplate) {
    log(`⚠️ Both special 20 templates are still PENDING approval on Meta. Waiting for approval before sending.`);
    if (isExecute) {
      log(`Cannot execute live broadcast until template is APPROVED by Meta.`);
      process.exit(1);
    }
  } else {
    log(`✓ Active Approved Template: [${activeTemplate}]`);
  }

  const conn = await mongoose.createConnection(MONGO_URI).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const allVvips = await octDb.collection('submission').find({
    status: 'approved',
    isDeleted: { $ne: true },
    inquiryId: { $in: SPECIAL_20_INQUIRY_IDS }
  }).toArray();

  allVvips.sort((a, b) => {
    const numA = parseInt((a.inquiryId || '').replace(/\D/g, '') || '0', 10);
    const numB = parseInt((b.inquiryId || '').replace(/\D/g, '') || '0', 10);
    return numA - numB;
  });

  log(`Found ${allVvips.length} Special VVIPs for VVIP Parking message.`);
  console.table(allVvips.map(v => ({
    Token: v.inquiryId,
    Name: `${v.husbandName || ''} ${v.surname || ''}`.trim(),
    Phone: v.phoneNumber,
    Gate: 'GATE B - VVIP',
    Parking: 'VVIP'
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

  for (let i = 0; i < allVvips.length; i++) {
    const v = allVvips[i];
    if (state.sent[v.inquiryId]) {
      log(`[SKIP] Already sent to ${v.inquiryId}`);
      continue;
    }
    try {
      const res = await sendSpecial20Message(v.phoneNumber, v, activeTemplate);
      log(`[${i + 1}/${allVvips.length}] ✓ ${v.inquiryId} (${v.husbandName} ${v.surname || ''}) -> ${res.fullPhone} [ID: ${res.messageId}]`);
      state.sent[v.inquiryId] = {
        name: `${v.husbandName || ''} ${v.surname || ''}`.trim(),
        phone: res.fullPhone,
        messageId: res.messageId,
        sentAt: new Date().toISOString()
      };
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
      await sleep(1500);
    } catch (err) {
      log(`[${i + 1}/${allVvips.length}] ❌ ${v.inquiryId} -> ${err.message}`);
      state.failed[v.inquiryId] = { error: err.message, failedAt: new Date().toISOString() };
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
    }
  }

  log(`\n================================================================`);
  log(`Special 20 VVIPs Broadcast Complete: Sent: ${Object.keys(state.sent).length}, Failed: ${Object.keys(state.failed).length}`);
  log(`================================================================`);

  await conn.close();
}

main().catch(console.error);
