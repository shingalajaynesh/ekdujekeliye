import crypto from 'crypto';
import mongoose from 'mongoose';
import { env, normalizePhoneNumber, maskSecret } from '../config/env.js';
import { Registration, RegistrationSchema, hasOperationalWhatsappConsent } from '../models/Registration.js';
import { Event, EventSchema } from '../models/Event.js';
import { qrPassService } from '../modules/passes/qrPass.service.js';
import { WhatsappMessage, WHATSAPP_MESSAGE_STATUSES } from '../models/WhatsappMessage.js';
import { sendUtilityTemplate, maskPhoneNumber, getCachedMetaTemplateStatus } from '../integrations/whatsapp/whatsapp.service.js';
import { ensureFeedbackToken } from '../modules/feedback/feedback.controller.js';
import { invitationCardService } from './invitationCard.service.js';
import { TEMPLATE_REGISTRY } from '../integrations/whatsapp/templateRegistry.js';
import { formatToDDMMYYYY, parseDateToISO } from '../utils/dateFormat.js';
import { resolveModelsForEvent, getOct25Database } from '../db/megaEventDb.js';

let workerStartedAt = null;

export class CommunicationSchedulerService {
  /**
   * Parse event date and time string into timezone-aware IST Date
   */
  parseEventDateTime(dateStr, timeStr = '8:30 PM') {
    if (!dateStr || dateStr.toUpperCase() === 'TBD' || dateStr.toUpperCase() === 'TBA') {
      return null;
    }

    try {
      const isoDate = parseDateToISO(dateStr);
      if (!isoDate || isoDate === 'TBD' || isoDate === 'TBA') return null;

      let [year, month, day] = isoDate.split('-').map(Number);
      if (!year || !month || !day) return null;

      let hours = 20;
      let minutes = 30;

      if (timeStr) {
        const timeMatch = timeStr.match(/(\d+):(\d+)\s*(AM|PM)?/i);
        if (timeMatch) {
          let h = parseInt(timeMatch[1], 10);
          const m = parseInt(timeMatch[2], 10);
          const mer = (timeMatch[3] || '').toUpperCase();
          if (mer === 'PM' && h < 12) h += 12;
          if (mer === 'AM' && h === 12) h = 0;
          hours = h;
          minutes = m;
        }
      }

      // Construct ISO string with +05:30 offset
      const mm = String(month).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      const hh = String(hours).padStart(2, '0');
      const min = String(minutes).padStart(2, '0');
      const isoStr = `${year}-${mm}-${dd}T${hh}:${min}:00+05:30`;

      return new Date(isoStr);
    } catch (_) {
      return null;
    }
  }

  /**
   * Calculate lifecycle target schedule timestamps for an event
   */
  calculateScheduleTimes(eventOrDate, timeStr) {
    const date = (typeof eventOrDate === 'object' && eventOrDate !== null) ? eventOrDate.date : eventOrDate;
    const time = (typeof eventOrDate === 'object' && eventOrDate !== null) ? eventOrDate.time : (timeStr || '8:30 PM');
    const eventStartAt = this.parseEventDateTime(date, time);
    if (!eventStartAt) return null;

    // Default duration 3 hours (8:30 PM to 11:30 PM)
    const eventEndAt = new Date(eventStartAt.getTime() + 3 * 60 * 60 * 1000);

    return {
      eventStartAt,
      eventEndAt,
      invitation48hSendAt: new Date(eventStartAt.getTime() - 48 * 60 * 60 * 1000),
      passReminder24hSendAt: new Date(eventStartAt.getTime() - 24 * 60 * 60 * 1000),
      // Canonical aliases aligned to T-48h invitation & T-24h pass reminder
      invitationSendAt: new Date(eventStartAt.getTime() - 48 * 60 * 60 * 1000),
      reminderSendAt: new Date(eventStartAt.getTime() - 24 * 60 * 60 * 1000),
      // Post-Event combined memories & feedback: 1:00 AM IST on the day following the event (after the 8:30 PM show ends and offline gate scans sync)
      feedbackSendAt: (() => {
        const iso = parseDateToISO(date);
        if (iso && iso.includes('-')) {
          const parts = iso.split('-').map(Number);
          if (parts.length === 3) {
            const [year, month, day] = parts;
            return new Date(Date.UTC(year, month - 1, day + 1, 1, 0, 0) - (5.5 * 60 * 60 * 1000));
          }
        }
        return new Date(eventEndAt.getTime());
      })()
    };
  }

