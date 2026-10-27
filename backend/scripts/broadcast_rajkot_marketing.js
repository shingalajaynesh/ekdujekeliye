/**
 * Rajkot 27 October Marketing Broadcast Script
 * 
 * Audience: C:\Users\jayne\Downloads\Ekdj.csv (3,483 valid unique contacts)
 * Template: edkl_rajkot_27oct_urgent_v1 (Category: MARKETING, Language: gu)
 * 
 * Usage:
 *   1. Dry Run / Audit & Cost Estimation:
 *      node backend/scripts/broadcast_rajkot_marketing.js
 * 
 *   2. Send Live Test Message to Admin / Specific Number:
 *      node backend/scripts/broadcast_rajkot_marketing.js --test=918320594829
 * 
 *   3. Execute Live Broadcast (Once approved on Meta and user confirms):
 *      node backend/scripts/broadcast_rajkot_marketing.js --execute
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

// Load environment variables manually if running as standalone script
function loadEnv() {
  const envCandidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'backend', '.env'),
    path.resolve(process.cwd(), '../backend', '.env')
  ];
  for (const envPath of envCandidates) {
    if (fs.existsSync(envPath)) {
      const lines = fs.readFileSync(envPath, 'utf8').split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
          const idx = trimmed.indexOf('=');
          const key = trimmed.substring(0, idx).trim();
          const val = trimmed.substring(idx + 1).trim();
          if (!process.env[key]) process.env[key] = val;
        }
      }
      break;
    }
  }
}
loadEnv();

const TEMPLATE_NAME = 'edkl_rajkot_27oct_urgent_v1';
const CSV_PATH = 'C:\\Users\\jayne\\Downloads\\Ekdj.csv';

// Meta pricing for India (Category: MARKETING)
const META_MARKETING_RATE_INR = 0.86; // Meta base per marketing conversation in India
const META_MARKETING_WITH_GST_INR = 1.01; // With 18% GST

export async function runRajkotBroadcast() {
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

  console.log('================================================================');
  console.log('RAJKOT 27 OCTOBER — HEMU GADHVI HALL MARKETING BROADCAST');
  console.log(`Mode: ${testPhone ? `🧪 TEST MODE to ${testPhone}` : (isExecute ? '🔴 LIVE DISPATCH' : '🟡 DRY RUN / AUDIT')}`);
  console.log(`Template: ${TEMPLATE_NAME} (MARKETING, gu)`);
  console.log(`CSV Source: ${CSV_PATH}`);
  console.log('================================================================\n');

  const wabaId = process.env.WHATSAPP_WABA_ID;
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!wabaId || !token || !phoneId) {
    console.error('❌ Missing WhatsApp Meta credentials in environment.');
    process.exit(1);
  }

  // 1. Check template status on Meta
  const statusRes = await fetch(`https://graph.facebook.com/v19.0/${wabaId}/message_templates?name=${TEMPLATE_NAME}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const statusData = await statusRes.json();
  const template = statusData.data?.[0];

  console.log(`Meta Template Status: ${template?.status || 'NOT CREATED'} (Category: ${template?.category || 'N/A'}, Language: ${template?.language || 'N/A'})`);
  if (template?.rejected_reason) {
    console.warn(`Rejection reason: ${template.rejected_reason}`);
  }

  // 2. TEST Mode Execution
  if (testPhone) {
    const clean10 = testPhone.slice(-10);
    const fullTestPhone = `91${clean10}`;

    console.log(`\n🚀 Sending test message to: ${fullTestPhone}`);

    // If template is approved, send as template. If pending, send as text to test phone.
    const sendUrl = `https://graph.facebook.com/v19.0/${phoneId}/messages`;
    let payload;

    if (template && template.status === 'APPROVED') {
      payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: fullTestPhone,
        type: 'template',
        template: {
          name: TEMPLATE_NAME,
          language: { code: template.language || 'gu' },
          components: []
        }
      };
    } else {
      console.log(`(Template is ${template?.status || 'NOT READY'}. Sending direct preview text to open customer window for testing)`);
      payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: fullTestPhone,
        type: 'text',
        text: {
          preview_url: true,
          body: `*નમસ્કાર રાજકોટ વાસીઓ*🙏🏻😊\n\nહું આપનો દોસ્ત *મનીષ વઘાસિયા તમારા શહેર રાજકોટમાં આજે સાંજે 8:00 વાગ્યે* હેમુ ગઢવી હોલ ખાતે *સેફાયર ઇવેન્ટ્સ* દ્વારા આયોજિત *"એક દૂજે કે લિયે"*💕 સેશન માં ફરીથી આપને મળવા આવી રહ્યો છું...\n\nઆવો મિત્રો સાથે મળીને પ્રેમને જાણીએ, અનુભવીએ અને જીવનમાં પ્રેમની નવી સુગંધ ઉમેરીએ.. \n\n🎟️ *હવે LIMITED SEATS જ બાકી છે!*\n\n 🔥 તમારી *સીટ અત્યારે જ બુક કરો* અને આ ખાસ સાંજનો ભાગ બનો! ❤️👇🏻\n\nhttps://wowsly.com/events/ek-duje-ke-liye---27th-october,-rajkot/3568\n\n⏰*સમય:* આજે રાત્રે 8:00 થી 12:00\n📍*સ્થળ:* હેમુ ગઢવી હોલ, રાજકોટ\n\n🎫 *TICKET PRICES*\n\n ✨ *Regular Ticket* – ₹1,499/- \n👑 *VIP Ticket* – ₹1,999/-\n\n📲 ટિકિટ બુકિંગ અને વધુ માહિતી માટે સંપર્ક કરો:\n 📞 *9157192939 | 8238246169*\n\n⚡ *HURRY UP! BOOK YOUR TICKETS NOW!*🎟️`
        }
      };
    }

    try {
      const res = await fetch(sendUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      console.log('Meta API Response:', JSON.stringify(data, null, 2));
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
  const dbUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  let db = null;
  try {
    await mongoose.connect(dbUri, { family: 4 });
    db = mongoose.connection.db;
    console.log(`Connected to database: ${mongoose.connection.name}`);
  } catch (err) {
    console.warn(`Database connection note: ${err.message}. Proceeding without local persistence.`);
  }

  // 4. Parse CSV
  if (!fs.existsSync(CSV_PATH)) {
    console.error(`CSV file not found at: ${CSV_PATH}`);
    process.exit(1);
  }

  function normalizeIndianMobile(raw) {
    if (!raw) return null;
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
      return digits;
    }
    if (digits.length === 11 && digits.startsWith('0') && /^[6-9]\d{9}$/.test(digits.slice(1))) {
      return digits.slice(1);
    }
    if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
      return digits.slice(2);
    }
    return null;
  }

  const content = fs.readFileSync(CSV_PATH, 'utf8');
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  const dataLines = lines.slice(1);

  const phoneMap = new Map();
  const invalidRows = [];
  let duplicatesCount = 0;

  dataLines.forEach((line, idx) => {
    const parts = line.split(',');
    const srNo = parts[0]?.trim() || '';
    const rawMobile = parts[1]?.trim().replace(/^["']|["']$/g, '') || '';
    const normalized = normalizeIndianMobile(rawMobile);

    if (!normalized) {
      invalidRows.push({ rowIdx: idx + 2, srNo, raw: rawMobile });
    } else {
      if (!phoneMap.has(normalized)) {
        phoneMap.set(normalized, { srNo, phone: normalized, rawMobile });
      } else {
        duplicatesCount++;
      }
    }
  });

  const uniqueRecipients = Array.from(phoneMap.values());

  // Check already sent from database
  let pendingRecipients = uniqueRecipients;
  let alreadySentCount = 0;

  if (db) {
    const existing = await db.collection('whatsapp_messages').find({
      idempotencyKey: { $regex: '^RAJKOT_27OCT_' },
      status: { $in: ['SENT', 'DELIVERED', 'READ'] }
    }).project({ recipientPhone: 1, idempotencyKey: 1 }).toArray();

    const alreadySentPhones = new Set(existing.map(e => e.recipientPhone.replace(/\D/g, '').slice(-10)));
    alreadySentCount = alreadySentPhones.size;
    pendingRecipients = uniqueRecipients.filter(r => !alreadySentPhones.has(r.phone));
  }

  // 5. Cost Breakdown
  const totalBaseCost = (uniqueRecipients.length * META_MARKETING_RATE_INR).toFixed(2);
  const totalWithGst = (uniqueRecipients.length * META_MARKETING_WITH_GST_INR).toFixed(2);

  console.log('\n================================================================');
  console.log('AUDIENCE & MARKETING COST SUMMARY');
  console.log('================================================================');
  console.log(`Total CSV Data Rows    : ${dataLines.length}`);
  console.log(`Unique Valid Contacts  : ${uniqueRecipients.length}`);
  console.log(`Duplicates in CSV      : ${duplicatesCount}`);
  console.log(`Invalid Phone Numbers  : ${invalidRows.length}`);
  console.log(`Already Sent in DB     : ${alreadySentCount}`);
  console.log(`Pending to Dispatch    : ${pendingRecipients.length}`);
  console.log('----------------------------------------------------------------');
  console.log(`Meta Marketing Rate/Msg : ₹${META_MARKETING_RATE_INR} (Base) | ₹${META_MARKETING_WITH_GST_INR} (incl. 18% GST)`);
  console.log(`Total Campaign Base Cost: ₹${totalBaseCost}`);
  console.log(`Total Estimated Cost    : ₹${totalWithGst} (incl. 18% GST)`);
  console.log('================================================================\n');

  if (invalidRows.length > 0) {
    console.log('Invalid rows found:');
    invalidRows.forEach(r => console.log(`  - Line ${r.rowIdx} (Sr ${r.srNo}): "${r.raw}"`));
    console.log('');
  }

  if (!isExecute) {
    console.log('================================================================');
    console.log('🟡 DRY RUN COMPLETE (No broadcast messages were sent)');
    console.log('----------------------------------------------------------------');
    console.log('Next Steps:');
    console.log('1. Review test message received on your WhatsApp.');
    console.log('2. Confirm cost and numbers.');
    console.log('3. When ready, execute live broadcast:');
    console.log('   node backend/scripts/broadcast_rajkot_marketing.js --execute');
    console.log('================================================================\n');

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    return;
  }

  // 6. Live Execution Guard
  if (!template || template.status !== 'APPROVED') {
    console.error(`\n❌ Cannot execute live broadcast: Template "${TEMPLATE_NAME}" status is "${template?.status || 'NOT FOUND'}" (must be APPROVED).`);
    process.exit(1);
  }

  console.log(`\n🚀 STARTING LIVE BROADCAST DISPATCH to ${pendingRecipients.length} recipients...`);
  const sendUrl = `https://graph.facebook.com/v19.0/${phoneId}/messages`;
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
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fullPhone,
          type: 'template',
          template: {
            name: TEMPLATE_NAME,
            language: { code: template.language || 'gu' },
            components: []
          }
        })
      });

      const data = await res.json();

      if (data.messages && data.messages[0]?.id) {
        sent++;
        const wamid = data.messages[0].id;
        dispatchLogs.push({ phone: rec.phone, status: 'SENT', wamid });

        if (db) {
          const masked = fullPhone.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2');
          await db.collection('whatsapp_messages').insertOne({
            messageId: wamid,
            providerMessageId: wamid,
            recipientPhone: fullPhone,
            recipientMasked: masked,
            templateName: TEMPLATE_NAME,
            templateCategory: 'MARKETING',
            templateLanguage: template.language || 'gu',
            trigger: 'rajkot_marketing_broadcast',
            type: 'MARKETING_INVITATION',
            status: 'SENT',
            idempotencyKey: `RAJKOT_27OCT_${rec.phone}`,
            sentAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
            payload: { templateName: TEMPLATE_NAME }
          });
        }
        if (sent % 100 === 0 || i === pendingRecipients.length - 1) {
          console.log(`[PROGRESS] Sent: ${sent} | Failed: ${failed} | Processed: ${i + 1}/${pendingRecipients.length} (${Math.round(((i + 1) / pendingRecipients.length) * 100)}%)`);
        }
      } else {
        failed++;
        const errMsg = data.error?.message || 'Unknown error';
        const errCode = data.error?.code;
        dispatchLogs.push({ phone: rec.phone, status: 'FAILED', code: errCode, error: errMsg });
        console.error(`[FAIL] ${rec.phone}: [${errCode || 'N/A'}] ${errMsg}`);
        
        // If rate limit reached (130429 or 80007), pause for 3 seconds
        if (errCode === 130429 || errCode === 80007) {
          console.warn('⚠️ Meta rate limit hit, pausing for 3 seconds...');
          await new Promise(r => setTimeout(r, 3000));
        }
      }
    } catch (err) {
      failed++;
      dispatchLogs.push({ phone: rec.phone, status: 'ERROR', error: err.message });
      console.error(`[ERROR] ${rec.phone}:`, err.message);
    }

    // Rate limit: 80ms throttle (~12 messages per second, well within Meta Tier 250mps limit)
    await new Promise(r => setTimeout(r, 80));
  }

  console.log(`\n\n================================================================`);
  console.log(`RAJKOT BROADCAST COMPLETE!`);
  console.log(`Successfully Sent: ${sent}`);
  console.log(`Failed           : ${failed}`);
  console.log(`================================================================`);

  // Save audit log
  const auditPath = path.resolve(process.cwd(), 'backups/rajkot_27oct_broadcast_audit.json');
  fs.mkdirSync(path.dirname(auditPath), { recursive: true });
  fs.writeFileSync(auditPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    totalCSV: dataLines.length,
    uniqueContacts: uniqueRecipients.length,
    sentCount: sent,
    failedCount: failed,
    logs: dispatchLogs
  }, null, 2));
  console.log(`Audit log saved to: ${auditPath}`);

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

runRajkotBroadcast().catch(console.error);

