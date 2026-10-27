/**
 * PURPOSE: WhatsApp Dual-Cohort Broadcast for All 45 VVIPs
 * COHORT 1 (20 Special VVIPs): Gate B - VVIP Gate, Entry: VVIP, Parking: VVIP
 * COHORT 2 (25 Remaining VVIPs): Gate B - VVIP Gate, Entry: VVIP, Parking: PC (https://maps.app.goo.gl/STWnWgxeTQaew7ZSA)
 * SAFETY: Supports --dry-run (default), --test-phone=<phone>, and requires --execute for live send.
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

const STATE_FILE = path.resolve('scripts/broadcast_state_all_vvips.json');
const LOG_FILE = path.resolve('scripts/broadcast_all_vvips.log');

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

// 20 Special VVIP Inquiry IDs
export const SPECIAL_20_INQUIRY_IDS = [
  "EKDL-VVIP-01", // Sagar Patil
  "EKDL-VVIP-03", // jaydev patel (placeholder for V D Zalavadiya)
  "EKDL-VVIP-04", // Anil patel (placeholder for Atul Patel)
  "EKDL-VVIP-06", // minesh bhikadiya (placeholder for Ashvin Sudani)
  "EKDL-VVIP-08", // Bhupat Sukhadiya
  "EKDL-VVIP-11", // Mukesh Patel
  "EKDL-VVIP-14", // Dhaval Chheta
  "EKDL-VVIP-19", // mahenda bhai Moradiya
  "EKDL-VVIP-21", // dass bhai patel
  "EKDL-VVIP-22", // raju bhai Moradiya
  "EKDL-VVIP-24", // Mahesh Savani
  "EKDL-VVIP-25", // velji bhai patel (Velji Cheta)
  "EKDL-VVIP-26", // Bhagirath Goswami
  "EKDL-VVIP-30", // govind bhai dholakiya
  "EKDL-VVIP-31", // jenti patel
  "EKDL-VVIP-33", // Bharat Shah
  "EKDL-VVIP-37", // keshu bhai goti
  "EKDL-VVIP-38", // Pradip Zalavadiya (પ્રદિપ ઝાલાવાડિયા)
  "EKDL-VVIP-39", // Pratik Italiya (પ્રતીક ઇટાલિયા)
  "EKDL-VVIP-43"  // jignesh bhai dobariya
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

async function sendSpecial20Message(recipientPhone, vvip, templateName = 'edkl_vvip_special_parking_v1') {
  const fullPhone = recipientPhone.startsWith('91') && recipientPhone.length === 12
    ? recipientPhone
    : `91${recipientPhone.slice(-10)}`;

  const sendUrl = `https://graph.facebook.com/v26.0/${PHONE_NUMBER_ID}/messages`;

  let payload;
  if (templateName === 'edkl_vvip_special_parking_v1') {
    payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: fullPhone,
      type: 'template',
      template: {
        name: 'edkl_vvip_special_parking_v1',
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
  } else {
    // Fallback: edkl_vvip_gate_parking_v2 (APPROVED)
    const name = `${vvip.husbandName || ''} ${vvip.surname || ''}`.trim() || 'VVIP Guest';
    payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: fullPhone,
      type: 'template',
      template: {
        name: 'edkl_vvip_gate_parking_v2',
        language: { code: 'gu' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: name },
              { type: 'text', text: `VVIP (${vvip.inquiryId})` },
              { type: 'text', text: 'ગેટ B - VVIP Gate' },
              { type: 'text', text: 'VVIP કાર પાર્કિંગ' },
              { type: 'text', text: 'ઇન્ડોર સ્ટેડિયમ VVIP પરિસર' },
              { type: 'text', text: '• Bhargav Zalavadiya: +91 95749 86862' },
              { type: 'text', text: '• Jaydeep Javaliya: +91 90338 57858' }
            ]
          }
        ]
      }
    };
  }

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

async function sendRemainingVvipMessage(recipientPhone, vvip) {
  const fullPhone = recipientPhone.startsWith('91') && recipientPhone.length === 12
    ? recipientPhone
    : `91${recipientPhone.slice(-10)}`;

  const sendUrl = `https://graph.facebook.com/v26.0/${PHONE_NUMBER_ID}/messages`;

  // Uses approved edkl_vvip_gate_parking_v1 (UTILITY)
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
  const testPhoneArg = args.find(a => a.startsWith('--test-phone='));
  const testPhone = testPhoneArg ? testPhoneArg.split('=')[1].trim() : null;

  log(`================================================================`);
  log(`Ek Duje Ke Liye — Dual Cohort VVIP WhatsApp Broadcast Engine`);
  log(`MODE: ${isDryRun ? 'DRY-RUN (Simulated)' : 'LIVE EXECUTION'}`);
  if (testPhone) log(`TEST TARGET PHONE: ${testPhone}`);
  log(`================================================================`);

  // Check template statuses
  const tSpecial = await checkTemplateStatus('edkl_vvip_special_parking_v1');
  const tV1 = await checkTemplateStatus('edkl_vvip_gate_parking_v1');
  const tV2 = await checkTemplateStatus('edkl_vvip_gate_parking_v2');

  log(`Template edkl_vvip_special_parking_v1 (Special 20): ${tSpecial?.status || 'NOT_FOUND'} (${tSpecial?.category || '-'})`);
  log(`Template edkl_vvip_gate_parking_v1 (Remaining 25): ${tV1?.status || 'NOT_FOUND'} (${tV1?.category || '-'})`);
  log(`Template edkl_vvip_gate_parking_v2 (Fallback): ${tV2?.status || 'NOT_FOUND'} (${tV2?.category || '-'})`);

  const specialTemplate = tSpecial?.status === 'APPROVED' ? 'edkl_vvip_special_parking_v1' : 'edkl_vvip_gate_parking_v2';
  log(`Active Template for Special 20: [${specialTemplate}]`);
  log(`Active Template for Remaining 25: [edkl_vvip_gate_parking_v1]`);

  // Fetch all 45 VVIPs from ekdujekeliye_oct25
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

  const group20 = allVvips.filter(v => SPECIAL_20_INQUIRY_IDS.includes(v.inquiryId));
  const groupRemaining = allVvips.filter(v => !SPECIAL_20_INQUIRY_IDS.includes(v.inquiryId));

  console.log(`\n--- COHORT 1: SPECIAL 20 VVIPs (${group20.length}) ---`);
  console.table(group20.map(v => ({
    Token: v.inquiryId,
    Name: `${v.husbandName || ''} ${v.surname || ''}`.trim(),
    Phone: v.phoneNumber,
    Gate: 'GATE B - VVIP',
    Parking: 'VVIP'
  })));

  console.log(`\n--- COHORT 2: REMAINING 25 VVIPs (${groupRemaining.length}) ---`);
  console.table(groupRemaining.map(v => ({
    Token: v.inquiryId,
    Name: `${v.husbandName || ''} ${v.surname || ''}`.trim(),
    Phone: v.phoneNumber,
    Gate: 'GATE B - VVIP',
    Parking: 'PC (4W)'
  })));

  if (testPhone) {
    log(`\n--- SENDING TEST MESSAGES TO: ${testPhone} ---`);
    try {
      log(`Sending Cohort 1 (Special 20 Parking: VVIP) test...`);
      const res1 = await sendSpecial20Message(testPhone, group20[0], specialTemplate);
      log(`✓ Cohort 1 Test Sent! Message ID: ${res1.messageId}`);
    } catch (e) {
      log(`❌ Cohort 1 Test Failed: ${e.message}`);
    }

    try {
      log(`Sending Cohort 2 (Remaining 25 Parking: PC) test...`);
      const res2 = await sendRemainingVvipMessage(testPhone, groupRemaining[0]);
      log(`✓ Cohort 2 Test Sent! Message ID: ${res2.messageId}`);
    } catch (e) {
      log(`❌ Cohort 2 Test Failed: ${e.message}`);
    }

    await conn.close();
    return;
  }

  if (isDryRun) {
    log(`\n[DRY RUN COMPLETE] To dispatch live messages to all 45 VVIPs, re-run with: --execute`);
    await conn.close();
    return;
  }

  // Live execution
  let state = {};
  if (fs.existsSync(STATE_FILE)) {
    try { state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8')); } catch (_) {}
  }
  state.sent = state.sent || {};
  state.failed = state.failed || {};

  log(`\n>>> STARTING LIVE DISPATCH TO ALL 45 VVIPs <<<`);

  // 1. Dispatch Cohort 1 (Special 20)
  log(`\n--- DISPATCHING COHORT 1 (SPECIAL 20 VVIPs) ---`);
  for (let i = 0; i < group20.length; i++) {
    const v = group20[i];
    if (state.sent[v.inquiryId]) {
      log(`[SKIP] Already sent to ${v.inquiryId}`);
      continue;
    }
    try {
      const res = await sendSpecial20Message(v.phoneNumber, v, specialTemplate);
      log(`[C1 ${i + 1}/${group20.length}] ✓ ${v.inquiryId} (${v.husbandName} ${v.surname || ''}) -> ${res.fullPhone} [ID: ${res.messageId}]`);
      state.sent[v.inquiryId] = {
        cohort: 'SPECIAL_20',
        name: `${v.husbandName || ''} ${v.surname || ''}`.trim(),
        phone: res.fullPhone,
        messageId: res.messageId,
        sentAt: new Date().toISOString()
      };
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
      await sleep(1500);
    } catch (err) {
      log(`[C1 ${i + 1}/${group20.length}] ❌ ${v.inquiryId} -> ${err.message}`);
      state.failed[v.inquiryId] = { error: err.message, failedAt: new Date().toISOString() };
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
    }
  }

  // 2. Dispatch Cohort 2 (Remaining 25)
  log(`\n--- DISPATCHING COHORT 2 (REMAINING 25 VVIPs) ---`);
  for (let i = 0; i < groupRemaining.length; i++) {
    const v = groupRemaining[i];
    if (state.sent[v.inquiryId]) {
      log(`[SKIP] Already sent to ${v.inquiryId}`);
      continue;
    }
    try {
      const res = await sendRemainingVvipMessage(v.phoneNumber, v);
      log(`[C2 ${i + 1}/${groupRemaining.length}] ✓ ${v.inquiryId} (${v.husbandName} ${v.surname || ''}) -> ${res.fullPhone} [ID: ${res.messageId}]`);
      state.sent[v.inquiryId] = {
        cohort: 'REMAINING_25',
        name: `${v.husbandName || ''} ${v.surname || ''}`.trim(),
        phone: res.fullPhone,
        messageId: res.messageId,
        sentAt: new Date().toISOString()
      };
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
      await sleep(1500);
    } catch (err) {
      log(`[C2 ${i + 1}/${groupRemaining.length}] ❌ ${v.inquiryId} -> ${err.message}`);
      state.failed[v.inquiryId] = { error: err.message, failedAt: new Date().toISOString() };
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
    }
  }

  log(`\n================================================================`);
  log(`ALL 45 VVIPs BROADCAST COMPLETED!`);
  log(`Total Sent: ${Object.keys(state.sent).length} / 45`);
  log(`Total Failed: ${Object.keys(state.failed).length}`);
  log(`================================================================`);

  await conn.close();
}

main().catch(console.error);
