import crypto from 'crypto';
import { Registration, hasOperationalWhatsappConsent } from '../models/Registration.js';
import { Event } from '../models/Event.js';
import { WhatsappMessage, WHATSAPP_MESSAGE_STATUSES } from '../models/WhatsappMessage.js';
import { normalizePhoneNumber, env } from '../config/env.js';
import { maskPhoneNumber } from '../integrations/whatsapp/whatsapp.service.js';
import { logger } from '../utils/logger.js';
import { getOct25Database, resolveModelsForEvent, LEAD_INQUIRY_ID_REGEX } from '../db/megaEventDb.js';

import { communicationSchedulerService } from '../services/communicationScheduler.service.js';

export const runPaymentReminders = async () => {
  logger.info('[Payment Reminders Job] Scanning for pending unpaid registrations eligible for automated reminders...');
  const now = Date.now();
  const tenMinutesAgo = new Date(now - 10 * 60 * 1000);
  const twentyFourHoursAgo = new Date(now - 24 * 60 * 60 * 1000);

  // 1. Fetch active events where payment & communications are currently ENABLED
  // Strictly target 7 September, 11 September, 19 September Bhavnagar & upcoming active events (>= 2026-09-07)
  const primaryEvents = await Event.find({
    isPaymentEnabled: true,
    earlyRegistrationMode: { $ne: true },
    communicationsEnabled: { $ne: false },
    status: { $nin: ['archived', 'completed', 'cancelled', 'date_tba', 'registration_closed'] },
    date: { $gte: '2026-09-07', $nin: ['TBA', 'TBD', ''] }
  }).lean();

  let octEvents = [];
  try {
    const octDb = getOct25Database();
    octEvents = await octDb.Event.find({
      isPaymentEnabled: true,
      earlyRegistrationMode: { $ne: true },
      communicationsEnabled: { $ne: false },
      status: { $nin: ['archived', 'completed', 'cancelled', 'date_tba', 'registration_closed'] },
      date: { $gte: '2026-09-07', $nin: ['TBA', 'TBD', ''] }
    }).lean();
  } catch (err) {
    logger.warn(`[Payment Reminders Job] Mega event DB fetch notice: ${err.message}`);
  }

  // Deduplicate events by id
  const seenEventIds = new Set();
  const activeEvents = [];
  for (const e of [...primaryEvents, ...octEvents]) {
    if (e && e.id && !seenEventIds.has(e.id)) {
      seenEventIds.add(e.id);
      activeEvents.push(e);
    }
  }

  if (activeEvents.length === 0) {
    logger.info('[Payment Reminders Job] No upcoming events on/after 2026-09-07 currently have online payment & communications active. Reminders suppressed.');
    return { processedCount: 0, queuedReminders: 0 };
  }

  let totalProcessed = 0;
  let queuedCount = 0;

  for (const event of activeEvents) {
    const { Registration: EventReg } = resolveModelsForEvent(event);
    const eventKeys = [event.id, event.slug, event.date].filter(Boolean);

    // 2. Fetch all pending unpaid registrations created >= 10 minutes ago for this active event
    // Sort oldest-first with lean projection and bulk-load existing reminders to prevent .limit(150) starvation
    const pendingSubmissions = await EventReg.find({
      $or: [
        { programId: { $in: eventKeys } },
        ...(event.date ? [{ programDate: event.date }] : [])
      ],
      status: { $in: ['pending', 'inquiry'] },
      'payment.status': { $ne: 'captured' },
      isVip: { $ne: true },
      inquiryId: { $not: /IP-/i },
      createdAt: { $lte: tenMinutesAgo },
      isDeleted: { $ne: true }
    })
      .sort({ createdAt: 1 })
      .select('_id inquiryId husbandName wifeName phoneNumber programId payment createdAt status isVip whatsappOptIn whatsappOptOutAt')
      .lean();

    totalProcessed += pendingSubmissions.length;
    if (pendingSubmissions.length === 0) continue;

    // Bulk-load existing payment_pending messages for these registrations in one query (zero N+1)
    const pendingRegIds = pendingSubmissions.map((r) => r._id);
    const existingReminderMsgs = await WhatsappMessage.find({
      registrationId: { $in: pendingRegIds },
      messageType: 'payment_pending'
    })
      .select('_id registrationId messageId idempotencyKey trigger status createdAt sentAt lastErrorMessage')
      .lean();

    const reminderByKey = new Map();
    const remindersByRegId = new Map();
    for (const msg of existingReminderMsgs) {
      if (msg.idempotencyKey) reminderByKey.set(msg.idempotencyKey, msg);
      if (msg.registrationId) {
        const regKey = String(msg.registrationId);
        if (!remindersByRegId.has(regKey)) remindersByRegId.set(regKey, []);
        remindersByRegId.get(regKey).push(msg);
      }
    }

    for (const reg of pendingSubmissions) {
      if (!reg.phoneNumber || String(reg.phoneNumber).trim().length < 10) continue;

      // Step-1 leads (no category chosen yet) never receive automated payment reminders.
      if (LEAD_INQUIRY_ID_REGEX.test(reg.inquiryId || '')) continue;

      // Strict exclusion of old legacy event prefixes
      const inqPrefix = (reg.inquiryId || '').split('-')[0].toUpperCase();
      if (['CPL', 'EK05', 'IP', 'EK03', 'EK01', 'EK02', 'EK04'].includes(inqPrefix)) {
        continue;
      }

      // Revalidate operational WhatsApp consent
      if (!hasOperationalWhatsappConsent(reg)) {
        continue;
      }

      // Check Event Start Cutoff: Do not schedule reminders after event starts
      const eventStartAt = communicationSchedulerService.parseEventDateTime(event.date, event.time || '8:30 PM');
      if (eventStartAt && now >= eventStartAt.getTime()) {
        continue; // Event has already started or concluded
      }

      const customerName = `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || 'Valued Couple';
      const eventName = event.name || '';
      const eventDate = event.date || '';
      const eventTime = event.time || '8:30 PM';
      const venue = event.venue || '';
      const feeAmount = `₹${reg.payment?.amount || event.price || 1500}`;
      const inquiryId = reg.inquiryId;

      const paymentOpenedAt = event.paymentOpenedAt ? new Date(event.paymentOpenedAt).getTime() : 0;
      const regCreatedAt = new Date(reg.createdAt).getTime();
      const regReminders = remindersByRegId.get(String(reg._id)) || [];

      // Reminder #1: 10-Minute Reminder (For new registrations >= 10m old and event >= 2h away)
      const tenMinKey = `REMINDER_10M:${event.id}:${reg._id}`;
      const existing10m = reminderByKey.get(tenMinKey) || regReminders.find((m) => m.trigger === 'payment_reminder_10m') || null;

      // If existing10m was falsely cancelled due to cross-db lookup ('Registration record deleted or missing'), treat as re-eligible
      const wasFalselyCancelled = existing10m && existing10m.status === 'CANCELLED' && existing10m.lastErrorMessage === 'Registration record deleted or missing.';

      if ((!existing10m || wasFalselyCancelled) && (regCreatedAt >= paymentOpenedAt || !event.paymentOpenedAt)) {
        // Only send 10m reminder if event starts at least 2 hours in the future
        if (!eventStartAt || (eventStartAt.getTime() - now) >= 2 * 60 * 60 * 1000) {
          await WhatsappMessage.findOneAndUpdate(
            { idempotencyKey: tenMinKey },
            {
              $setOnInsert: {
                messageId: `WA-REM10-${crypto.randomBytes(8).toString('hex')}`
              },
              $set: {
                eventId: event.id,
                registrationId: reg._id,
                inquiryId,
                recipientPhone: normalizePhoneNumber(reg.phoneNumber),
                recipientMasked: maskPhoneNumber(reg.phoneNumber),
                templateName: 'edkl_polite_payment_pending_v1',
                templateLanguage: 'en_US',
                templateCategory: 'UTILITY',
                messageType: 'payment_pending',
                trigger: 'payment_reminder_10m',
                executionSource: 'NORMAL',
                providerMode: env.WHATSAPP_MODE === 'test' ? 'MOCK' : 'META',
                idempotencyKey: tenMinKey,
                status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
                scheduledFor: new Date(),
                lastErrorMessage: null,
                templateParameters: {
                  customerName,
                  eventName,
                  registrationId: inquiryId,
                  eventDate,
                  eventTime,
                  venue,
                  feeAmount,
                  inquiryId
                }
              }
            },
            { upsert: true }
          );
          queuedCount++;
          continue;
        }
      }

      // Reminder #2: 24-Hour Reminder (For unpaid registrations >= 24h old, strictly before event starts)
      if (new Date(reg.createdAt) <= twentyFourHoursAgo) {
        // Use PAYMENT_REMINDER_24H: so it never collides with paid 24h QR pass REMINDER_24H: key
        const twentyFourHourKey = `PAYMENT_REMINDER_24H:${event.id}:${reg._id}`;
        const legacyTwentyFourHourKey = `REMINDER_24H:${event.id}:${reg._id}`;
        const existing24h =
          reminderByKey.get(twentyFourHourKey) ||
          reminderByKey.get(legacyTwentyFourHourKey) ||
          regReminders.find((m) => m.trigger === 'payment_reminder_24h') ||
          null;

        // Enforce: If 10m reminder failed (e.g. phone not on WhatsApp) or was cancelled, do not send 24h reminder
        if (existing10m && (existing10m.status === 'FAILED' || (existing10m.status === 'CANCELLED' && existing10m.lastErrorMessage !== 'Registration record deleted or missing.'))) {
          // If a 24h reminder was already queued for this failed phone, cancel it
          if (existing24h && existing24h.status === WHATSAPP_MESSAGE_STATUSES.QUEUED) {
            await WhatsappMessage.updateOne(
              { _id: existing24h._id, status: WHATSAPP_MESSAGE_STATUSES.QUEUED },
              { $set: { status: WHATSAPP_MESSAGE_STATUSES.CANCELLED, lastErrorMessage: 'Cancelled because initial 10m reminder failed delivery.' } }
            );
          }
          continue;
        }

        // If existing24h was falsely cancelled due to cross-db lookup ('Registration record deleted or missing'), treat as re-eligible
        const was24hFalselyCancelled = existing24h && existing24h.status === 'CANCELLED' && existing24h.lastErrorMessage === 'Registration record deleted or missing.';

        if (!existing24h || was24hFalselyCancelled) {
          // Enforce maximum 2 reminders and ensure event has not passed
          if (!eventStartAt || now < eventStartAt.getTime()) {
            const firstReminderTime = existing10m?.sentAt
              ? new Date(existing10m.sentAt).getTime()
              : (existing10m?.createdAt ? new Date(existing10m.createdAt).getTime() : now);
            const scheduledTime = new Date(Math.max(now, firstReminderTime + 24 * 60 * 60 * 1000));
            const targetKey = was24hFalselyCancelled && existing24h?.idempotencyKey ? existing24h.idempotencyKey : twentyFourHourKey;

            await WhatsappMessage.findOneAndUpdate(
              { idempotencyKey: targetKey },
              {
                $setOnInsert: {
                  messageId: `WA-REM24-${crypto.randomBytes(8).toString('hex')}`
                },
                $set: {
                  eventId: event.id,
                  registrationId: reg._id,
                  inquiryId,
                  recipientPhone: normalizePhoneNumber(reg.phoneNumber),
                  recipientMasked: maskPhoneNumber(reg.phoneNumber),
                  templateName: 'edkl_polite_payment_pending_v1',
                  templateLanguage: 'en_US',
                  templateCategory: 'UTILITY',
                  messageType: 'payment_pending',
                  trigger: 'payment_reminder_24h',
                  executionSource: 'NORMAL',
                  providerMode: env.WHATSAPP_MODE === 'test' ? 'MOCK' : 'META',
                  idempotencyKey: targetKey,
                  status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
                  scheduledFor: scheduledTime,
                  lastErrorMessage: null,
                  attemptCount: 0,
                  lockedAt: null,
                  templateParameters: {
                    customerName,
                    eventName,
                    registrationId: inquiryId,
                    eventDate,
                    eventTime,
                    venue,
                    feeAmount,
                    inquiryId
                  }
                }
              },
              { upsert: true }
            );
            queuedCount++;
          }
        }
      }
    }
  }

  logger.info(`[Payment Reminders Job] Scanned ${totalProcessed} registrations across ${activeEvents.length} events. Queued ${queuedCount} new reminder messages.`);
  return {
    processedCount: totalProcessed,
    queuedReminders: queuedCount
  };
};
