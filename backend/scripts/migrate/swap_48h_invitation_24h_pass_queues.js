/**
 * PURPOSE:
 * Safely migrate queued lifecycle WhatsApp messages for active/upcoming events after
 * swapping the pre-event cadence:
 *   - 48h before event -> Personalized Invitation Card (Image Header, edkl_personal_invitation_24h_v2)
 *   - 24h before event -> Digital Pass Reminder (edkl_event_pass_reminder_24h_v1)
 *   - Post-event memories/feedback -> Next day 10:00 AM IST
 * And backfill missing invitation / reminder / post-event queue records for confirmed registrations.
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: program (`Event`), submission (`Registration`), whatsapp_messages (`WhatsappMessage`)
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run on test database (`backend/.env`).
 * - Execute test: node backend/scripts/migrate/swap_48h_invitation_24h_pass_queues.js --apply
 * - Inspect prod: node backend/scripts/migrate/swap_48h_invitation_24h_pass_queues.js --prod
 * - Execute prod: node backend/scripts/migrate/swap_48h_invitation_24h_pass_queues.js --apply --allow-production
 *
 * ROLLBACK:
 * - Pre-mutation snapshot written to backend/scripts/migrate/backups/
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
const eventArg = process.argv.find((a) => a.startsWith('--event='));
const targetEventIdFilter = eventArg ? eventArg.split('=').slice(1).join('=').trim() : '';

if (isApply && isProdTarget && !isAllowProduction) {
  console.error('[ERROR] Production mutations require both --prod/--allow-production and --apply');
  process.exit(1);
}

const envFile = isProdTarget ? 'backend/.env.production' : 'backend/.env';
if (!fs.existsSync(envFile)) {
  console.error(`[ERROR] Env file not found: ${envFile}`);
  process.exit(1);
}

// Hydrate target env BEFORE importing config/env.js or backend services so R2/WhatsApp/DB bindings match target strictly
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
  const idx = trimmed.indexOf('=');
  const key = trimmed.substring(0, idx).trim();
  const val = trimmed.substring(idx + 1).trim().replace(/^["']|["']$/g, '');
  process.env[key] = val;
}
if (!isProdTarget && !process.env.APP_ENV) process.env.APP_ENV = 'development';

const mongoUri = (process.env.MONGO_URI || '').trim();
if (!mongoUri) {
  console.error(`[ERROR] MONGO_URI missing in ${envFile}`);
  process.exit(1);
}

const [{ Event }, { WhatsappMessage }, { communicationSchedulerService }, { parseDateToISO }] = await Promise.all([
  import('../../src/models/Event.js'),
  import('../../src/models/WhatsappMessage.js'),
  import('../../src/services/communicationScheduler.service.js'),
  import('../../src/utils/dateFormat.js')
]);

function maskUri(uri) {
  return String(uri || '').replace(/(mongodb(?:\+srv)?:\/\/[^:]+:)([^@]+)(@)/, '$1***$3');
}

async function run() {
  console.log(`[Mode] ${isApply ? 'APPLY' : 'DRY-RUN'} | Target: ${isProdTarget ? 'PRODUCTION' : 'TEST'} (${maskUri(mongoUri)})`);
  await mongoose.connect(mongoUri, { family: 4, serverSelectionTimeoutMS: 20000 });
  const dbName = mongoose.connection.db.databaseName;
  console.log(`[Connected] Database: ${dbName}`);

  if (isProdTarget && dbName.includes('test')) {
    throw new Error(`[SAFETY] Target flag is production, but connected DB looks like test (${dbName}). Aborting.`);
  }
  if (!isProdTarget && !dbName.includes('test')) {
    throw new Error(`[SAFETY] Target flag is test, but connected DB does not contain 'test' (${dbName}). Aborting.`);
  }

  const todayIso = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const rawEvents = await Event.find({
    status: { $nin: ['completed', 'archived', 'cancelled'] },
    ...(targetEventIdFilter ? { $or: [{ id: targetEventIdFilter }, { slug: targetEventIdFilter }] } : {})
  }).lean();

  const targetEvents = rawEvents.filter((ev) => {
    const iso = parseDateToISO(ev.date);
    return iso && iso !== 'TBD' && iso !== 'TBA' && iso >= todayIso;
  });

  console.log(`[Events] Found ${targetEvents.length} active upcoming event(s):`, targetEvents.map((e) => `${e.id} (${e.date})`));
  if (targetEvents.length === 0) {
    await mongoose.disconnect();
    return;
  }

  const snapshot = {
    createdAt: new Date().toISOString(),
    dbName,
    events: []
  };

  for (const event of targetEvents) {
    const schedules = communicationSchedulerService.calculateScheduleTimes(event);
    if (!schedules) continue;

    const eventKeys = [event.id, event.slug].filter(Boolean);
    const now = new Date();
    const { eventStartAt, invitation48hSendAt, passReminder24hSendAt, feedbackSendAt } = schedules;
    const remainingMins = (eventStartAt.getTime() - now.getTime()) / (60 * 1000);

    const queuedInv = await WhatsappMessage.find({
      eventId: { $in: eventKeys },
      messageType: 'invitation',
      status: 'QUEUED'
    }).select('_id inquiryId templateName trigger scheduledFor idempotencyKey').lean();

    const queuedRem = await WhatsappMessage.find({
      eventId: { $in: eventKeys },
      messageType: 'reminder',
      status: 'QUEUED'
    }).select('_id inquiryId templateName trigger scheduledFor idempotencyKey').lean();

    const queuedPost = await WhatsappMessage.find({
      eventId: { $in: eventKeys },
      messageType: { $in: ['post_event', 'feedback_request', 'gallery_ready'] },
      status: 'QUEUED'
    }).select('_id inquiryId templateName trigger scheduledFor idempotencyKey').lean();

    console.log(`\n--- Event: ${event.name} (${event.id} | ${event.date}) ---`);
    console.log('Target schedules (UTC / IST):', {
      invitation48hSendAt: invitation48hSendAt.toISOString(),
      passReminder24hSendAt: passReminder24hSendAt.toISOString(),
      feedbackSendAt: feedbackSendAt.toISOString()
    });
    console.log('Current QUEUED counts:', {
      invitations: queuedInv.length,
      passReminders: queuedRem.length,
      postEvent: queuedPost.length
    });
    console.log('Sample queued invitation:', queuedInv[0] || null);
    console.log('Sample queued reminder:', queuedRem[0] || null);

    snapshot.events.push({
      eventId: event.id,
      queuedInv,
      queuedRem,
      queuedPost
    });

    if (!isApply) continue;

    // 1. Move standard queued invitations to T-48h (or immediate +10m catchup if <48h but >=2h left)
    if (queuedInv.length > 0 && remainingMins >= 120) {
      const targetInvDate = invitation48hSendAt > now
        ? invitation48hSendAt
        : new Date(now.getTime() + (event.lateInvitationCooldownMinutes ?? 10) * 60 * 1000);
      const targetInvTrigger = invitation48hSendAt > now ? 'scheduled_48h_invitation' : 'invitation_48h_catchup';

      const invRes = await WhatsappMessage.updateMany(
        {
          eventId: { $in: eventKeys },
          messageType: 'invitation',
          status: 'QUEUED'
        },
        {
          $set: {
            scheduledFor: targetInvDate,
            trigger: targetInvTrigger,
            templateName: 'edkl_personal_invitation_24h_v2',
            templateLanguage: 'en_US'
          }
        }
      );
      console.log(`[Applied] Updated ${invRes.modifiedCount} queued invitation jobs -> ${targetInvTrigger} (${targetInvDate.toISOString()})`);
    }

    // 2. Move queued pass reminders to T-24h using new 24h template
    if (queuedRem.length > 0 && passReminder24hSendAt > now) {
      const remRes = await WhatsappMessage.updateMany(
        {
          eventId: { $in: eventKeys },
          messageType: 'reminder',
          status: 'QUEUED'
        },
        {
          $set: {
            scheduledFor: passReminder24hSendAt,
            trigger: 'scheduled_24h_pass_reminder',
            templateName: 'edkl_event_pass_reminder_24h_v1',
            templateLanguage: 'en_US'
          }
        }
      );
      console.log(`[Applied] Updated ${remRes.modifiedCount} queued pass reminders -> scheduled_24h_pass_reminder (${passReminder24hSendAt.toISOString()})`);
    }

    // 3. Shift queued post-event memories/feedback to 10:00 AM IST next day
    if (queuedPost.length > 0) {
      const postRes = await WhatsappMessage.updateMany(
        {
          eventId: { $in: eventKeys },
          messageType: { $in: ['post_event', 'feedback_request', 'gallery_ready'] },
          status: 'QUEUED'
        },
        {
          $set: {
            scheduledFor: feedbackSendAt
          }
        }
      );
      console.log(`[Applied] Updated ${postRes.modifiedCount} queued post-event jobs -> ${feedbackSendAt.toISOString()}`);
    }

    // 4. Reconcile & backfill any missing milestones (e.g. confirmed couples without queued invitations)
    const healRes = await communicationSchedulerService.reconcileEventLifecycleQueues(event.id);
    console.log('[Applied] Backfill reconcile result:', healRes);

    // 5. Post-migration verification counts
    const [afterInv, afterRem, afterPost] = await Promise.all([
      WhatsappMessage.countDocuments({ eventId: { $in: eventKeys }, messageType: 'invitation', status: 'QUEUED' }),
      WhatsappMessage.countDocuments({ eventId: { $in: eventKeys }, messageType: 'reminder', status: 'QUEUED' }),
      WhatsappMessage.countDocuments({ eventId: { $in: eventKeys }, messageType: 'post_event', status: 'QUEUED' })
    ]);
    console.log('[Verified] Post-migration QUEUED counts:', { afterInv, afterRem, afterPost });
  }

  if (isApply) {
    const backupDir = path.resolve('backend/scripts/migrate/backups');
    fs.mkdirSync(backupDir, { recursive: true });
    const backupPath = path.join(backupDir, `swap_48h_24h_${isProdTarget ? 'prod' : 'test'}_${Date.now()}.json`);
    fs.writeFileSync(backupPath, JSON.stringify(snapshot, null, 2));
    console.log(`\n[Backup] Saved pre-migration rollback snapshot -> ${backupPath}`);
  }

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[Migration Error]:', err);
  try {
    await mongoose.disconnect();
  } catch (_) {}
  process.exit(1);
});