  /**
   * Schedule all future lifecycle communications for a confirmed registration
   */
  async scheduleRegistrationLifecycle(registrationOrParams, eventParam, options = {}) {
    let registration = registrationOrParams;
    let event = eventParam;
    let opts = options;

    if (registrationOrParams && registrationOrParams.registration) {
      registration = registrationOrParams.registration;
      event = registrationOrParams.event || eventParam;
      opts = { ...options, ...registrationOrParams };
    }

    if (!event && registration) {
      event = await Event.findOne({
        $or: [
          { id: registration.eventId || registration.programId },
          { slug: registration.eventId || registration.programId }
        ]
      });
    }

    if (!registration || !event) return { success: false, reason: 'MISSING_DATA' };

    // Strict exclusion of old legacy events (< 2026-09-07 or completed/archived)
    const isoEventDate = parseDateToISO(event.date);
    if (event.status === 'completed' || event.status === 'archived' || event.status === 'cancelled' || (isoEventDate && isoEventDate < '2026-09-07')) {
      return { success: false, reason: 'OLD_EVENT_EXCLUDED' };
    }

    // Strict exclusion of old legacy inquiry prefixes
    const inqPrefix = (registration.inquiryId || '').split('-')[0].toUpperCase();
    if (['CPL', 'EK05', 'IP', 'EK03', 'EK01', 'EK02', 'EK04'].includes(inqPrefix)) {
      return { success: false, reason: 'OLD_PREFIX_EXCLUDED' };
    }

    const schedules = this.calculateScheduleTimes(event);
    if (!schedules) {
      return { success: false, reason: 'EVENT_DATE_TBD' };
    }

    const { eventStartAt, invitation48hSendAt, passReminder24hSendAt } = schedules;
    const inquiryId = registration.inquiryId;
    const phone = registration.phoneNumber;
    const customerName = `${registration.husbandName || ''} & ${registration.wifeName || ''}`.trim() || 'Respected Couple';
    const eventName = event.name || '';
    const eventDate = formatToDDMMYYYY(event.date) || '';
    const eventTime = event.time || '8:30 PM';
    const venue = event.venue || '';
    const executionSource = opts.executionSource || 'NORMAL';

    const results = {};
    const now = opts.simulatedNow ? new Date(opts.simulatedNow) : new Date();

    // Purge any obsolete legacy text reminder previously queued for this registration
    await WhatsappMessage.deleteMany({
      inquiryId,
      trigger: 'scheduled_24h_reminder',
      templateName: 'edkl_event_reminder_v1',
      status: 'QUEUED'
    }).catch(() => {});

    // Cancel any pending payment reminders immediately upon confirmed registration
    await WhatsappMessage.updateMany(
      {
        $or: [
          ...(registration._id ? [{ registrationId: registration._id }] : []),
          ...(inquiryId ? [{ inquiryId }] : [])
        ],
        messageType: 'payment_pending',
        status: { $in: ['QUEUED', 'SENDING'] }
      },
      {
        $set: {
          status: 'CANCELLED',
          lastErrorMessage: 'Registration already paid. Payment reminder cancelled.',
          cancelledAt: new Date(),
          cancellationReason: 'REGISTRATION_CONFIRMED'
        }
      }
    ).catch(() => {});

    const remainingMs = eventStartAt.getTime() - now.getTime();
    const remainingMinutes = remainingMs / (60 * 1000);

    let skipped24hReminder = false;
    let isLateInvitationCatchUp = false;
    let skippedInvitationReason = null;

    // If event has already started, do not schedule any future milestone communications
    if (remainingMinutes <= 0) {
      return {
        success: true,
        schedules,
        skipped: true,
        reason: 'EVENT_STARTED',
        skipped24hReminder: true,
        skipped48hReminder: true,
        isLateInvitationCatchUp: false,
        skippedInvitationReason: 'EVENT_STARTED'
      };
    }

    // 1. Milestone: 48h Personalized Invitation with IMAGE Header (or Catch-Up up to T-2h)
    const isInvitationDisabled = event.personalizedInvitationEnabled === false;
    if (!isInvitationDisabled) {
      const invitationVersion = registration.invitationVersion || 1;
      const invIdempotencyKey = `INVITATION_48H:${event.id || event.slug}:${registration._id}:v${invitationVersion}`;

      // Check if registration already has an active invitation (including prior 24h key) to enforce max 1 logical invitation
      const existingActiveInv = await WhatsappMessage.findOne({
        inquiryId,
        messageType: 'invitation',
        status: { $in: ['QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ'] }
      }).select('_id status scheduledFor').lean();

      if (!existingActiveInv) {
        let scheduledFor = null;
        let trigger = 'scheduled_48h_invitation';

        if (invitation48hSendAt > now) {
          // Case A: Paid > 48h before event -> Scheduled for normal T-48h
          scheduledFor = invitation48hSendAt;
          trigger = 'scheduled_48h_invitation';
          isLateInvitationCatchUp = false;
        } else if (remainingMinutes >= 120) {
          // Case B: Paid between 2h and 48h before event -> Send as CATCH-UP after cooldown
          const cooldownMins = event.lateInvitationCooldownMinutes !== undefined ? event.lateInvitationCooldownMinutes : 10;
          scheduledFor = new Date(now.getTime() + cooldownMins * 60 * 1000);
          trigger = 'invitation_48h_catchup';
          isLateInvitationCatchUp = true;
          console.log(`[CommunicationScheduler] Scheduling 48h invitation catch-up for ${inquiryId} at ${scheduledFor.toISOString()}`);
        } else {
          // Case C: Paid < 2 hours before event -> Skip to avoid spamming customer
          skippedInvitationReason = 'TOO_CLOSE_TO_EVENT';
          console.log(`[CommunicationScheduler] Skipping personalized invitation for ${inquiryId}: TOO_CLOSE_TO_EVENT (${Math.round(remainingMinutes)}m remaining)`);
        }

        if (scheduledFor) {
          // Resolve rendered couple invitation card (skipped during bulk dashboard reconcile so worker renders non-blocking)
          let coupleCardUrl = registration.invitationCardUrl;
          if (!coupleCardUrl && !opts.deferCardRender) {
            try {
              const cardRes = await invitationCardService.ensureInvitationCardImage(registration, event);
              coupleCardUrl = cardRes?.cardUrl;
            } catch (err) {
              console.warn(`[CommunicationScheduler] Failed to render card image for ${inquiryId}:`, err.message);
            }
          }
          if (!coupleCardUrl) {
            coupleCardUrl = registration.couplePhoto || 'https://www.ekdujekeliye.in/sample_couple.png';
          }

          results.invitation = await WhatsappMessage.findOneAndUpdate(
            { idempotencyKey: invIdempotencyKey },
            {
              $setOnInsert: {
                messageId: `WA-SCH-${crypto.randomBytes(8).toString('hex')}`,
                eventId: event.id || event.slug,
                registrationId: registration._id,
                inquiryId,
                recipientPhone: normalizePhoneNumber(phone),
                recipientMasked: maskPhoneNumber(phone),
                templateName: 'edkl_personal_invitation_24h_v2',
                templateLanguage: 'en_US',
                templateCategory: 'UTILITY',
                messageType: 'invitation',
                trigger,
                executionSource,
                providerMode: env.WHATSAPP_MODE === 'test' ? 'MOCK' : 'META',
                idempotencyKey: invIdempotencyKey,
                status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
                scheduledFor,
                templateParameters: {
                  customerName,
                  eventName,
                  eventDate,
                  eventTime,
                  venue,
                  registrationId: inquiryId,
                  inquiryId,
                  headerImageUrl: coupleCardUrl,
                  imageUrl: coupleCardUrl,
                  invitationImageUrl: coupleCardUrl
                }
              }
            },
            { upsert: true, returnDocument: 'after' }
          );
        }
      }
    } else {
      skippedInvitationReason = 'DISABLED_FOR_EVENT';
      console.log(`[CommunicationScheduler] Skipping 48h invitation for ${inquiryId}: DISABLED_FOR_EVENT`);
    }

    // 2. Milestone: 24h Pass Reminder (Only if > 24h before event and enabled)
    if (event.passReminderEnabled !== false && passReminder24hSendAt > now) {
      let remIdempotencyKey = `REMINDER_24H:${event.id || event.slug}:${registration._id}`;
      const existingActiveRem = await WhatsappMessage.findOne({
        inquiryId,
        messageType: 'reminder',
        status: { $in: ['QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ'] }
      }).select('_id').lean();

      if (!existingActiveRem) {
        // Avoid collision with legacy 24h payment reminders that used REMINDER_24H: key
        const collidingPaymentRem = await WhatsappMessage.findOne({
          idempotencyKey: remIdempotencyKey,
          messageType: { $ne: 'reminder' }
        }).select('_id').lean();
        if (collidingPaymentRem) {
          remIdempotencyKey = `PASS_REMINDER_24H:${event.id || event.slug}:${registration._id}`;
        }

        results.passReminder = await WhatsappMessage.findOneAndUpdate(
          { idempotencyKey: remIdempotencyKey },
          {
            $setOnInsert: {
              messageId: `WA-SCH-${crypto.randomBytes(8).toString('hex')}`,
              eventId: event.id || event.slug,
              registrationId: registration._id,
              inquiryId,
              recipientPhone: normalizePhoneNumber(phone),
              recipientMasked: maskPhoneNumber(phone),
              templateName: 'edkl_event_pass_reminder_24h_v1',
              templateLanguage: 'en_US',
              templateCategory: 'UTILITY',
              messageType: 'reminder',
              trigger: 'scheduled_24h_pass_reminder',
              executionSource,
              providerMode: env.WHATSAPP_MODE === 'test' ? 'MOCK' : 'META',
              idempotencyKey: remIdempotencyKey,
              status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
              scheduledFor: passReminder24hSendAt,
              templateParameters: {
                customerName,
                eventName,
                eventDate,
                eventTime,
                venue,
                registrationId: inquiryId,
                inquiryId
              }
            }
          },
          { upsert: true, returnDocument: 'after' }
        );
      }
    } else {
      skipped24hReminder = true;
      console.log(`[CommunicationScheduler] 24h pass reminder skipped for ${inquiryId}: 24H_WINDOW_EXPIRED (remaining: ${Math.round(remainingMinutes)} mins)`);
    }

    // 3. Milestone: Post-Event Combined Memories + Feedback (edkl_post_event_memories_feedback_v1)
    const postEventSendAt = schedules.feedbackSendAt;
    const postEventIdempotencyKey = `POST_EVENT:${event.id || event.slug}:${registration._id}:v1`;

    const existingPostEvent = await WhatsappMessage.findOne({
      inquiryId,
      messageType: { $in: ['post_event', 'feedback_request'] },
      status: { $in: ['QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ'] }
    }).select('_id status scheduledFor').lean();

    if (!existingPostEvent) {
      const feedbackToken = registration.customerToken || registration.inquiryId;
      results.postEvent = await WhatsappMessage.findOneAndUpdate(
        { idempotencyKey: postEventIdempotencyKey },
        {
          $setOnInsert: {
            messageId: `WA-SCH-${crypto.randomBytes(8).toString('hex')}`,
            registrationId: registration._id,
            eventId: event.id || event.slug,
            inquiryId,
            recipientPhone: phone,
            recipientMasked: phone ? phone.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2') : '',
            messageType: 'post_event',
            templateName: 'edkl_post_event_memories_feedback_v1',
            templateLanguage: 'en_US',
            templateCategory: 'UTILITY',
            trigger: 'post_event_memories_feedback',
            status: 'QUEUED',
            scheduledFor: postEventSendAt,
            providerMode: 'META',
            executionSource,
            templateParameters: {
              customerName,
              eventName,
              registrationId: inquiryId,
              galleryToken: inquiryId,
              feedbackToken
            }
          }
        },
        { upsert: true, returnDocument: 'after' }
      );
    }

    return {
      success: true,
      schedules,
      results,
      skipped24hReminder,
      skipped48hReminder: skipped24hReminder,
      isLateInvitationCatchUp,
      skippedInvitationReason
    };
  }

