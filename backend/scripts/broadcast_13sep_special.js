/**
 * 13 September Special Evening Broadcast Script
 * 
 * Audience: Confirmed attendees (328 unique contacts) from Pandit Dindayal Upadhyay Nagargruh show.
 * Template: edkl_13sep_special_evening_mkt_v1 (Meta Approved Marketing Template)
 * Features:
 *  - 10-digit mobile number deduplication
 *  - Idempotent tracking in MongoDB via BROADCAST_13SEP_{phone}
 *  - Safe rate limiting (100ms per dispatch)
 *  - Local audit JSON logging in backups/
 */
import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function broadcast13SepSpecial() {
  const isExecute = process.argv.includes('--execute');
  const templateArg = process.argv.find(a => a.startsWith('--template='));
  let chosenTemplate = templateArg ? templateArg.split('=')[1] : null;

  console.log('================================================================');
  console.log(`13 SEPTEMBER SPECIAL EVENING BROADCAST — ${isExecute ? '🔴 LIVE DISPATCH' : '🟡 DRY RUN / AUDIT'}`);
  console.log('================================================================');

  const newCsvPath = path.resolve(process.cwd(), '../CSV/Vadodara - Ek Duje Ke Liye-Replies-13-9-2026 16-32.csv');
  const csvPath = path.resolve(process.cwd(), '../CSV/Ek Duje Ke Liye-Replies-13-9-2026 16-32.csv');
  const localCsvPath = path.resolve(process.cwd(), 'CSV/Vadodara - Ek Duje Ke Liye-Replies-13-9-2026 16-32.csv');
  const resolvedPath = fs.existsSync(newCsvPath) ? newCsvPath : (fs.existsSync(csvPath) ? csvPath : (fs.existsSync(localCsvPath) ? localCsvPath : 'd:/WEBSITE DEVELOPMENT/ekdujekeliye/CSV/Vadodara - Ek Duje Ke Liye-Replies-13-9-2026 16-32.csv'));

  if (!fs.existsSync(resolvedPath)) {
    console.error('CSV file not found at:', resolvedPath);
    process.exit(1);
  }

  // 1. Resolve template
  const wabaId = env.WHATSAPP_WABA_ID;
  const candidateTemplates = chosenTemplate 
    ? [chosenTemplate] 
    : ['edkl_13sep_special_evening_mkt_v1'];

  let approvedTemplate = null;
  let templateName = null;

  for (const name of candidateTemplates) {
    const statusRes = await fetch(`https://graph.facebook.com/v26.0/${wabaId}/message_templates?name=${name}`, {
      headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
    });
    const statusData = await statusRes.json();
    const t = statusData.data?.[0];
    console.log(`Candidate Template "${name}": ${t?.status || 'NOT FOUND'} (Category: ${t?.category || 'N/A'})`);
    if (t?.status === 'APPROVED' && !approvedTemplate) {
      approvedTemplate = t;
      templateName = name;
    }
  }

  if (!approvedTemplate && !chosenTemplate) {
    // If neither is approved yet, check status of the first one
    templateName = 'edkl_13sep_special_evening_v1';
  } else if (chosenTemplate) {
    templateName = chosenTemplate;
  }

  if (isExecute && (!approvedTemplate || approvedTemplate.status !== 'APPROVED')) {
    console.error(`\n❌ Cannot execute live dispatch: Template "${templateName}" is not APPROVED by Meta.`);
    process.exit(1);
  }

  // 2. Connect to DB for idempotency & logging
  const dbUri = env.PROD_MONGO_URI || env.MONGO_URI;
  let db = null;
  try {
    await mongoose.connect(dbUri, { family: 4 });
    db = mongoose.connection.db;
    console.log(`Connected to database: ${mongoose.connection.name}`);
  } catch (err) {
    console.warn(`Database connection note: ${err.message}.`);
  }

  // 3. Parse CSV
  const content = fs.readFileSync(resolvedPath, 'utf8');
  const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
  const rows = lines.slice(1);

  const phoneMap = new Map();
  let invalidCount = 0;

  rows.forEach((row) => {
    const parts = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === ',' && !inQuotes) {
        parts.push(cur);
        cur = '';
      } else cur += ch;
    }
    parts.push(cur);

    const name = (parts[0] || '').replace(/^"|"$/g, '').trim();
    const rawPhone = (parts[1] || '').replace(/^"|"$/g, '').trim();
    const payStatus = (parts[10] || '').replace(/^"|"$/g, '').trim();

    let clean = rawPhone.replace(/\D/g, '');
    if (clean.length > 10) clean = clean.slice(-10);

    if (!clean || clean.length !== 10 || /^0{10}$/.test(clean) || /^1{10}$/.test(clean)) {
      invalidCount++;
    } else {
      if (!phoneMap.has(clean)) {
        phoneMap.set(clean, { name: name || 'Respected Couple', phone: clean, payStatus });
      }
    }
  });

  const uniqueRecipients = Array.from(phoneMap.values());

  console.log(`\nCSV Total Rows     : ${rows.length}`);
  console.log(`Unique Recipients  : ${uniqueRecipients.length}`);
  console.log(`Invalid Phone Nos  : ${invalidCount}`);

  // Check already sent from database
  let pendingRecipients = uniqueRecipients;
  if (db) {
    const existing = await db.collection('whatsapp_messages').find({
      idempotencyKey: { $regex: '^BROADCAST_13SEP_' },
      status: { $in: ['SENT', 'DELIVERED', 'READ'] }
    }).project({ recipientPhone: 1, idempotencyKey: 1 }).toArray();

    const alreadySentPhones = new Set(existing.map(e => e.recipientPhone.replace(/\D/g, '').slice(-10)));
    pendingRecipients = uniqueRecipients.filter(r => !alreadySentPhones.has(r.phone));
    console.log(`Already Sent in DB : ${alreadySentPhones.size}`);
    console.log(`Pending to Send    : ${pendingRecipients.length}`);
  }

  if (!isExecute) {
    console.log('\n================================================================');
    console.log('🟡 DRY RUN COMPLETE');
    console.log(`Recipients to receive: ${pendingRecipients.length}`);
    console.log(`Template: ${templateName}`);
    console.log('\nTo execute live dispatch, run:');
    console.log(`  node --env-file=backend/.env backend/scripts/broadcast_13sep_special.js --execute`);
    console.log('================================================================');
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    return;
  }

  // 4. Execute Live Dispatch
  console.log(`\n🚀 STARTING LIVE BROADCAST DISPATCH to ${pendingRecipients.length} recipients...`);
  const sendUrl = `https://graph.facebook.com/v26.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  let sent = 0;
  let failed = 0;
  const dispatchLogs = [];
  const bodyText = approvedTemplate?.components?.find(c => c.type === 'BODY')?.text || '';

  for (let i = 0; i < pendingRecipients.length; i++) {
    const rec = pendingRecipients[i];
    const fullPhone = `91${rec.phone}`;

    try {
      const res = await fetch(sendUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fullPhone,
          type: 'template',
          template: {
            name: templateName,
            language: {
              code: approvedTemplate?.language || 'gu'
            }
          }
        })
      });

      const data = await res.json();

      if (data.messages && data.messages[0]?.id) {
        sent++;
        const wamid = data.messages[0].id;
        dispatchLogs.push({ phone: rec.phone, name: rec.name, status: 'SENT', wamid });

        if (db) {
          await db.collection('whatsapp_messages').insertOne({
            messageId: wamid,
            providerMessageId: wamid,
            direction: 'OUTBOUND',
            recipientPhone: fullPhone,
            recipientMasked: `${rec.phone.slice(0, 2)}******${rec.phone.slice(-2)}`,
            content: bodyText,
            contentType: 'template',
            templateName,
            templateLanguage: approvedTemplate?.language || 'gu',
            templateCategory: approvedTemplate?.category || 'UTILITY',
            trigger: 'broadcast_13sep_advisory',
            providerMode: 'META',
            idempotencyKey: `BROADCAST_13SEP_${rec.phone}`,
            status: 'SENT',
            templateParameters: {
              customerName: rec.name || 'Respected Couple'
            },
            sentAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date()
          }).catch(() => {});
        }
      } else {
        failed++;
        console.warn(`[FAIL] ${rec.phone} (${rec.name}):`, data.error?.message || 'Error');
        dispatchLogs.push({ phone: rec.phone, name: rec.name, status: 'FAILED', error: data.error?.message });
      }
    } catch (e) {
      failed++;
      console.error(`[ERROR] ${rec.phone}:`, e.message);
      dispatchLogs.push({ phone: rec.phone, name: rec.name, status: 'ERROR', error: e.message });
    }

    if ((i + 1) % 25 === 0 || i === pendingRecipients.length - 1) {
      const pct = (((i + 1) / pendingRecipients.length) * 100).toFixed(1);
      const now = new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata' });
      console.log(`[${now} IST] Progress: [${i + 1}/${pendingRecipients.length}] (${pct}%) | Sent: ${sent} | Failed: ${failed}`);
    }

    await new Promise(r => setTimeout(r, 100));
  }

  // Write audit report
  const backupsDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });
  const reportPath = path.resolve(backupsDir, `broadcast_13sep_report_${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(reportPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    campaign: templateName,
    totalTargeted: pendingRecipients.length,
    sent,
    failed,
    logs: dispatchLogs
  }, null, 2));

  console.log('\n================================================================');
  console.log(`BROADCAST DISPATCH FINISHED`);
  console.log(`Total Sent Successfully: ${sent}`);
  console.log(`Total Failed           : ${failed}`);
  console.log(`Report Saved to        : ${reportPath}`);
  console.log('================================================================');

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  process.exit(0);
}

broadcast13SepSpecial().catch(console.error);
