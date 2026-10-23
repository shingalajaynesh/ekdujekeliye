/**
 * PURPOSE: 48-Hour Event Reminder Broadcast for Surat 25 October 2026 Mega Seminar
 * TEMPLATE: edkl_48h_pass_reminder_v3 (UTILITY, en_US, Image Header + Pass Link Button)
 * AUDIENCE: All approved registrations in ekdujekeliye_oct25 (~1,959 couples)
 * SAFETY: Defaults to preview/dry-run. Requires --execute to send live messages.
 * IDEMPOTENCY: Checkpoints saved to scripts/broadcast_state_48h_reminder.json + MongoDB WhatsappMessage idempotencyKey.
 */

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { getOct25Database } from '../src/db/megaEventDb.js';
import { dispatchTemplateMessage } from '../src/integrations/whatsapp/whatsapp.service.js';

const STATE_FILE = path.resolve('scripts/broadcast_state_48h_reminder.json');
const REPORT_FILE = path.resolve('backups/broadcast_48h_reminder_report.json');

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
    templateName: 'edkl_48h_pass_reminder_v3',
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

async function main() {
  const args = process.argv.slice(2);
  const isExecute = args.includes('--execute');
  let limitArg = 0;
  for (const arg of args) {
    if (arg.startsWith('--limit=')) {
      limitArg = parseInt(arg.split('=')[1], 10);
    }
  }

  console.log('====================================================');
  console.log('📢 EK DUJE KE LIYE — 48-HOUR REMINDER BROADCAST');
  console.log(`Template: edkl_48h_pass_reminder_v3 (Meta UTILITY APPROVED)`);
  console.log(`Mode    : ${isExecute ? '🚀 LIVE EXECUTION (Sending WhatsApp messages)' : '🔍 DRY RUN (Preview only)'}`);
  console.log(`Limit   : ${limitArg > 0 ? limitArg : 'ALL APPROVED COUPLES'}`);
  console.log('====================================================');

  await mongoose.connect(env.PROD_MONGO_URI);
  console.log(`Connected to MongoDB Production.`);

  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
  console.log(`Using database: ekdujekeliye_oct25`);

  // Query all approved active registrations
  const query = {
    status: 'approved',
    isDeleted: { $ne: true }
  };

  let registrations = await octDb.collection('submission').find(query).toArray();
  registrations.sort((a, b) => (a.inquiryId || '').localeCompare(b.inquiryId || ''));
  if (limitArg > 0) {
    registrations = registrations.slice(0, limitArg);
  }
  console.log(`Total target registrations found: ${registrations.length}`);

  const state = loadState();
  state.total = registrations.length;
  if (!state.startedAt && isExecute) {
    state.startedAt = new Date().toISOString();
  }

  if (!isExecute) {
    console.log('\n[PREVIEW - FIRST 5 RECIPIENTS]');
    registrations.slice(0, 5).forEach((r, idx) => {
      const coupleName = `${r.husbandName || ''} & ${r.wifeName || ''}`.trim() || 'Respected Couple';
      console.log(` ${idx + 1}. [${r.inquiryId}] ${coupleName} | Phone: +91 ${r.phoneNumber} | Gate: ${r.gate || 'Gate C / Gate D'} | Card: ${r.invitationCardUrl?.slice(0, 60)}...`);
    });

    console.log('\nTo execute live broadcast to all couples, run:');
    console.log('node scripts/broadcast_48h_pass_reminder.js --execute\n');
    await mongoose.disconnect();
    return;
  }

  let sentCount = Object.keys(state.sent).length;
  let failedCount = Object.keys(state.failed).length;
  let skippedCount = Object.keys(state.skipped).length;
  let processedThisRun = 0;
  const startTime = Date.now();

  console.log(`Starting broadcast dispatch (Rate: ~15-20 msgs/sec)...`);

  const BATCH_SIZE = 10;
  const BATCH_DELAY_MS = 500; // 10 msgs every 500ms = 20 msgs/second

  for (let i = 0; i < registrations.length; i += BATCH_SIZE) {
    const chunk = registrations.slice(i, i + BATCH_SIZE);

    await Promise.all(chunk.map(async (reg) => {
      const inqId = reg.inquiryId;

      // Skip already sent in state
      if (state.sent[inqId]) {
        return;
      }

      // Check opt-out
      if (reg.whatsappOptOutAt) {
        state.skipped[inqId] = { reason: 'OPTED_OUT', phone: reg.phoneNumber };
        skippedCount++;
        return;
      }

      const rawPhone = reg.phoneNumber || reg.husband?.phone || reg.wife?.phone;
      let cleanPhone = String(rawPhone || '').replace(/\D/g, '');
      if (cleanPhone.length > 10 && cleanPhone.startsWith('91')) {
        cleanPhone = cleanPhone.slice(2);
      }
      if (cleanPhone.length !== 10 || /^0{10}$/.test(cleanPhone) || /^1{10}$/.test(cleanPhone)) {
        state.skipped[inqId] = { reason: 'INVALID_PHONE', rawPhone };
        skippedCount++;
        return;
      }

      const fullPhone = `91${cleanPhone}`;
      const coupleName = `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || 'Respected Couple';
      const gateNo = reg.gate || 'Gate C / Gate D';

      let cardUrl = reg.invitationCardUrl;
      if (cardUrl && cardUrl.includes('media.ekdujekeliye.in')) {
        cardUrl = cardUrl.replace('https://media.ekdujekeliye.in', 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev');
      }
      if (!cardUrl) {
        cardUrl = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/prod/events/COUPLE-SEMINAR-25-OCTOBER-2026/registrations/EKDL-WH-0979/invitation/d07829c896259256e7941595a656aef2/invitation-v6.jpg';
      }

      const testParams = {
        customerName: coupleName,
        eventName: 'Ek Duje Ke Liye - World Record Couple Seminar',
        eventDate: '25-10-2026',
        eventTime: '1:30 PM',
        venue: 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat',
        gateNo: gateNo,
        registrationId: inqId,
        inquiryId: inqId,
        headerImageUrl: cardUrl
      };

      try {
        const result = await dispatchTemplateMessage({
          recipientPhone: fullPhone,
          templateKey: 'edkl_48h_pass_reminder_v3',
          templateLanguage: 'en_US',
          category: 'UTILITY',
          trigger: 'scheduled_48h_pass_reminder',
          executionSource: 'NORMAL',
          isBroadcast: true,
          providerMode: 'META',
          idempotencyKey: `48H_REMINDER_V3_${inqId}`,
          eventId: 'prog-25oct-mega-seminar-2026',
          inquiryId: inqId,
          registrationId: reg._id,
          variables: testParams
        });

        if (result.success) {
          state.sent[inqId] = {
            messageId: result.providerMessageId,
            phone: fullPhone,
            gate: gateNo,
            sentAt: new Date().toISOString()
          };
          sentCount++;

          // Tag the registration in DB
          await octDb.collection('submission').updateOne(
            { _id: reg._id },
            {
              $set: {
                whatsapp48hReminderSentAt: new Date(),
                whatsapp48hReminderMessageId: result.providerMessageId
              }
            }
          ).catch(() => {});
        } else {
          state.failed[inqId] = {
            error: result.error || 'DISPATCH_FAILED',
            details: result.details || result.message,
            phone: fullPhone,
            failedAt: new Date().toISOString()
          };
          failedCount++;
        }
      } catch (err) {
        state.failed[inqId] = {
          error: err.message,
          phone: fullPhone,
          failedAt: new Date().toISOString()
        };
        failedCount++;
      }

      processedThisRun++;
    }));

    // Save checkpoint after every batch
    saveState(state);

    const progress = (((i + chunk.length) / registrations.length) * 100).toFixed(1);
    const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(0);
    const currentRate = elapsedSec > 0 ? (processedThisRun / elapsedSec).toFixed(1) : 0;
    
    if ((i + chunk.length) % 100 < BATCH_SIZE || (i + chunk.length) >= registrations.length) {
      console.log(`[Progress ${i + chunk.length}/${registrations.length} (${progress}%)] Sent: ${sentCount} | Failed: ${failedCount} | Skipped: ${skippedCount} | Speed: ${currentRate} msg/s`);
    }

    await sleep(BATCH_DELAY_MS);
  }

  state.completedAt = new Date().toISOString();
  saveState(state);

  // Write backup audit report
  if (!fs.existsSync(path.dirname(REPORT_FILE))) {
    fs.mkdirSync(path.dirname(REPORT_FILE), { recursive: true });
  }
  fs.writeFileSync(REPORT_FILE, JSON.stringify(state, null, 2), 'utf8');

  console.log('\n\n====================================================');
  console.log('🎉 48-HOUR REMINDER BROADCAST COMPLETE');
  console.log(`Total Target: ${registrations.length}`);
  console.log(`Sent        : ${sentCount}`);
  console.log(`Failed      : ${failedCount}`);
  console.log(`Skipped     : ${skippedCount}`);
  console.log(`Time Taken  : ${((Date.now() - startTime) / 1000).toFixed(1)} seconds`);
  console.log(`Audit Report: ${REPORT_FILE}`);
  console.log('====================================================');

  await mongoose.disconnect();
  process.exit(0);
}

main().catch(err => {
  console.error('[Broadcast Error]:', err);
  process.exit(1);
});