  /**
   * Process all due scheduled communications with strict eligibility revalidation, concurrency locking, and batch limits
   */
  async processScheduledJobs(options = {}) {
    const isLocked = workerStartedAt && (Date.now() - workerStartedAt < 3 * 60 * 1000);
    if (isLocked && !options.ignoreLock && !options.forceRun) {
      console.warn('[CommunicationScheduler] Worker run skipped: Previous worker invocation is still active.');
      return { success: false, reason: 'CONCURRENCY_LOCK_ACTIVE' };
    }

    workerStartedAt = Date.now();
    try {
      // Determine canonical NOW timestamp (supports TEST simulated clock)
      let currentNow = new Date();
      if (options.simulatedNow) {
        if (env.APP_ENV !== 'production' && env.DATABASE_ENV === 'TEST') {
          currentNow = new Date(options.simulatedNow);
          console.log(`[CommunicationScheduler] Using TEST SIMULATED CLOCK: ${currentNow.toISOString()}`);
        } else {
          console.warn('[CommunicationScheduler] SIMULATED CLOCK IGNORED: Only allowed in non-production TEST database.');
        }
      }

      const batchLimit = options.batchSize || 100;

      // 1. Stale Lease Recovery: Reclaim jobs locked > 2 minutes ago or stuck with null lockedAt
      const staleThreshold = new Date(Date.now() - 2 * 60 * 1000);
      await WhatsappMessage.updateMany(
        {
          status: 'SENDING',
          $or: [
            { lockedAt: { $lte: staleThreshold } },
            { lockedAt: null },
            { lockedAt: { $exists: false } }
          ],
          attemptCount: { $lt: 5 }
        },
        {
          $set: { status: WHATSAPP_MESSAGE_STATUSES.QUEUED, lockedAt: null }
        }
      );

      // 1b. Stale Lease Timeout: Mark jobs locked > 2 minutes ago with attemptCount >= 5 as FAILED
      await WhatsappMessage.updateMany(
        {
          status: 'SENDING',
          $or: [
            { lockedAt: { $lte: staleThreshold } },
            { lockedAt: null },
            { lockedAt: { $exists: false } }
          ],
          attemptCount: { $gte: 5 }
        },
        {
          $set: {
            status: WHATSAPP_MESSAGE_STATUSES.FAILED,
            lockedAt: null,
            lastErrorMessage: 'Message delivery timed out after 5 attempts without confirmation.'
          }
        }
      );

      // 2. Fetch candidates for current window (due now, or null/missing scheduledFor; exclude standalone book order alerts)
      const candidateQuery = {
        status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
        trigger: { $not: /^book_order_/ },
        $or: [
          { scheduledFor: { $lte: currentNow } },
          { scheduledFor: null },
          { scheduledFor: { $exists: false } }
        ]
      };
      if (options.eventId && options.eventId !== 'all') {
        const { Event: TargetEvent, Registration: TargetReg } = resolveModelsForEvent(options.eventId);
        const eventDoc = await TargetEvent.findOne({
          $or: [
            { id: options.eventId },
            { slug: options.eventId },
            { date: options.eventId },
            ...(mongoose.isValidObjectId(options.eventId) ? [{ _id: options.eventId }] : [])
          ]
        }).lean();
        const eventIds = [options.eventId, eventDoc?.id, eventDoc?.slug, eventDoc?.date].filter(Boolean);

        const eventRegs = await TargetReg.find({
          $or: [
            { programId: { $in: eventIds } },
            ...(eventDoc?.date ? [{ programDate: eventDoc.date }] : [])
          ],
          isDeleted: { $ne: true }
        }).select('_id inquiryId').lean();

        const regIds = eventRegs.map(r => r.inquiryId).filter(Boolean);
        const regObjectIds = eventRegs.map(r => r._id).filter(Boolean);

        candidateQuery.$and = [
          {
            $or: [
              { eventId: { $in: eventIds } },
              ...(eventDoc?.date ? [{ eventDate: eventDoc.date }] : []),
              ...(regIds.length > 0 ? [{ inquiryId: { $in: regIds } }] : []),
              ...(regObjectIds.length > 0 ? [{ registrationId: { $in: regObjectIds } }] : [])
            ]
          }
        ];
      }

      const candidateJobs = await WhatsappMessage.find(candidateQuery)
        .sort({ scheduledFor: 1 })
        .limit(batchLimit);

      const summary = {
        totalDue: candidateJobs.length,
        processed: 0,
        sent: 0,
        blockedPendingTemplate: 0,
        skippedIneligible: 0,
        failed: 0
      };

      for (const candidate of candidateJobs) {
        // Atomic Lease Claim: Ensures only one worker process handles this message
        const job = await WhatsappMessage.findOneAndUpdate(
          {
            _id: candidate._id,
            status: WHATSAPP_MESSAGE_STATUSES.QUEUED
          },
          {
            $set: {
              status: 'SENDING',
              lockedAt: new Date()
            }
          },
          { returnDocument: 'after' }
        );

        if (!job) {
          // Claimed by another concurrent process
          continue;
        }

        summary.processed++;
        // Isolate legacy unmodified fields (e.g. historical executionSource values) when transitioning job status
        const persistJob = () => job.save({ validateModifiedOnly: true });
        try {

        const regTargetId = candidate.registrationId || job.registrationId;
        const targetInquiryId = candidate.inquiryId || job.inquiryId;

        let registration = null;
        const regFilter = {
          $or: [
            ...(regTargetId ? [{ _id: regTargetId }] : []),
            ...(targetInquiryId ? [{ inquiryId: targetInquiryId }] : [])
          ]
        };

        // 1. Resolve via event resolver
        try {
          const { Registration: TargetReg } = resolveModelsForEvent(job.eventId || targetInquiryId);
          registration = await TargetReg.findOne(regFilter);
        } catch (_) {}

        // 2. Direct lookup in dedicated October 25 database (both explicit production and test fallbacks)
        if (!registration) {
          try {
            const octProd = mongoose.connection.useDb('ekdujekeliye_oct25', { useCache: true });
            const OctProdModel = octProd.models.Submission || octProd.model('Submission', RegistrationSchema);
            registration = await OctProdModel.findOne(regFilter);
          } catch (_) {}
        }

        if (!registration) {
          try {
            registration = await getOct25Database('ekdujekeliye_oct25').Registration.findOne(regFilter);
          } catch (_) {}
        }

        if (!registration) {
          try {
            registration = await getOct25Database().Registration.findOne(regFilter);
          } catch (_) {}
        }

        // 3. Fallback to primary database Registration model
        if (!registration) {
          try {
            registration = await Registration.findOne(regFilter);
          } catch (_) {}
        }

        if (!registration || registration.isDeleted) {
          if (registration && registration.isDeleted) {
            job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
            job.lockedAt = null;
            job.lastErrorMessage = 'Registration record was deleted.';
            await persistJob();
            summary.skippedIneligible++;
            continue;
          }

          // If record is not found, retry up to maxAttempts before cancelling permanently
          job.attemptCount = (job.attemptCount || 0) + 1;
          if (job.attemptCount >= (job.maxAttempts || 3)) {
            job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
            job.lockedAt = null;
            job.lastErrorMessage = 'Registration record deleted or missing.';
            await persistJob();
            summary.skippedIneligible++;
          } else {
            job.status = WHATSAPP_MESSAGE_STATUSES.QUEUED;
            job.lockedAt = null;
            job.lastErrorMessage = `Registration record not found (attempt ${job.attemptCount}/${job.maxAttempts || 3}), retrying...`;
            await persistJob();
          }
          continue;
        }

        // Revalidate: operational WhatsApp consent
        if (!hasOperationalWhatsappConsent(registration)) {
          job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
          job.lockedAt = null;
          job.lastErrorMessage = 'Recipient opted out of WhatsApp messages.';
          await persistJob();
          summary.skippedIneligible++;
          continue;
        }

        // Revalidate: Event status
        let event = null;
        const eventFilter = {
          $or: [
            ...(job.eventId ? [{ id: job.eventId }, { slug: job.eventId }] : []),
            ...(registration?.programId ? [{ id: registration.programId }, { slug: registration.programId }] : [])
          ]
        };

        try {
          const { Event: TargetEvent } = resolveModelsForEvent(job.eventId || registration.programId);
          event = await TargetEvent.findOne(eventFilter);
        } catch (_) {}

        if (!event) {
          try {
            event = await getOct25Database().Event.findOne(eventFilter);
          } catch (_) {}
        }

        if (!event) {
          try {
            event = await Event.findOne(eventFilter);
          } catch (_) {}
        }

        const isoEventDate = parseDateToISO(event?.date);
        if (!event || event.status === 'archived' || event.status === 'cancelled' || event.status === 'completed' || (isoEventDate && isoEventDate < '2026-09-07')) {
          job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
          job.lockedAt = null;
          job.lastErrorMessage = `Event ${job.eventId} is inactive, past, or cancelled.`;
          await persistJob();
          summary.skippedIneligible++;
          continue;
        }

        // Revalidate: Legacy inquiry prefix exclusion
        const inqPrefix = (job.inquiryId || '').split('-')[0].toUpperCase();
        if (['CPL', 'EK05', 'IP', 'EK03', 'EK01', 'EK02', 'EK04'].includes(inqPrefix)) {
          job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
          job.lockedAt = null;
          job.lastErrorMessage = `Legacy inquiry prefix ${inqPrefix} excluded from automation.`;
          await persistJob();
          summary.skippedIneligible++;
          continue;
        }

        // Revalidate: Event Start Cutoff (Do not dispatch reminders, invitations, or payment pending after start)
        const eventStartAt = this.parseEventDateTime(event.date, event.time || '8:30 PM');

        if (eventStartAt && currentNow >= eventStartAt) {
          if (job.messageType === 'payment_pending' || job.messageType === 'reminder' || job.messageType === 'invitation') {
            job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
            job.lockedAt = null;
            job.lastErrorMessage = 'EVENT_STARTED';
            await persistJob();
            summary.skippedIneligible++;
            continue;
          }
        }

        // Revalidate: Lead time remaining for invitation catch-up (< 2 hours remaining -> TOO_CLOSE_TO_EVENT)
        if (job.messageType === 'invitation' && eventStartAt) {
          const leadMins = (eventStartAt.getTime() - currentNow.getTime()) / (60 * 1000);
          if (leadMins < 120 && (job.trigger === 'invitation_48h_catchup' || job.trigger === 'invitation_24h_catchup')) {
            job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
            job.lockedAt = null;
            job.lastErrorMessage = 'TOO_CLOSE_TO_EVENT';
            await persistJob();
            summary.skippedIneligible++;
            continue;
          }
        }

        // Revalidate: Payment Pending messages
        if (job.messageType === 'payment_pending') {
          if (registration.status === 'rejected') {
            job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
            job.lockedAt = null;
            job.lastErrorMessage = 'Registration was rejected. Payment reminder cancelled.';
            await persistJob();
            summary.skippedIneligible++;
            continue;
          }
          const isPaid = registration.status === 'approved' || registration.payment?.status === 'captured';
          if (isPaid) {
            job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
            job.lockedAt = null;
            job.lastErrorMessage = 'Registration already paid. Payment reminder cancelled.';
            await persistJob();
            summary.skippedIneligible++;
            continue;
          }

          if (event.isPaymentEnabled === false || event.earlyRegistrationMode === true || event.communicationsEnabled === false) {
            job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
            job.lockedAt = null;
            job.lastErrorMessage = 'Event payment/communications are currently disabled.';
            await persistJob();
            summary.skippedIneligible++;
            continue;
          }
        } else {
          // Revalidate: Pass status for post-payment lifecycle communications
          const pass = await qrPassService.getPassByInquiryId(registration.inquiryId);
          if (!pass || pass.status !== 'ACTIVE') {
            job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
            job.lockedAt = null;
            job.lastErrorMessage = 'Digital Entry Pass is not ACTIVE.';
            await persistJob();
            summary.skippedIneligible++;
            continue;
          }
        }

        // Revalidate: Post-event memories & feedback message requires attendance === 'PRESENT'
        if (
          job.messageType === 'feedback_request' ||
          job.messageType === 'post_event' ||
          job.trigger === 'post_event_memories_feedback'
        ) {
          const isPresent =
            registration.attendance === 'PRESENT' ||
            registration.attendance === 'present' ||
            registration.attendance === true;
          if (!isPresent) {
            job.status = WHATSAPP_MESSAGE_STATUSES.CANCELLED;
            job.lockedAt = null;
            job.lastErrorMessage = `No-show attendee (attendance: ${registration.attendance || 'unmarked'}). Post-event memories cancelled.`;
            await persistJob();
            summary.skippedIneligible++;
            continue;
          }
        }

        // Re-verify couple photo for invitation dispatch
        let effectiveVariables = { ...job.templateParameters };
        if (job.messageType === 'invitation') {
          try {
            const cardRes = await invitationCardService.ensureInvitationCardImage(registration, event);
            const cardUrl = cardRes?.cardUrl || registration.invitationCardUrl || registration.couplePhoto || 'https://www.ekdujekeliye.in/sample_couple.png';
            effectiveVariables.headerImageUrl = cardUrl;
            effectiveVariables.imageUrl = cardUrl;
            effectiveVariables.invitationImageUrl = cardUrl;
          } catch (_) {
            const fallback = registration.invitationCardUrl || registration.couplePhoto || 'https://www.ekdujekeliye.in/sample_couple.png';
            effectiveVariables.headerImageUrl = fallback;
          }
        }

        // Check Meta Template approval status with graceful fallback
        let effectiveTemplate = job.templateName;
        const templateStatus = await getCachedMetaTemplateStatus(effectiveTemplate, job.templateLanguage || 'en_US');

        if (templateStatus && templateStatus !== 'APPROVED') {
          const tplDef = TEMPLATE_REGISTRY[effectiveTemplate];
          if (tplDef && tplDef.fallbackTemplateKey) {
            const fallbackStatus = await getCachedMetaTemplateStatus(tplDef.fallbackTemplateKey, job.templateLanguage || 'en_US');
            if (fallbackStatus === 'APPROVED' || !fallbackStatus) {
              console.log(`[CommunicationScheduler] '${effectiveTemplate}' status is ${templateStatus}. Using approved fallback '${tplDef.fallbackTemplateKey}'.`);
              effectiveTemplate = tplDef.fallbackTemplateKey;
            } else {
              job.status = WHATSAPP_MESSAGE_STATUSES.BLOCKED_TEMPLATE_PENDING;
              job.lockedAt = null;
              job.lastErrorMessage = `Meta template '${effectiveTemplate}' status is ${templateStatus}.`;
              await persistJob();
              summary.blockedPendingTemplate++;
              continue;
            }
          } else {
            job.status = WHATSAPP_MESSAGE_STATUSES.BLOCKED_TEMPLATE_PENDING;
            job.lockedAt = null;
            job.lastErrorMessage = `Meta template '${effectiveTemplate}' status is ${templateStatus}.`;
            await persistJob();
            summary.blockedPendingTemplate++;
            continue;
          }
        }

        // Dispatch message
        const sendResult = await sendUtilityTemplate({
          recipientPhone: job.recipientPhone,
          templateKey: effectiveTemplate,
          languageCode: job.templateLanguage || 'en_US',
          variables: effectiveVariables,
          idempotencyKey: job.idempotencyKey,
          registrationId: registration._id,
          eventId: job.eventId,
          inquiryId: registration.inquiryId,
          trigger: job.trigger,
          executionSource: job.executionSource || 'NORMAL',
          providerMode: job.providerMode || 'META'
        });

        if (sendResult.success) {
          summary.sent++;
          // sendUtilityTemplate already rewrote this ledger record and webhooks may have advanced it,
          // so the in-memory doc is stale: update atomically and never downgrade DELIVERED/READ.
          await WhatsappMessage.updateOne(
            {
              _id: job._id,
              status: { $in: [WHATSAPP_MESSAGE_STATUSES.QUEUED, 'SENDING', WHATSAPP_MESSAGE_STATUSES.FAILED] }
            },
            {
              $set: {
                status: WHATSAPP_MESSAGE_STATUSES.SENT,
                lockedAt: null,
                ...(sendResult.providerMessageId ? { providerMessageId: sendResult.providerMessageId } : {})
              }
            }
          );
        } else {
          summary.failed++;
          job.status = WHATSAPP_MESSAGE_STATUSES.FAILED;
          job.lastErrorMessage = sendResult.error || sendResult.message || 'Dispatch failed';
          job.lastErrorCode = sendResult.code || sendResult.status;
          job.providerErrorCode = sendResult.code || sendResult.status;
          job.providerErrorMessage = sendResult.message || sendResult.error;
          job.lockedAt = null;
          await persistJob();
        }

        // Throttle 300ms between messages to respect Meta Cloud API rate limits without stalling 60s ticks
        if (sendResult && (sendResult.code === '131048' || sendResult.code === '131056' || (sendResult.error && sendResult.error.includes('Spam')))) {
          console.warn('[CommunicationScheduler] Spam rate limit detected from Meta. Pausing scheduled processing to protect phone rating.');
          break;
        }
        await new Promise(r => setTimeout(r, 300));
        } catch (jobErr) {
          summary.failed++;
          await WhatsappMessage.updateOne(
            // Never mark a message FAILED after Meta accepted it (SENT/DELIVERED/READ)
            { _id: job._id, status: { $nin: ['SENT', 'DELIVERED', 'READ'] } },
            {
              $set: {
                status: WHATSAPP_MESSAGE_STATUSES.FAILED,
                lockedAt: null,
                lastErrorMessage: jobErr.message || 'Worker job processing error'
              }
            }
          ).catch(() => {});
        }
    }

    return summary;
  } finally {
    workerStartedAt = null;
  }
  }

