/**
 * PURPOSE: WhatsApp Broadcast for Event Gate Entry and Parking Guidance (8 Cohorts)
 * EVENT: Ek Duje Ke Liye - World Record Couple Seminar (25 October 2026, Surat)
 * TEMPLATE: edkl_gate_parking_guidance_v2 (UTILITY, Gujarati)
 *   - HEADER: Attendee Personalized Invitation Card Image (Cloudflare R2)
 *   - BODY: Welcome + Pass Color + Designated Gate + Entry Range + Parking Google Maps Links
 *   - FOOTER: એક દુજે કે લિયે • Ek Duje Ke Liye
 *   - BUTTON: View Digital Pass (https://www.ekdujekeliye.in/pass/{{1}})
 * AUDIENCE: All Approved Registrations across 5 Public Tiers in ekdujekeliye_oct25 (~2,442 couples)
 * SAFETY: Defaults to --dry-run (preview). Requires --execute to send live messages.
 * TEST MODE: Supports --test-phone=<10-or-12-digit-number> --cohort=<1-8> to test on user phone.
 * IDEMPOTENCY: Checkpoints saved to scripts/broadcast_state_gate_parking.json + MongoDB whatsapp_messages idempotencyKey.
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

const TEMPLATE_NAME = 'edkl_gate_parking_utility_text_v1';
const TEMPLATE_LANGUAGE = 'gu';
const STATE_FILE = path.resolve('scripts/broadcast_state_gate_parking.json');
const LOG_FILE = path.resolve('scripts/broadcast_gate_parking.log');
const DEFAULT_FALLBACK_CARD = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/prod/events/COUPLE-SEMINAR-25-OCTOBER-2026/registrations/EKDL-WH-0979/invitation/d07829c896259256e7941595a656aef2/invitation-v6.jpg';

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

function extractNumericToken(inquiryId) {
  if (!inquiryId) return 0;
  const match = String(inquiryId).match(/(\d+)$/);
  return match ? parseInt(match[1], 10) : 0;
}

// 8 Authoritative Cohorts (Configured with Bilingual Gate Names & Clean Parking)
export const COHORT_CONFIGS = [
  {
    id: 1,
    tierCode: 'PL',
    title: 'Pure Love (Sr. 1 to 150)',
    color: 'GOLDEN',
    gate: 'Gate C Lower (ગેટ C નીચેથી)',
    p4Name: 'PA',
    p4Url: 'https://maps.app.goo.gl/7rhvgqTRzvVZPBmY8',
    p2Name: 'PF',
    p2Url: 'https://maps.app.goo.gl/ifw9ggXhjFUrGxXe9',
    parkingText: `🔹 4-Wheeler (કાર): PA\nhttps://maps.app.goo.gl/7rhvgqTRzvVZPBmY8\n\n🔹 2-Wheeler (બાઈક): PF\nhttps://maps.app.goo.gl/ifw9ggXhjFUrGxXe9`
  },
  {
    id: 2,
    tierCode: 'PL',
    title: 'Pure Love (Sr. 151 onwards)',
    color: 'GOLDEN',
    gate: 'Gate D Lower (ગેટ D નીચેથી)',
    p4Name: 'PE',
    p4Url: 'https://maps.app.goo.gl/96w498x5XLKGGL2v9',
    p2Name: 'PF',
    p2Url: 'https://maps.app.goo.gl/ifw9ggXhjFUrGxXe9',
    parkingText: `🔹 4-Wheeler (કાર): PE\nhttps://maps.app.goo.gl/96w498x5XLKGGL2v9\n\n🔹 2-Wheeler (બાઈક): PF\nhttps://maps.app.goo.gl/ifw9ggXhjFUrGxXe9`
  },
  {
    id: 3,
    tierCode: 'FL',
    title: 'Forever Love (All)',
    color: 'BLUE',
    gate: 'Gate Privilege (ગેટ પ્રિવિલેજ)',
    p4Name: 'PC',
    p4Url: 'https://maps.app.goo.gl/STWnWgxeTQaew7ZSA',
    p2Name: 'PF',
    p2Url: 'https://maps.app.goo.gl/ifw9ggXhjFUrGxXe9',
    parkingText: `🔹 4-Wheeler (કાર): PC\nhttps://maps.app.goo.gl/STWnWgxeTQaew7ZSA\n\n🔹 2-Wheeler (બાઈક): PF\nhttps://maps.app.goo.gl/ifw9ggXhjFUrGxXe9`
  },
  {
    id: 4,
    tierCode: 'BL',
    title: 'Beloved (All)',
    color: 'PURPLE',
    gate: 'Gate Privilege (ગેટ પ્રિવિલેજ)',
    p4Name: 'PC & PA',
    p4Url: 'https://maps.app.goo.gl/STWnWgxeTQaew7ZSA',
    p2Name: 'PF',
    p2Url: 'https://maps.app.goo.gl/ifw9ggXhjFUrGxXe9',
    parkingText: `🔹 4-Wheeler (કાર): PC & PA\nPC Map: https://maps.app.goo.gl/STWnWgxeTQaew7ZSA\nPA Map: https://maps.app.goo.gl/7rhvgqTRzvVZPBmY8\n\n🔹 2-Wheeler (બાઈક): PF\nhttps://maps.app.goo.gl/ifw9ggXhjFUrGxXe9`
  },
  {
    id: 5,
    tierCode: 'HB',
    title: 'Heartbeat (Sr. 1 to 380)',
    color: 'GREEN',
    gate: 'Gate C Upper (ગેટ C ઉપર)',
    p4Name: 'PE & PD',
    p4Url: 'https://maps.app.goo.gl/96w498x5XLKGGL2v9',
    p2Name: 'PF',
    p2Url: 'https://maps.app.goo.gl/ifw9ggXhjFUrGxXe9',
    parkingText: `🔹 4-Wheeler (કાર): PE & PD\nPE Map: https://maps.app.goo.gl/96w498x5XLKGGL2v9\nPD Map: https://maps.app.goo.gl/btDdcjnQNxKMMD4j6\n\n🔹 2-Wheeler (બાઈક): PF\nhttps://maps.app.goo.gl/ifw9ggXhjFUrGxXe9`
  },
  {
    id: 6,
    tierCode: 'HB',
    title: 'Heartbeat (Sr. 381 onwards)',
    color: 'GREEN',
    gate: 'Gate D Upper (ગેટ D ઉપર)',
    p4Name: 'PE',
    p4Url: 'https://maps.app.goo.gl/96w498x5XLKGGL2v9',
    p2Name: 'PF',
    p2Url: 'https://maps.app.goo.gl/ifw9ggXhjFUrGxXe9',
    parkingText: `🔹 4-Wheeler (કાર): PE\nhttps://maps.app.goo.gl/96w498x5XLKGGL2v9\n\n🔹 2-Wheeler (બાઈક): PF\nhttps://maps.app.goo.gl/ifw9ggXhjFUrGxXe9`
  },
  {
    id: 7,
    tierCode: 'WH',
    title: 'Warm Hug (Sr. 1 to 460)',
    color: 'RED',
    gate: 'Gate C Upper (ગેટ C ઉપર)',
    p4Name: 'PE',
    p4Url: 'https://maps.app.goo.gl/96w498x5XLKGGL2v9',
    p2Name: 'PF',
    p2Url: 'https://maps.app.goo.gl/ifw9ggXhjFUrGxXe9',
    parkingText: `🔹 4-Wheeler (કાર): PE\nhttps://maps.app.goo.gl/96w498x5XLKGGL2v9\n\n🔹 2-Wheeler (બાઈક): PF\nhttps://maps.app.goo.gl/ifw9ggXhjFUrGxXe9`
  },
  {
    id: 8,
    tierCode: 'WH',
    title: 'Warm Hug (Sr. 461 onwards)',
    color: 'RED',
    gate: 'Gate D Upper (ગેટ D ઉપર)',
    p4Name: 'PE',
    p4Url: 'https://maps.app.goo.gl/96w498x5XLKGGL2v9',
    p2Name: 'PF',
    p2Url: 'https://maps.app.goo.gl/ifw9ggXhjFUrGxXe9',
    parkingText: `🔹 4-Wheeler (કાર): PE\nhttps://maps.app.goo.gl/96w498x5XLKGGL2v9\n\n🔹 2-Wheeler (બાઈક): PF\nhttps://maps.app.goo.gl/ifw9ggXhjFUrGxXe9`
  }
];

export function buildMessageText(cohort, reg = {}) {
  const inq = reg.inquiryId || 'EKDL-PASS';
  return `💞 એક દુજે કે લિયે – કપલ સેમિનાર (સુરત) 💞
પ્રવેશ અને પાર્કિંગ માર્ગદર્શન (Entry & Parking Guidance)

નમસ્તે 🙏,
એક દુજે કે લિયે કપલ સેમિનાર માટે આપનું રજીસ્ટ્રેશન કન્ફર્મ થયેલ છે. આપની સુવિધા માટે પ્રવેશ ગેટ, પાર્કિંગ અને નિયમોની વિગત નીચે મુજબ છે:

🎟️ પ્રવેશ અને પાસ વિગત:
• Registration ID: ${inq}
• Pass Color: ${cohort.color}
• Entry Gate: ${cohort.gate}

🚗 પાર્કિંગ વ્યવસ્થા:
🔹 4-Wheeler: ${cohort.p4Name || 'PE'}
${cohort.p4Url || ''}
🔹 2-Wheeler: ${cohort.p2Name || 'PF'}
${cohort.p2Url || ''}

⚠️ પ્રવેશ નિયમો અને માર્ગદર્શિકા (Strict Guidelines):
⏰ સમયસર પધારવું: કાર્યક્રમ બપોરે 1:30 વાગ્યે શરૂ થશે (ગેટ 12:30 PM ખૂલશે).
🚫 બાળકો માટે પ્રવેશ નથી (સેમિનાર ફક્ત દંપતીઓ માટે જ છે).
🚭 કોઈપણ નશાકારક પદાર્થ સ્ટેડિયમ પરિસરમાં સંપૂર્ણ પ્રતિબંધિત છે.
🍔 બહારથી ખાદ્ય સામગ્રી કે પીણાં લાવવાની સખત મનાઈ છે.

📲 સ્ટેડિયમ પ્રવેશ વખતે બતાવવા માટે નીચે આપેલા બટન પર ક્લિક કરી આપનો ડિજિટલ પાસ ડાઉનલોડ કરી સાચવી રાખવો.

[FOOTER]: એક દુજે કે લિયે • Ek Duje Ke Liye
[BUTTON]: View Digital Pass -> https://www.ekdujekeliye.in/pass/${inq}`;
}

async function sendViaMetaTemplate(recipientPhone, cohort, reg, activeTemplate = TEMPLATE_NAME, maxRetries = 3) {
  const fullPhone = recipientPhone.startsWith('91') && recipientPhone.length === 12
    ? recipientPhone
    : `91${recipientPhone.slice(-10)}`;

  let cardUrl = reg?.invitationCardUrl;
  if (cardUrl && cardUrl.includes('media.ekdujekeliye.in')) {
    cardUrl = cardUrl.replace('https://media.ekdujekeliye.in', 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev');
  }
  if (!cardUrl) cardUrl = DEFAULT_FALLBACK_CARD;

  const inqToken = reg?.inquiryId || 'EKDL-PASS';
  const sendUrl = `https://graph.facebook.com/v26.0/${PHONE_NUMBER_ID}/messages`;

  const cleanParking = (cohort.parkingText || '').replace(/\r?\n+/g, ' | ').trim();

  let bodyParams;
  if (activeTemplate.includes('v5') || activeTemplate.includes('v6') || activeTemplate.includes('v7') || activeTemplate.includes('utility_text_v1')) {
    bodyParams = [
      { type: 'text', text: inqToken },
      { type: 'text', text: cohort.color },
      { type: 'text', text: cohort.gate },
      { type: 'text', text: cohort.p4Name || 'PE' },
      { type: 'text', text: cohort.p4Url || 'https://maps.app.goo.gl/96w498x5XLKGGL2v9' },
      { type: 'text', text: cohort.p2Name || 'PF' },
      { type: 'text', text: cohort.p2Url || 'https://maps.app.goo.gl/ifw9ggXhjFUrGxXe9' }
    ];
  } else if (activeTemplate.includes('v3') || activeTemplate.includes('v4')) {
    bodyParams = [
      { type: 'text', text: inqToken },
      { type: 'text', text: cohort.color },
      { type: 'text', text: cohort.gate },
      { type: 'text', text: cleanParking }
    ];
  } else {
    bodyParams = [
      { type: 'text', text: cohort.color },
      { type: 'text', text: cohort.gate },
      { type: 'text', text: inqToken },
      { type: 'text', text: cleanParking }
    ];
  }

  const components = [];
  if (!activeTemplate.includes('text_')) {
    components.push({
      type: 'header',
      parameters: [
        {
          type: 'image',
          image: { link: cardUrl }
        }
      ]
    });
  }
  components.push({
    type: 'body',
    parameters: bodyParams
  });
  components.push({
    type: 'button',
    sub_type: 'url',
    index: '0',
    parameters: [
      {
        type: 'text',
        text: inqToken
      }
    ]
  });

  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: fullPhone,
    type: 'template',
    template: {
      name: activeTemplate,
      language: { code: TEMPLATE_LANGUAGE },
      components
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
      if (res.ok && data.messages && data.messages[0]) {
        return { success: true, messageId: data.messages[0].id };
      }
      if (data.error && data.error.code === 131048) {
        await sleep(2000 * attempt);
        continue;
      }
      console.log('=== META SEND ERROR ===', JSON.stringify(data, null, 2));
      return { success: false, error: data.error?.message || JSON.stringify(data) };
    } catch (err) {
      if (attempt === maxRetries) {
        return { success: false, error: err.message };
      }
      await sleep(1000 * attempt);
    }
  }
  return { success: false, error: 'MAX_RETRIES_EXCEEDED' };
}

async function checkTemplateStatus(tmplName = TEMPLATE_NAME) {
  const checkUrl = `https://graph.facebook.com/v26.0/${WABA_ID}/message_templates?name=${tmplName}&fields=name,status,category,language,rejected_reason`;
  const res = await fetch(checkUrl, {
    headers: { Authorization: `Bearer ${ACCESS_TOKEN}` }
  });
  const data = await res.json();
  const tmpl = data.data && data.data[0];
  return tmpl ? tmpl.status : 'NOT_FOUND';
}

async function main() {
  const args = process.argv.slice(2);
  const isExecute = args.includes('--execute');
  let limitArg = 0;
  let testPhone = null;
  let testCohortId = 1;
  let explicitTemplate = null;

  for (const arg of args) {
    if (arg.startsWith('--limit=')) limitArg = parseInt(arg.split('=')[1], 10);
    if (arg.startsWith('--test-phone=')) testPhone = arg.split('=')[1].replace(/\D/g, '');
    if (arg.startsWith('--cohort=')) testCohortId = parseInt(arg.split('=')[1], 10);
    if (arg.startsWith('--template=')) explicitTemplate = arg.split('=')[1];
  }

  let activeTemplate = explicitTemplate || TEMPLATE_NAME;
  let activeStatus = await checkTemplateStatus(activeTemplate);

  console.log('====================================================');
  console.log('📢 EK DUJE KE LIYE — GATE ENTRY & PARKING BROADCAST');
  console.log(`Active Template: ${activeTemplate} [Status: ${activeStatus}]`);
  console.log(`Category       : UTILITY`);
  console.log(`Mode           : ${isExecute ? '🚀 LIVE EXECUTION (Sending Messages)' : '🔍 DRY RUN (Preview Only)'}`);
  if (testPhone) console.log(`Test To        : +91 ${testPhone} (Cohort ${testCohortId})`);
  console.log('====================================================');

  if (isExecute && activeStatus !== 'APPROVED') {
    console.error(`❌ Cannot execute live broadcast: Active template "${activeTemplate}" is currently ${activeStatus}. Must be APPROVED on Meta.`);
    process.exit(1);
  }

  // Handle single test message dispatch if requested
  if (testPhone) {
    const targetCohort = COHORT_CONFIGS.find(c => c.id === testCohortId) || COHORT_CONFIGS[0];
    const dummyReg = {
      inquiryId: 'EKDL-TEST-001',
      husbandName: 'Test Husband',
      wifeName: 'Test Wife',
      invitationCardUrl: DEFAULT_FALLBACK_CARD
    };
    console.log(`\nSending single test message to +91 ${testPhone}...`);
    console.log(`Cohort: ${targetCohort.title}`);
    console.log(`Message Preview:\n---\n${buildMessageText(targetCohort, dummyReg)}\n---`);
    if (!isExecute) {
      console.log(`\n(Add --execute to actually dispatch this test message)`);
      return;
    }
    const result = await sendViaMetaTemplate(testPhone, targetCohort, dummyReg, activeTemplate);
    console.log('Test dispatch result:', result);
    return;
  }

  console.log(`Connecting to MongoDB...`);
  const conn = await mongoose.createConnection(MONGO_URI, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');

  console.log(`Fetching approved attendees (excluding VVIP)...`);
  const rawApproved = await octDb.collection('submission').find({
    status: 'approved',
    isDeleted: { $ne: true }
  }).toArray();

  const isVvip = (s) => (s.inquiryId && s.inquiryId.includes('VVIP')) || s.zoneId === 'zone-vvip-guest' || s.freeSeatType === 'VVIP';
  const allApproved = rawApproved.filter(s => !isVvip(s));
  console.log(`Found ${allApproved.length} approved attendees (across 5 public tiers).`);

  // Tier groupings matching authoritative roster order
  const tiers = [
    { code: 'PL', filter: (s) => (s.inquiryId && s.inquiryId.includes('-PL-')) || s.zoneId === 'zone-pure-love' || s.selectedZoneId === 'zone-pure-love' },
    { code: 'FL', filter: (s) => (s.inquiryId && s.inquiryId.includes('-FL-')) || s.zoneId === 'zone-forever-love' || s.selectedZoneId === 'zone-forever-love' },
    { code: 'BL', filter: (s) => (s.inquiryId && s.inquiryId.includes('-BL-')) || s.zoneId === 'zone-beloved' || s.selectedZoneId === 'zone-beloved' },
    { code: 'HB', filter: (s) => (s.inquiryId && s.inquiryId.includes('-HB-')) || s.zoneId === 'zone-heartbeat' || s.selectedZoneId === 'zone-heartbeat' },
    { code: 'WH', filter: (s) => (s.inquiryId && s.inquiryId.includes('-WH-')) || s.zoneId === 'zone-warm-hug' || s.selectedZoneId === 'zone-warm-hug' }
  ];

  const assignedSet = new Set();
  const tierMap = {};
  for (const t of tiers) {
    const matched = allApproved.filter(s => {
      if (assignedSet.has(s._id.toString())) return false;
      if (t.filter(s)) {
        assignedSet.add(s._id.toString());
        return true;
      }
      return false;
    });
    matched.sort((a, b) => extractNumericToken(a.inquiryId) - extractNumericToken(b.inquiryId));
    tierMap[t.code] = matched;
  }

  // Assign recipients to the 8 Cohorts
  const cohortRecipients = [];

  // Cohort 1: PL 1 to 150
  tierMap['PL'].slice(0, 150).forEach((reg, idx) => {
    cohortRecipients.push({ reg, cohort: COHORT_CONFIGS[0], srNo: idx + 1 });
  });

  // Cohort 2: PL 151 onwards
  tierMap['PL'].slice(150).forEach((reg, idx) => {
    cohortRecipients.push({ reg, cohort: COHORT_CONFIGS[1], srNo: 151 + idx });
  });

  // Cohort 3: FL All
  tierMap['FL'].forEach((reg, idx) => {
    cohortRecipients.push({ reg, cohort: COHORT_CONFIGS[2], srNo: idx + 1 });
  });

  // Cohort 4: BL All
  tierMap['BL'].forEach((reg, idx) => {
    cohortRecipients.push({ reg, cohort: COHORT_CONFIGS[3], srNo: idx + 1 });
  });

  // Cohort 5: HB 1 to 380
  tierMap['HB'].slice(0, 380).forEach((reg, idx) => {
    cohortRecipients.push({ reg, cohort: COHORT_CONFIGS[4], srNo: idx + 1 });
  });

  // Cohort 6: HB 381 onwards
  tierMap['HB'].slice(380).forEach((reg, idx) => {
    cohortRecipients.push({ reg, cohort: COHORT_CONFIGS[5], srNo: 381 + idx });
  });

  // Cohort 7: WH 1 to 460
  tierMap['WH'].slice(0, 460).forEach((reg, idx) => {
    cohortRecipients.push({ reg, cohort: COHORT_CONFIGS[6], srNo: idx + 1 });
  });

  // Cohort 8: WH 461 onwards
  tierMap['WH'].slice(460).forEach((reg, idx) => {
    cohortRecipients.push({ reg, cohort: COHORT_CONFIGS[7], srNo: 461 + idx });
  });

  console.log(`\n--- COHORT DISTRIBUTION SUMMARY ---`);
  for (const c of COHORT_CONFIGS) {
    const list = cohortRecipients.filter(item => item.cohort.id === c.id);
    console.log(` • Cohort ${c.id} [${c.title}]: ${list.length} couples | Color: ${c.color} | Gate: ${c.gate}`);
  }
  console.log(`TOTAL TARGETED: ${cohortRecipients.length} couples\n`);

  if (!isExecute) {
    console.log('--- SAMPLE RECIPIENT PREVIEWS (First recipient from each cohort) ---');
    for (const c of COHORT_CONFIGS) {
      const sample = cohortRecipients.find(item => item.cohort.id === c.id);
      if (sample) {
        const r = sample.reg;
        console.log(`\n[Cohort ${c.id}: ${c.title}]`);
        console.log(`Attendee: ${r.husbandName || ''} & ${r.wifeName || ''} | Token: ${r.inquiryId} | Sr: ${sample.srNo}`);
        console.log(`Phone: +91 ${r.phoneNumber} | Gate: ${c.gate}`);
        console.log(`Card Image: ${r.invitationCardUrl?.slice(0, 75)}...`);
        console.log(`Pass Button URL: https://www.ekdujekeliye.in/pass/${r.inquiryId}`);
      }
    }

    console.log('\n====================================================');
    console.log('ℹ️  DRY RUN COMPLETED.');
    console.log('To send a test message to your phone:');
    console.log('  node scripts/broadcast_gate_and_parking.mjs --test-phone=<YOUR_PHONE> --cohort=1 --execute');
    console.log('To execute the live broadcast to all 2,442 couples:');
    console.log('  node scripts/broadcast_gate_and_parking.mjs --execute');
    console.log('====================================================\n');
    await conn.close();
    return;
  }

  // LIVE EXECUTION
  const state = loadState();
  state.total = cohortRecipients.length;
  if (!state.startedAt) state.startedAt = new Date().toISOString();

  let targetList = cohortRecipients;
  if (limitArg > 0) {
    targetList = targetList.slice(0, limitArg);
    console.log(`Restricting execution to first ${limitArg} recipients (--limit flag active).`);
  }

  console.log(`Beginning dispatch to ${targetList.length} couples...`);
  const BATCH_SIZE = 10;
  const BATCH_DELAY_MS = 500; // ~20 msgs/second

  let sentCount = Object.keys(state.sent).length;
  let failedCount = Object.keys(state.failed).length;
  let skippedCount = Object.keys(state.skipped).length;

  for (let i = 0; i < targetList.length; i += BATCH_SIZE) {
    const chunk = targetList.slice(i, i + BATCH_SIZE);

    await Promise.all(chunk.map(async ({ reg, cohort, srNo }) => {
      const inqId = reg.inquiryId;

      if (state.sent[inqId]) return;

      if (reg.whatsappOptOutAt) {
        state.skipped[inqId] = { reason: 'OPTED_OUT', phone: reg.phoneNumber };
        skippedCount++;
        return;
      }

      const rawPhone = reg.phoneNumber || reg.husband?.phone || reg.wife?.phone;
      let cleanPhone = String(rawPhone || '').replace(/\D/g, '');
      if (cleanPhone.length > 10 && cleanPhone.startsWith('91')) cleanPhone = cleanPhone.slice(2);
      if (cleanPhone.length !== 10 || /^0{10}$/.test(cleanPhone) || /^1{10}$/.test(cleanPhone)) {
        state.skipped[inqId] = { reason: 'INVALID_PHONE', rawPhone };
        skippedCount++;
        return;
      }

      const fullPhone = `91${cleanPhone}`;
      const coupleName = `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || 'Respected Couple';

      const res = await sendViaMetaTemplate(fullPhone, cohort, reg, activeTemplate);

      if (res.success) {
        state.sent[inqId] = {
          messageId: res.messageId,
          phone: fullPhone,
          cohortId: cohort.id,
          srNo,
          sentAt: new Date().toISOString()
        };
        sentCount++;

        // Log to MongoDB whatsapp_messages collection for Super Admin visibility
        await octDb.collection('whatsapp_messages').insertOne({
          recipientPhone: fullPhone,
          maskedPhone: fullPhone.slice(0, 6) + '****' + fullPhone.slice(-2),
          customerName: coupleName,
          inquiryId: inqId,
          registrationId: reg._id,
          eventId: 'prog-25oct-mega-seminar-2026',
          templateName: activeTemplate,
          language: TEMPLATE_LANGUAGE,
          category: 'UTILITY',
          trigger: 'gate_and_parking_guidance_v2',
          cohortId: cohort.id,
          gate: cohort.gate,
          providerMessageId: res.messageId,
          status: 'sent',
          idempotencyKey: `GATE_PARK_V2_OCT25_${inqId}`,
          sentAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date()
        }).catch(() => {});

        // Tag registration
        await octDb.collection('submission').updateOne(
          { _id: reg._id },
          {
            $set: {
              whatsappGateParkingSentAt: new Date(),
              whatsappGateParkingMessageId: res.messageId,
              assignedGate: cohort.gate,
              cohortId: cohort.id
            }
          }
        ).catch(() => {});
      } else {
        state.failed[inqId] = {
          error: res.error,
          phone: fullPhone,
          cohortId: cohort.id,
          failedAt: new Date().toISOString()
        };
        failedCount++;
      }
    }));

    saveState(state);
    process.stdout.write(`\rProgress: [Sent: ${sentCount} | Failed: ${failedCount} | Skipped: ${skippedCount} / Total: ${targetList.length}]`);
    await sleep(BATCH_DELAY_MS);
  }

  state.completedAt = new Date().toISOString();
  saveState(state);
  console.log(`\n\n🎉 BROADCAST COMPLETE!`);
  console.log(` • Sent Successfully: ${sentCount}`);
  console.log(` • Failed: ${failedCount}`);
  console.log(` • Skipped: ${skippedCount}`);
  console.log(`State saved to: ${STATE_FILE}`);

  await conn.close();
}

main().catch(err => {
  console.error('\nFatal Error in broadcast runner:', err);
  process.exit(1);
});
