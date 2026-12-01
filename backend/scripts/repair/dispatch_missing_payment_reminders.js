/**
 * PURPOSE:
 * Safely queue, dispatch, and reconcile missing WhatsApp payment pending reminders
 * (and collided 24h QR pass reminders) for explicitly specified event IDs.
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: program (`Event`), submission (`Registration`), whatsapp_messages (`WhatsappMessage`)
 * - Meta WhatsApp Cloud API (only when `--apply` is passed and `WHATSAPP_SEND_ENABLED=true`)
 *
 * SAFETY & GUARDS:
 * - Defaults to DRY-RUN on test database (`backend/.env`).
 * - Requires `--event-ids=<id1,id2>` (refuses broad/empty execution).
 * - Inspect production (dry-run): node backend/scripts/repair/dispatch_missing_payment_reminders.js --prod --event-ids=<id1,id2>
 * - Execute production:           node backend/scripts/repair/dispatch_missing_payment_reminders.js --apply --allow-production --event-ids=<id1,id2>
 *
 * ROLLBACK:
 * - Newly queued/dispatched messages carry deterministic idempotency keys (`REMINDER_10M:*`,
 *   `PAYMENT_REMINDER_24H:*`, `PASS_REMINDER_24H:*`). Any queued (unsent) records can be cancelled
 *   by querying those keys or `createdAt >= runStartedAt`.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (_) {}

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const isApply = process.argv.includes('--apply');
const isAllowProduction = process.argv.includes('--allow-production');
const isProdTarget = process.argv.includes('--prod') || isAllowProduction;
const eventIdsArg = process.argv.find((a) => a.startsWith('--event-ids='));
const targetEventIds = eventIdsArg
  ? eventIdsArg.split('=').slice(1).join('=').split(',').map((s) => s.trim()).filter(Boolean)
  : [];

if (targetEventIds.length === 0) {
  console.error('[ERROR] Missing required --event-ids=<id1,id2> argument. Refusing broad execution.');
  process.exit(1);
}

if (isApply && isProdTarget && !isAllowProduction) {
  console.error('[ERROR] Production mutations require both --apply and --allow-production.');
  process.exit(1);
}

// Load target env file BEFORE importing config/env.js so startup fail-closed guards enforce consistency
const envFile = isProdTarget
  ? (fs.existsSync('backend/.env.production') ? 'backend/.env.production' : '.env.production')
  : (fs.existsSync('backend/.env') ? 'backend/.env' : '.env');

if (!fs.existsSync(envFile)) {
  console.error(`[ERROR] Environment file not found: ${envFile}`);
  process.exit(1);
}

for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
  const idx = trimmed.indexOf('=');
  const key = trimmed.slice(0, idx).trim();
  const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
  process.env[key] = val;
}

const { env } = await import('../../src/config/env.js');
const { Event } = await import('../../src/models/Event.js');
const { Registration } = await import('../../src/models/Registration.js');
const { WhatsappMessage } = await import('../../src/models/WhatsappMessage.js');
const { runPaymentReminders } = await import('../../src/jobs/paymentReminders.job.js');
const { communicationSchedulerService } = await import('../../src/services/communicationScheduler.service.js');

function maskUri(uri) {
  return String(uri || '').replace(/(mongodb(?:\+srv)?:\/\/[^:]+:)([^@]+)(@)/, '$1***$3');
}

async function inspectEventState(eventIds) {
  const now = Date.now();
  const tenMinAgo = new Date(now - 10 * 60 * 1000);
  const report = [];

  for (const eventId of eventIds) {
    const ev = await Event.findOne({ $or: [{ id: eventId }, { slug: eventId }] }).lean();
    if (!ev) {
      report.push({ eventId, found: false });
      continue;
    }

    const keys = [ev.id, ev.slug, ev.date].filter(Boolean);
    const pendingRegs = await Registration.find({
      $or: [{ programId: { $in: keys } }, { programDate: ev.date }],
      status: { $in: ['pending', 'inquiry'] },
      'payment.status': { $ne: 'captured' },
      isVip: { $ne: true },
      isDeleted: { $ne: true }
    })
      .sort({ createdAt: 1 })
      .select('_id inquiryId createdAt whatsappOptIn whatsappOptOutAt')
      .lean();

    const regIds = pendingRegs.map((r) => r._id);
    const msgs = await WhatsappMessage.find({
      registrationId: { $in: regIds },
      messageType: 'payment_pending'
    })
      .select('registrationId trigger status')
      .lean();

    const msgMap = new Map();
    for (const m of msgs) {
      const k = String(m.registrationId);
      if (!msgMap.has(k)) msgMap.set(k, []);
      msgMap.get(k).push(m);
    }

    const missingReminderInquiries = [];
    for (const r of pendingRegs) {
      if (r.whatsappOptIn === false || r.whatsappOptOutAt) continue;
      if (new Date(r.createdAt) > tenMinAgo) continue;
      const rms = msgMap.get(String(r._id)) || [];
      if (rms.length === 0) {
        missingReminderInquiries.push(r.inquiryId);
      }
    }

    const msgCounts = await WhatsappMessage.aggregate([
      { $match: { $or: [{ eventId: { $in: keys } }, { eventDate: ev.date }], messageType: 'payment_pending' } },
      { $group: { _id: { trigger: '$trigger', status: '$status' }, count: { $sum: 1 } } }
    ]);

    report.push({
      eventId: ev.id,
      found: true,
      date: ev.date,
      totalPending: pendingRegs.length,
      missingZeroRemindersCount: missingReminderInquiries.length,
      sampleMissing: missingReminderInquiries.slice(0, 5),
      msgCounts
    });
  }
  return report;
}

async function run() {
  console.log('================================================================');
  console.log(`Mode: ${isApply ? 'LIVE APPLY' : 'DRY-RUN'} | Env: ${env.APP_ENV} | DB: ${env.DATABASE_NAME}`);
  console.log(`WhatsApp Mode: ${env.WHATSAPP_MODE} | Send Enabled: ${env.WHATSAPP_SEND_ENABLED}`);
  console.log(`Target URI: ${maskUri(env.MONGO_URI)}`);
  console.log(`Target Events: ${targetEventIds.join(', ')}`);
  console.log('================================================================');

  await mongoose.connect(env.MONGO_URI, { family: 4, serverSelectionTimeoutMS: 20000 });

  const beforeState = await inspectEventState(targetEventIds);
  console.log('\n[BEFORE STATE]', JSON.stringify(beforeState, null, 2));

  if (!isApply) {
    console.log('\n[DRY-RUN COMPLETE] No database or WhatsApp mutations were performed.');
    await mongoose.disconnect();
    return;
  }

  // Backup pre-mutation summary
  const backupDir = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `payment_reminders_repair_${env.DATABASE_NAME}_${stamp}.json`);
  fs.writeFileSync(backupPath, JSON.stringify({ targetEventIds, beforeState }, null, 2));
  console.log(`\n[Backup] Pre-mutation snapshot written to ${backupPath}`);

  // 1. Queue all missing eligible reminders across active events
  const reminderRun = await runPaymentReminders();
  console.log('\n[Step 1: runPaymentReminders]', reminderRun);

  // 2. Dispatch due messages strictly for the target events & heal any collided 24h Pass Reminders
  for (const eventId of targetEventIds) {
    const dispatchRes = await communicationSchedulerService.processScheduledJobs({
      eventId,
      batchSize: 200,
      forceRun: true
    });
    console.log(`\n[Step 2: processScheduledJobs(${eventId})]`, dispatchRes);

    const reconcileRes = await communicationSchedulerService.reconcileEventLifecycleQueues(eventId);
    console.log(`[Step 3: reconcileEventLifecycleQueues(${eventId})]`, reconcileRes);
  }

  const afterState = await inspectEventState(targetEventIds);
  console.log('\n[AFTER STATE]', JSON.stringify(afterState, null, 2));

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[Fatal]', err);
  try {
    await mongoose.disconnect();
  } catch (_) {}
  process.exit(1);
});