  /**
   * Recalculate schedules when an event date, time, or venue changes
   */
  async handleEventDetailsUpdated(event, options = {}) {
    if (!event) return { success: false };

    const schedules = this.calculateScheduleTimes(event);
    if (!schedules) return { success: false, reason: 'EVENT_DATE_TBD' };

    const { invitationSendAt, reminderSendAt, feedbackSendAt } = schedules;

    // Update pending unsent scheduled jobs
    await WhatsappMessage.updateMany(
      {
        eventId: event.id || event.slug,
        messageType: 'invitation',
        status: WHATSAPP_MESSAGE_STATUSES.QUEUED
      },
      {
        $set: {
          scheduledFor: invitationSendAt,
          'templateParameters.eventDate': event.date,
          'templateParameters.eventTime': event.time,
          'templateParameters.venue': event.venue
        }
      }
    );

    await WhatsappMessage.updateMany(
      {
        eventId: event.id || event.slug,
        messageType: 'reminder',
        status: WHATSAPP_MESSAGE_STATUSES.QUEUED
      },
      {
        $set: {
          scheduledFor: reminderSendAt,
          'templateParameters.eventName': event.name,
          'templateParameters.eventDate': event.date,
          'templateParameters.eventTime': event.time,
          'templateParameters.venue': event.venue
        }
      }
    );

    await WhatsappMessage.updateMany(
      {
        eventId: event.id || event.slug,
        messageType: { $in: ['post_event', 'feedback_request'] },
        status: WHATSAPP_MESSAGE_STATUSES.QUEUED
      },
      {
        $set: {
          scheduledFor: feedbackSendAt,
          'templateParameters.eventName': event.name
        }
      }
    );

    // Invalidate invitation hashes to trigger automatic card regeneration
    const registrations = await Registration.find({ programId: event.id || event.slug });
    for (const reg of registrations) {
      await invitationCardService.invalidateInvitationIfNeeded(reg.inquiryId, event);
    }

    return { success: true, schedules };
  }

