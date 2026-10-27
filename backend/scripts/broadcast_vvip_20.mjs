/**
 * PURPOSE: WhatsApp Broadcast for 20 Designated VVIP Guests
 * EVENT: Ek Duje Ke Liye - World Record Couple Seminar (25 October 2026, Surat)
 * GATE: Gate B - VVIP Entrance
 * PARKING: PC (4-Wheeler Parking: https://maps.app.goo.gl/STWnWgxeTQaew7ZSA)
 * ARRIVAL CONTACTS:
 *   - Bhargav Zalavadiya: +91 95749 86862
 *   - Jaydeep Javaliya: +91 90338 57858
 * AUDIENCE: Strictly 20 Targeted VVIP Guests
 * SAFETY: Defaults to --dry-run. Requires --execute to send live messages.
 * TEST MODE: Supports --test-phone=<10-digit-phone> to test delivery on admin phone.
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

const STATE_FILE = path.resolve('scripts/broadcast_state_vvip_20.json');
const LOG_FILE = path.resolve('scripts/broadcast_vvip_20.log');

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

// 20 Target VVIP Profiles
export const VVIP_GUESTS = [
  { sr: 1, name: "Sagar patil", inquiryId: "EKDL-VVIP-01", phone: "8141260412", notes: "Matched EKDL-VVIP-01 (Sagar Patil)" },
  { sr: 2, name: "Mukesh patel", inquiryId: "EKDL-VVIP-11", phone: "9925807000", notes: "Matched EKDL-VVIP-11 (Mukesh Patel)" },
  { sr: 3, name: "V d zalavadiya", inquiryId: "EKDL-VVIP-03", phone: "", notes: "Phone pending confirmation" },
  { sr: 4, name: "Pradip zalavadiya", inquiryId: "EKDL-VVIP-38", phone: "9924255698", notes: "Matched EKDL-VVIP-38 (પ્રદિપ ઝાલાવાડિયા)" },
  { sr: 5, name: "Atul patel", inquiryId: "EKDL-VVIP-04", phone: "7359551133", notes: "EKDL-WH-950 / EKDL-VVIP-04" },
  { sr: 6, name: "Ashvin sudani", inquiryId: "EKDL-VVIP-06", phone: "", notes: "Axiom HR Consultant - Phone pending confirmation" },
  { sr: 7, name: "Dhaval cheta", inquiryId: "EKDL-VVIP-14", phone: "9054518000", notes: "Matched EKDL-VVIP-14 (Dhaval Chheta)" },
  { sr: 8, name: "Velji cheta", inquiryId: "EKDL-VVIP-25", phone: "9925205955", notes: "Matched EKDL-VVIP-25 (velji bhai patel)" },
  { sr: 9, name: "Dash patel", inquiryId: "EKDL-VVIP-21", phone: "9512490000", notes: "Matched EKDL-VVIP-21 (dass bhai patel)" },
  { sr: 10, name: "Mahesh savani", inquiryId: "EKDL-VVIP-24", phone: "9099099999", notes: "Matched EKDL-VVIP-24 (Mahesh Savani)" },
  { sr: 11, name: "Bhagirath goswami", inquiryId: "EKDL-VVIP-26", phone: "9825105002", notes: "Matched EKDL-VVIP-26 (Bhagirath Goswami)" },
  { sr: 12, name: "Govind dholakiya", inquiryId: "EKDL-VVIP-30", phone: "9725832844", notes: "Matched EKDL-VVIP-30 (govind bhai dholakiya)" },
  { sr: 13, name: "Keshubhai goti", inquiryId: "EKDL-VVIP-37", phone: "9825153677", notes: "Matched EKDL-VVIP-37 (keshu bhai goti)" },
  { sr: 14, name: "Pratik Italiya", inquiryId: "EKDL-VVIP-39", phone: "9638586389", notes: "Matched EKDL-VVIP-39 (પ્રતીક ઇટાલિયા)" },
  { sr: 15, name: "Jenti patel", inquiryId: "EKDL-VVIP-31", phone: "9825198041", notes: "Matched EKDL-VVIP-31 (jenti patel)" },
  { sr: 16, name: "Bharat shah", inquiryId: "EKDL-VVIP-33", phone: "9825143481", notes: "Matched EKDL-VVIP-33 (Bharat Shah)" },
  { sr: 17, name: "Raju moradiya", inquiryId: "EKDL-VVIP-22", phone: "7383422222", notes: "Matched EKDL-VVIP-22 (raju bhai Moradiya)" },
  { sr: 18, name: "Mahendra moradiya", inquiryId: "EKDL-VVIP-19", phone: "9825148338", notes: "Matched EKDL-VVIP-19 (mahenda bhai Moradiya)" },
  { sr: 19, name: "Dobariya jigneshbhai", inquiryId: "EKDL-VVIP-43", phone: "9825393215", notes: "Matched EKDL-VVIP-43 (jignesh bhai dobariya)" },
  { sr: 20, name: "Bhupatbhai sukhadiya", inquiryId: "EKDL-VVIP-08", phone: "9913985226", notes: "Matched EKDL-VVIP-08 (Bhupat Sukhadiya)" }
];

export async function checkTemplateStatus(templateName) {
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

export function buildVvipMessagePreview(guest) {
  return `💞 એક દુજે કે લિયે – આપનું હાર્દિક સ્વાગત છે! 💞

આ ખાસ પ્રસંગને યાદગાર બનાવવા માટે, આપની સુવિધા અને સરળતા માટે અહીં એક જ મેસેજ માં મળશે તમામ જરૂરી માહિતી. ✨

🔹ગેટ: GATE B - VVIP
Entry: VVIP (${guest.inquiryId})

પાર્કિંગ 4 wheel: PC
https://maps.app.goo.gl/STWnWgxeTQaew7ZSA

📞 વિશેષ આગમન સહાયતા સંપર્ક:
• Bhargav Zalavadiya: +91 95749 86862
• Jaydeep Javaliya: +91 90338 57858
(તમે પહોંચો એટલે આ નંબર પર સંપર્ક કરજો, બધી જ વ્યવસ્થા થઈ જશે)

💫 ચાલો, સાથે મળીને આ સુંદર પ્રસંગને યાદગાર બનાવીએ! 💫`;
}

async function sendVvipWhatsAppMessage(recipientPhone, guest, activeTemplate = 'edkl_vvip_gate_parking_v1') {
  const fullPhone = recipientPhone.startsWith('91') && recipientPhone.length === 12
    ? recipientPhone
    : `91${recipientPhone.slice(-10)}`;

  const sendUrl = `https://graph.facebook.com/v26.0/${PHONE_NUMBER_ID}/messages`;

  let payload;
  if (activeTemplate === 'edkl_vvip_gate_parking_v1') {
    payload = {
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
              { type: 'text', text: `VVIP (${guest.inquiryId})` }
            ]
          }
        ]
      }
    };
  } else if (activeTemplate === 'edkl_vvip_gate_parking_v2') {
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
              { type: 'text', text: guest.name },
              { type: 'text', text: `VVIP (${guest.inquiryId})` },
              { type: 'text', text: 'GATE B - VVIP Gate' },
              { type: 'text', text: 'PC (4-Wheeler Parking)' },
              { type: 'text', text: 'https://maps.app.goo.gl/STWnWgxeTQaew7ZSA' },
              { type: 'text', text: '• Bhargav Zalavadiya: +91 95749 86862' },
              { type: 'text', text: '• Jaydeep Javaliya: +91 90338 57858' }
            ]
          }
        ]
      }
    };
  } else {
    // Approved Fallback: edkl_gate_parking_utility_text_v1 (UTILITY)
    payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: fullPhone,
      type: 'template',
      template: {
        name: 'edkl_gate_parking_utility_text_v1',
        language: { code: 'gu' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: guest.inquiryId || 'VVIP' },
              { type: 'text', text: 'VVIP (GOLD PASS)' },
              { type: 'text', text: 'Gate B - Special VVIP Entrance (ગેટ B)' },
              { type: 'text', text: 'PC (4-Wheeler Parking)' },
              { type: 'text', text: 'https://maps.app.goo.gl/STWnWgxeTQaew7ZSA' },
              { type: 'text', text: 'Bhargav Zalavadiya (9574986862)' },
              { type: 'text', text: 'Jaydeep Javaliya (9033857858) - તમે પહોંચો એટલે સંપર્ક કરજો' }
            ]
          },
          {
            type: 'button',
            sub_type: 'url',
            index: '0',
            parameters: [
              { type: 'text', text: guest.inquiryId }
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
    const errMsg = body?.error?.message || JSON.stringify(body);
    throw new Error(`Meta API error (${res.status}): ${errMsg}`);
  }

  const messageId = body?.messages?.[0]?.id || 'unknown_id';
  return { messageId, fullPhone };
}

async function main() {
  const args = process.argv.slice(2);
  const isExecute = args.includes('--execute');
  const isDryRun = !isExecute || args.includes('--dry-run');
  const testPhoneArg = args.find(a => a.startsWith('--test-phone='));
  const testPhone = testPhoneArg ? testPhoneArg.split('=')[1].trim() : null;

  log(`================================================================`);
  log(`Ek Duje Ke Liye — VVIP WhatsApp Broadcast Engine (20 Guests)`);
  log(`MODE: ${isDryRun ? 'DRY-RUN (Simulated)' : 'LIVE EXECUTION (Actual WhatsApp Messages)'}`);
  if (testPhone) log(`TEST TARGET PHONE: ${testPhone}`);
  log(`================================================================`);

  // Check template statuses
  const t1 = await checkTemplateStatus('edkl_vvip_gate_parking_v1');
  const t2 = await checkTemplateStatus('edkl_vvip_gate_parking_v2');
  const tFall = await checkTemplateStatus('edkl_gate_parking_utility_text_v1');

  log(`Template edkl_vvip_gate_parking_v1 status: ${t1?.status || 'NOT_FOUND'} (${t1?.category || '-'})`);
  log(`Template edkl_vvip_gate_parking_v2 status: ${t2?.status || 'NOT_FOUND'} (${t2?.category || '-'})`);
  log(`Fallback edkl_gate_parking_utility_text_v1 status: ${tFall?.status || 'NOT_FOUND'} (${tFall?.category || '-'})`);

  let chosenTemplate = 'edkl_gate_parking_utility_text_v1';
  if (t1?.status === 'APPROVED') {
    chosenTemplate = 'edkl_vvip_gate_parking_v1';
  } else if (t2?.status === 'APPROVED') {
    chosenTemplate = 'edkl_vvip_gate_parking_v2';
  }
  log(`Selected Active Meta Template: [${chosenTemplate}] (UTILITY)`);

  // Print Preview Table
  console.log('\n--- TARGET 20 VVIP GUEST LIST ---');
  console.table(VVIP_GUESTS.map(g => ({
    Sr: g.sr,
    Guest_Name: g.name,
    Token: g.inquiryId,
    Phone: g.phone || '⚠️ PENDING',
    Gate: 'GATE B - VVIP',
    Parking: 'PC (4W)',
    Status: g.phone ? 'READY' : 'ACTION REQUIRED'
  })));

  // If test mode
  if (testPhone) {
    log(`\n--- SENDING TEST MESSAGE TO: ${testPhone} ---`);
    const sampleGuest = VVIP_GUESTS[0];
    try {
      const res = await sendVvipWhatsAppMessage(testPhone, sampleGuest, chosenTemplate);
      log(`✓ TEST SUCCESSFUL! Message ID: ${res.messageId}`);
    } catch (err) {
      log(`❌ TEST FAILED: ${err.message}`);
    }
    return;
  }

  if (isDryRun) {
    log(`\n[DRY RUN COMPLETE] To send live broadcast to confirmed recipients, use: --execute`);
    return;
  }

  // Live Execution
  const readyGuests = VVIP_GUESTS.filter(g => g.phone && g.phone.length === 10);
  log(`Starting live delivery to ${readyGuests.length} confirmed VVIPs...`);

  let state = {};
  if (fs.existsSync(STATE_FILE)) {
    try { state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8')); } catch (_) {}
  }
  state.sent = state.sent || {};
  state.failed = state.failed || {};

  let sentCount = 0;
  for (const guest of readyGuests) {
    if (state.sent[guest.inquiryId]) {
      log(`[SKIP] Already sent to ${guest.name} (${guest.inquiryId})`);
      continue;
    }

    try {
      const res = await sendVvipWhatsAppMessage(guest.phone, guest, chosenTemplate);
      log(`[SENT ${sentCount + 1}/${readyGuests.length}] ✓ ${guest.name} (${guest.inquiryId}) -> ${res.fullPhone} [ID: ${res.messageId}]`);
      state.sent[guest.inquiryId] = {
        name: guest.name,
        phone: res.fullPhone,
        messageId: res.messageId,
        sentAt: new Date().toISOString()
      };
      sentCount++;
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
      await sleep(1500); // polite rate limit
    } catch (err) {
      log(`[FAIL] ❌ ${guest.name} (${guest.inquiryId}) -> ${err.message}`);
      state.failed[guest.inquiryId] = {
        name: guest.name,
        phone: guest.phone,
        error: err.message,
        failedAt: new Date().toISOString()
      };
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
    }
  }

  log(`\n================================================================`);
  log(`VVIP Broadcast Finished: Sent: ${sentCount}, Failed: ${Object.keys(state.failed).length}`);
  log(`================================================================`);
}

main().catch(err => {
  log(`FATAL ERROR: ${err.message}`);
  process.exit(1);
});