  /**
   * Handle event cancellation: cancels pending jobs and optionally queues cancellation messages
   */
  async handleEventCancelled(event, options = {}) {
    if (!event) return { success: false };

    // 1. Cancel all queued pending lifecycle communications
    const cancelResult = await WhatsappMessage.updateMany(
      {
        eventId: event.id || event.slug,
        status: WHATSAPP_MESSAGE_STATUSES.QUEUED
      },
      {
        $set: {
          status: WHATSAPP_MESSAGE_STATUSES.CANCELLED,
          lastErrorMessage: 'Event was cancelled by authorized administrator.'
        }
      }
    );

    // 2. If notifyAttendees requested, queue edkl_event_cancelled_v1
    if (options.notifyAttendees) {
      const registrations = await Registration.find({
        programId: event.id || event.slug,
        status: 'approved',
        isDeleted: false
      });

      for (const reg of registrations) {
        if (!hasOperationalWhatsappConsent(reg)) continue;

        const customerName = `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || 'Guest';
        await sendUtilityTemplate({
          recipientPhone: reg.phoneNumber,
          templateKey: 'edkl_event_cancelled_v1',
          languageCode: 'en_US',
          variables: {
            customerName,
            eventName: event.name || 'Ek Duje Ke Liye Seminar',
            registrationId: reg.inquiryId,
            eventDate: formatToDDMMYYYY(event.date) || ''
          },
          idempotencyKey: `EVENT_CANCELLED:${event.id || event.slug}:${reg._id}`,
          registrationId: reg._id,
          eventId: event.id || event.slug,
          inquiryId: reg.inquiryId,
          trigger: 'event_cancelled'
        });
      }
    }

    return { success: true, cancelledPendingJobs: cancelResult.modifiedCount };
  }

  /**
   * Automatically reconcile and self-heal lifecycle queues for an active event:
   * 1. Finds all confirmed/approved registrations for the event.
   * 2. Checks if 48h pass reminder, 24h invitation, and post-event feedback are queued or sent.
   * 3. Automatically schedules any missing milestone messages.
   * 4. Cleans up any orphaned queued messages (where registration was moved to another event or deleted).
   */
  async reconcileEventLifecycleQueues(eventId) {
    if (!eventId || eventId === 'all') return { success: false, reason: 'INVALID_EVENT' };

    try {
      const { Event: TargetEvent, Registration: TargetReg } = resolveModelsForEvent(eventId);
      const event = await TargetEvent.findOne({
        $or: [{ id: eventId }, { slug: eventId }, { date: eventId }]
      }).lean();

      const isoEventDate = parseDateToISO(event?.date);
      if (!event || event.status === 'archived' || event.status === 'cancelled' || event.status === 'completed' || (isoEventDate && isoEventDate < '2026-09-07')) {
        return { success: false, reason: 'INACTIVE_EVENT' };
      }

      const matchedIds = [event.id, event.slug, eventId].filter(Boolean);
      const confirmedRegs = await TargetReg.find({
        $or: [
          { programId: { $in: matchedIds } },
          ...(event.date ? [{ programDate: event.date }] : [])
        ],
        status: 'approved',
        isDeleted: { $ne: true }
      }).lean();

      if (!confirmedRegs.length) return { success: true, healedCount: 0 };

      const confirmedInquiryIds = new Set(confirmedRegs.map(r => r.inquiryId));

      // Orphan cleanup: Cancel queued messages under this event whose registrations are no longer approved in this event (strictly preserve pending payment reminders!)
      await WhatsappMessage.updateMany(
        {
          eventId: { $in: matchedIds },
          status: WHATSAPP_MESSAGE_STATUSES.QUEUED,
          messageType: { $ne: 'payment_pending' },
          inquiryId: { $nin: Array.from(confirmedInquiryIds) }
        },
        {
          $set: {
            status: WHATSAPP_MESSAGE_STATUSES.CANCELLED,
            lastErrorMessage: 'Registration transferred or no longer approved for this event.'
          }
        }
      );

      // Check each confirmed registration has active milestones
      let healedCount = 0;
      for (const reg of confirmedRegs) {
        if (!hasOperationalWhatsappConsent(reg)) continue;

        const activeMsgs = await WhatsappMessage.find({
          inquiryId: reg.inquiryId,
          status: { $in: ['QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ'] }
        }).select('trigger messageType').lean();

        const hasInv = activeMsgs.some(m =>
          m.trigger === 'scheduled_48h_invitation' ||
          m.trigger === 'invitation_48h_catchup' ||
          m.trigger === 'scheduled_24h_invitation' ||
          m.trigger === 'invitation_24h_catchup' ||
          m.trigger === 'vip_invitation_pass' ||
          m.messageType === 'invitation'
        );
        const hasRem = activeMsgs.some(m =>
          m.trigger === 'scheduled_24h_pass_reminder' ||
          m.trigger === 'scheduled_48h_pass_reminder' ||
          m.messageType === 'reminder'
        );
        const hasPost = activeMsgs.some(m => m.trigger === 'post_event_memories_feedback' || m.messageType === 'post_event');

        if (!hasInv || !hasRem || !hasPost) {
          await this.scheduleRegistrationLifecycle(reg, event, { deferCardRender: true });
          healedCount++;
        }
      }

      return { success: true, healedCount, totalConfirmed: confirmedRegs.length };
    } catch (err) {
      console.warn(`[CommunicationScheduler] Reconcile error for ${eventId}:`, err.message);
      return { success: false, error: err.message };
    }
  }
}

export const communicationSchedulerService = new CommunicationSchedulerService();
