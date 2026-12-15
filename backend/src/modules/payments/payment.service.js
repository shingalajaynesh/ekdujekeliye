import mongoose from 'mongoose';
import { razorpayService, getRazorpayKeyId } from '../../integrations/razorpay/razorpay.service.js';
import { Registration } from '../../models/Registration.js';
import { TrackingLink } from '../../models/TrackingLink.js';
import { Event } from '../../models/Event.js';
import { Payment } from '../../models/Payment.js';
import { WebhookEvent } from '../../models/WebhookEvent.js';
import { WhatsappMessage } from '../../models/WhatsappMessage.js';
import { eventService } from '../events/event.service.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { sendUtilityTemplate } from '../../integrations/whatsapp/whatsapp.service.js';
import { communicationSchedulerService } from '../../services/communicationScheduler.service.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';
import { getOct25Database, resolveModelsForEvent, resolveEventInquiryPrefix } from '../../db/megaEventDb.js';
import { Pass } from '../../models/Pass.js';
import { BookOrder } from '../../models/BookOrder.js';
import { getNextSequence } from '../../models/Counter.js';
import { invalidateRegistrationMediaCache } from '../media/media.controller.js';
import { finalizeBookOrderWebhook } from '../book/bookPaymentReconcile.service.js';
import { TransactionReadinessPolicy } from '../../policies/transactionReadiness.policy.js';
import { resolveAuthoritativePrice } from '../../policies/capacity.policy.js';
import { assertAndClaimEventCapacity } from '../events/eventZone.helper.js';
import { hasLegacyTierNumber } from '../registrations/seatNumber.service.js';
import {
  validateUpgradeEligibility,
  getAvailableUpgradeOptions,
  resolveTierCode,
  extractTierCodeFromInquiryId
} from '../../policies/upgrade.policy.js';
import { env } from '../../config/env.js';

// A paid couple upgrading tier gets the target seat held while they pay; unpaid holds are released by the worker.
const UPGRADE_HOLD_MINUTES = 15;
const UPGRADE_HOLD_GRACE_MINUTES = 10;

export class PaymentService {
  /**
   * Alias for backward compatibility with controllers and tests
   */
  async createOrder(params) {
    return this.createCheckoutOrder(params);
  }

  /**
   * Create Razorpay Standard Checkout Order
   */
  async createCheckoutOrder({ inquiryId, customerToken, zoneId } = {}) {
    const cleanInquiryId = typeof inquiryId === 'string' ? inquiryId.trim() : '';
    const cleanCustomerToken = typeof customerToken === 'string' ? customerToken.trim() : '';
    const query = cleanInquiryId && cleanCustomerToken
      ? [{ $and: [{ inquiryId: cleanInquiryId }, { customerToken: cleanCustomerToken }] }]
      : [
          ...(cleanInquiryId ? [{ inquiryId: cleanInquiryId }] : []),
          ...(cleanCustomerToken ? [{ customerToken: cleanCustomerToken }] : [])
        ];

    if (query.length === 0) {
      throw new Error('Inquiry ID or Customer Token is required.');
    }

    const isOct25 = Boolean(
      cleanInquiryId.startsWith('OCT25') ||
      cleanInquiryId.startsWith('EDKL-25OCT') ||
      cleanInquiryId.includes('25OCT') ||
      cleanInquiryId.startsWith('EKDL-')
    );

    let submission = null;
    if (isOct25) {
      try {
        submission = await getOct25Database().Registration.findOne({ $or: query });
      } catch {
        submission = null;
      }
    }

    if (!submission) {
      submission = await Registration.findOne({ $or: query });
    }

    if (!submission && !isOct25) {
      try {
        submission = await getOct25Database().Registration.findOne({ $or: query });
      } catch {
        submission = null;
      }
    }

    if (!submission) {
      throw new Error('Registration record not found.');
    }

    if (submission.payment?.status === 'captured' || submission.status === 'approved') {
      return {
        alreadyPaid: true,
        inquiryId: submission.inquiryId,
        message: 'Registration is already paid and confirmed.'
      };
    }

    const isMegaEvent = isOct25 || submission.programId === 'prog-25oct-mega-seminar-2026' || (submission.programId && submission.programId.includes('25oct'));
    const { Event: TargetEventModel } = resolveModelsForEvent(isMegaEvent ? 'prog-25oct-mega-seminar-2026' : submission.programId);

    let event = await TargetEventModel.findOne({
      $or: [
        { id: submission.programId },
        { slug: submission.programId },
        { date: submission.programDate }
      ]
    }).lean();

    if (!event) {
      event = await Event.findOne({
        $or: [
          { id: submission.programId },
          { slug: submission.programId },
          { date: submission.programDate }
        ]
      }).lean() || await eventService.getEventBySlug(submission.programId);
    }

    if (!event) {
      throw new Error('Associated event not found for this registration.');
    }

    // Hydrate live confirmed zone seat counts so zone housefull checks are always authoritative
    event = await eventService.hydrateEventZones(event);

    // Fail-closed transactional readiness check
    TransactionReadinessPolicy.assertPaymentReady(event);

    // Resolve requested zone (either explicit zoneId override from payment page or existing submission.zoneId)
    let pendingZoneUpdate = null;
    let effectiveZoneId = submission.zoneId;
    if (zoneId && event.hasZones && Array.isArray(event.zones)) {
      const targetZone = event.zones.find(z => z.id === zoneId);
      if (!targetZone) {
        const err = new Error(`Zone "${zoneId}" does not exist for this event.`);
        err.status = 400;
        err.code = 'INVALID_ZONE';
        throw err;
      }
      pendingZoneUpdate = targetZone;
      effectiveZoneId = targetZone.id;
    }

    // Resolve authoritative price & check zone housefull status BEFORE mutating submission
    const { price: authoritativeAmount } = resolveAuthoritativePrice({
      event,
      zoneId: effectiveZoneId
    });

    let amountInr = authoritativeAmount;

    // Server-Authoritative Discount Check for Verified Tracking Campaigns & Promos
    if (submission.trackingLinkId || submission.trackingLinkCode) {
      try {
        const TrackModel = isOct25 ? (getOct25Database().TrackingLink || TrackingLink) : TrackingLink;
        const query = submission.trackingLinkId
          ? { _id: submission.trackingLinkId }
          : { code: submission.trackingLinkCode };
        const track = await TrackModel.findOne(query).lean() || await TrackingLink.findOne(query).lean();
        if (track && track.status === 'ACTIVE' && Number(track.targetPrice) > 0) {
          const allowedTiers = track.allowedTiers && track.allowedTiers.length > 0
            ? track.allowedTiers
            : [track.targetZoneId].filter(Boolean);
          // The link price belongs to its target tier. Another allowed tier pays its own tier price.
          if (track.targetZoneId === effectiveZoneId || (allowedTiers.length === 1 && allowedTiers[0] === effectiveZoneId)) {
            amountInr = Number(track.targetPrice);
          }
        }
      } catch (trackErr) {
        console.warn('[PaymentService] Error verifying tracking link discount:', trackErr.message);
      }
    } else if (submission.promoCode?.code && submission.payment?.amount && Number(submission.payment.amount) < authoritativeAmount) {
      amountInr = Number(submission.payment.amount);
    }

    // Guard: Temporary Early Registration Mode (Payment Disabled at Event Level)
    if (event.isPaymentEnabled === false || event.earlyRegistrationMode === true) {
      const err = new Error('PAYMENT_NOT_OPEN');
      err.status = 400;
      err.code = 'PAYMENT_NOT_OPEN';
      err.message = 'Online payment for this event is not open yet. Registration is recorded, and you will receive a payment link on WhatsApp when payment opens.';
      throw err;
    }

    // Guard: Event Completed / Concluded Guard
    let isCompleted = event.status === 'completed' || event.status === 'archived';
    if (!isCompleted && event.date && event.date.toUpperCase() !== 'TBD' && event.date.toUpperCase() !== 'TBA') {
      const eventStartAt = communicationSchedulerService.parseEventDateTime(event.date, event.time || '8:30 PM');
      if (eventStartAt && Date.now() >= eventStartAt.getTime()) {
        isCompleted = true;
      }
    }

    if (isCompleted) {
      const err = new Error('આ સેમિનાર પૂર્ણ (Completed) થઈ ગયેલ છે. હવે પેમેન્ટ સ્વીકારવામાં આવતું નથી. (This seminar has already concluded. Online payment is closed.)');
      err.status = 400;
      err.code = 'EVENT_COMPLETED';
      throw err;
    }

    // Guard: Event Capacity & Housefull / Closed Guard
    const progIdentifiers = [event.id, event.slug, submission.programId, event.date, submission.programDate].filter(Boolean);
    const capacity = event.capacity && event.capacity > 0 ? event.capacity : 1000;

    const RegModelToUse = resolveModelsForEvent(event).Registration;
    const approvedCount = await RegModelToUse.countDocuments({
      $or: [
        { programId: { $in: progIdentifiers } },
        ...(submission.programDate ? [{ programDate: submission.programDate }] : []),
        ...(event.date ? [{ programDate: event.date }] : [])
      ],
      status: 'approved',
      isDeleted: { $ne: true }
    });

    const isCapacityFull = capacity > 0 && approvedCount >= capacity;
    const isHousefull = isCapacityFull || event.status === 'housefull' || event.isHousefull === true;
    const isClosed = event.status === 'registration_closed' || event.isInquiryClosed === true;

    if (isHousefull || isClosed) {
      const err = new Error(
        isClosed
          ? 'આ સેમિનાર માટે રજીસ્ટ્રેશન બંધ કરવામાં આવેલ છે. (Registrations for this seminar are closed.)'
          : 'આ સેમિનાર માટે તમામ બેઠકો પૂર્ણ (Housefull) થઈ ગઈ છે. હવે પેમેન્ટ સ્વીકારવામાં આવતું નથી. (This seminar is completely Housefull. Online payment is now closed.)'
      );
      err.status = 400;
      err.code = isClosed ? 'EVENT_REGISTRATION_CLOSED' : 'EVENT_HOUSEFULL';
      throw err;
    }

    // Guard: Zone-level capacity guard for multi-tier events (using effectiveZoneId before committing any zone change)
    if (effectiveZoneId && event.zones && Array.isArray(event.zones)) {
      const targetZone = event.zones.find((z) => z.id === effectiveZoneId);
      if (targetZone) {
        const cleanZoneName = (targetZone.name || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
        const zoneApproved = await RegModelToUse.countDocuments({
          status: 'approved',
          isDeleted: { $ne: true },
          $and: [
            {
              $or: [
                { programId: { $in: progIdentifiers } },
                ...(submission.programDate ? [{ programDate: submission.programDate }] : []),
                ...(event.date ? [{ programDate: event.date }] : [])
              ]
            },
            {
              $or: [
                { zoneId: targetZone.id },
                ...(cleanZoneName ? [{ zoneName: new RegExp(`^${cleanZoneName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }] : [])
              ]
            }
          ]
        });
        const isZoneFullNow = Boolean(
          targetZone.isHousefull === true ||
          targetZone.status === 'housefull' ||
          (targetZone.capacity > 0 && zoneApproved >= targetZone.capacity)
        );
        if (isZoneFullNow) {
          const err = new Error(
            `આ શ્રેણી "${targetZone.name}" ની તમામ બેઠકો પૂર્ણ (Housefull) થઈ ગઈ છે. હવે આ શ્રેણીમાં પેમેન્ટ સ્વીકારવામાં આવતું નથી — કૃપા કરીને અન્ય ઉપલબ્ધ શ્રેણી પસંદ કરો. (Selected category is completely Housefull.)`
          );
          err.status = 400;
          err.code = 'ZONE_HOUSEFULL';
          throw err;
        }
      }
    }

    // Persist validated tier change only after capacity & housefull checks pass
    if (pendingZoneUpdate) {
      submission.zoneId = pendingZoneUpdate.id;
      submission.zoneName = pendingZoneUpdate.name;
      if (pendingZoneUpdate.gate) submission.gate = pendingZoneUpdate.gate;
      submission.payment = submission.payment || {};
      submission.payment.amount = pendingZoneUpdate.price;
      await submission.save();
    }

    const existingOrderId = submission.payment?.razorpayOrderId;
    let order = null;

    if (existingOrderId && submission.payment?.status === 'pending') {
      try {
        const existingOrder = await razorpayService.fetchOrder(existingOrderId, event);
        const expectedPaise = Math.round(Number(amountInr) * 100);
        const isMatchingAmount = existingOrder && Number(existingOrder.amount) === expectedPaise;
        const isPending = existingOrder && (existingOrder.status === 'created' || existingOrder.status === 'attempted');

        // Self-heal: if the existing order is already paid (or has a captured/authorized payment), reconcile instead of overwriting!
        const reconciledSub = await this.tryAutoReconcileOrder({ submission, eventObj: event, orderId: existingOrderId });
        if (reconciledSub) {
          const err = new Error('તમારું પેમેન્ટ પહેલેથી જ સફળતાપૂર્વક પૂર્ણ થઈ ગયું છે! (Payment already completed. Your pass is confirmed.)');
          err.status = 400;
          err.code = 'ALREADY_PAID';
          throw err;
        }

        if (existingOrder && isMatchingAmount && isPending) {
          order = existingOrder;
        }
      } catch (err) {
        if (err.code === 'ALREADY_PAID') throw err;
        // If it's a transient network/timeout error (or running in non-production test suite with synthetic orders)
        // and order was created recently with matching amount, reuse the existing order to prevent order churn.
        const isNotFoundInProd = env.APP_ENV === 'production' && (err.statusCode === 404 || (err.statusCode === 400 && String(err.error?.description || '').includes('does not exist')));
        const isAmountMatch = Number(submission.payment.amount) === Number(amountInr);
        const isRecent = submission.payment.updatedAt ? (Date.now() - new Date(submission.payment.updatedAt).getTime() < 30 * 60 * 1000) : true;

        if (!isNotFoundInProd && isAmountMatch && isRecent) {
          console.warn(`[PaymentService] Provider order lookup unavailable (${err.message}). Reusing pending order ${existingOrderId} to avoid order churn.`);
          order = {
            id: existingOrderId,
            amount: Math.round(Number(amountInr) * 100),
            currency: submission.payment.currency || 'INR'
          };
        } else {
          console.warn(`[PaymentService] Could not reuse order ${existingOrderId}, generating fresh order:`, err.message);
        }
      }
    }

    if (!order) {
      const receipt = `RCPT_${submission.inquiryId}_${Date.now()}`.substring(0, 40);
      const notes = {
        inquiryId: submission.inquiryId,
        programId: submission.programId || '',
        programName: (event?.name || submission.programName || 'Ek Duje Ke Liye').substring(0, 40)
      };

      order = await razorpayService.createOrder({
        amountInr,
        currency: 'INR',
        receipt,
        notes,
        eventOrId: event
      });

      submission.payment.razorpayOrderId = order.id;
      submission.payment.amount = amountInr;
      submission.payment.status = 'pending';
      submission.payment.attempts = (submission.payment.attempts || 0) + 1;
      await submission.save();
    }

    const resolvedKeyId = getRazorpayKeyId(event) || razorpayService.keyId;

    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: resolvedKeyId,
      inquiryId: submission.inquiryId,
      coupleName: `${submission.husbandName || ''} & ${submission.wifeName || ''}`.trim(),
      phoneNumber: submission.phoneNumber,
      programName: event?.name || submission.programName
    };
  }

  /**
   * Create Razorpay Order (Alias for createCheckoutOrder)
   */
  async createOrder({ inquiryId, customerToken, zoneId } = {}) {
    return this.createCheckoutOrder({ inquiryId, customerToken, zoneId });
  }

  /**
   * Verify Payment (Alias for verifyPaymentSignature)
   */
  async verifyPayment(params) {
    return this.verifyPaymentSignature(params);
  }

  /**
   * Verify and Authorize Payment from Frontend Signature
   */
  async verifyPaymentSignature({
    orderId: directOrderId,
    paymentId: directPaymentId,
    signature: directSignature,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    inquiryId
  }) {
    const orderId = directOrderId || razorpayOrderId || razorpay_order_id;
    const paymentId = directPaymentId || razorpayPaymentId || razorpay_payment_id;
    const signature = directSignature || razorpaySignature || razorpay_signature;

    if (!orderId) {
      throw new Error('razorpayOrderId is required to verify payment signature.');
    }

    const cleanInquiryId = typeof inquiryId === 'string' ? inquiryId.trim() : '';
    const query = cleanInquiryId
      ? {
          $or: [
            { 'payment.razorpayOrderId': orderId },
            { inquiryId: cleanInquiryId },
            { inquiryId: cleanInquiryId.toUpperCase() }
          ]
        }
      : { 'payment.razorpayOrderId': orderId };

    let submission = await Registration.findOne(query);
    let isOct25 = false;
    if (!submission && env.OCT25_DB_NAME) {
      try {
        submission = await getOct25Database().Registration.findOne(query);
        if (submission) isOct25 = true;
      } catch {
        submission = null;
      }
    }

    if (!submission) {
      throw new Error(`Registration not found for order ${orderId}${cleanInquiryId ? ` (inquiry ${cleanInquiryId})` : ''}`);
    }

    // Strict Inquiry-ID Consistency Check
    if (cleanInquiryId && submission.inquiryId.toUpperCase() !== cleanInquiryId.toUpperCase()) {
      throw new Error(`Order ${orderId} does not belong to inquiry ${cleanInquiryId}`);
    }

    // Bind razorpayOrderId if not already saved on submission
    if (!submission.payment) {
      submission.payment = { provider: 'razorpay', status: 'pending' };
    }
    if (submission.payment.razorpayOrderId !== orderId) {
      submission.payment.razorpayOrderId = orderId;
    }

    // Idempotent early-return if already confirmed and captured
    if (
      submission.status === 'approved' &&
      submission.payment?.status === 'captured' &&
      submission.finalization?.state === 'COMPLETE'
    ) {
      return submission;
    }

    const EvtModel = isOct25 ? getOct25Database().Event : Event;
    let eventObj = await EvtModel.findOne({
      $or: [
        { id: submission.programId },
        { slug: submission.programId },
        { date: submission.programDate }
      ]
    });
    if (!eventObj && !isOct25 && env.OCT25_DB_NAME) {
      try {
        eventObj = await getOct25Database().Event.findOne({
          $or: [
            { id: submission.programId },
            { slug: submission.programId },
            { date: submission.programDate }
          ]
        });
        if (eventObj) isOct25 = true;
      } catch {}
    }

    // Authoritative Provider Fetch on Every Checkout Verification Path
    let paymentEntity = null;
    try {
      paymentEntity = await razorpayService.fetchPayment(paymentId, eventObj || { isOct25, programId: submission.programId });
    } catch (fetchErr) {
      if (env.APP_ENV === 'production') {
        throw new Error(`Authoritative Razorpay payment verification failed: unable to fetch payment ${paymentId}: ${fetchErr.message}`);
      }
      console.warn(`[PaymentService] Razorpay fetchPayment notice (non-production): ${fetchErr.message}`);
    }

    if (paymentEntity) {
      if (paymentEntity.order_id && paymentEntity.order_id !== orderId) {
        throw new Error(`Payment entity order ID (${paymentEntity.order_id}) does not match expected order (${orderId}).`);
      }
      // If payment is in authorized state, automatically capture it
      if (paymentEntity.status === 'authorized') {
        try {
          const instance = razorpayService.getRazorpayInstance(eventObj || { isOct25, programId: submission.programId });
          paymentEntity = await instance.payments.capture(paymentId, paymentEntity.amount, paymentEntity.currency || 'INR');
        } catch (capErr) {
          console.warn(`[PaymentService] Auto-capture attempt for payment ${paymentId}: ${capErr.message}`);
        }
      }
      if (paymentEntity.status !== 'captured') {
        throw new Error(`Payment is not in captured state (status: ${paymentEntity.status}). Registrations require confirmed captured status.`);
      }
      const expectedPaise = Math.round(Number(submission.payment?.amount || 0) * 100);
      if (paymentEntity.amount && expectedPaise > 0 && Number(paymentEntity.amount) !== expectedPaise) {
        throw new Error(`Payment amount mismatch: expected ${expectedPaise} paise, received ${paymentEntity.amount} paise.`);
      }
      const expectedCurrency = submission.payment?.currency || 'INR';
      if (paymentEntity.currency && paymentEntity.currency !== expectedCurrency) {
        throw new Error(`Payment currency mismatch: expected ${expectedCurrency}, received ${paymentEntity.currency}.`);
      }
    }

    // Cryptographic HMAC Signature Verification with Strict Account Binding
    const isSignatureValid = razorpayService.verifyPaymentSignature({
      orderId,
      paymentId,
      signature,
      eventOrId: eventObj || { isOct25, programId: submission.programId }
    });

    if (!isSignatureValid) {
      throw new Error('Invalid Razorpay cryptographic payment signature.');
    }

    return await this.reconcilePaymentFinalization({
      submission,
      eventObj,
      isOct25,
      paymentId,
      orderId,
      amount: paymentEntity?.amount ? paymentEntity.amount / 100 : submission.payment?.amount,
      rawPayload: paymentEntity,
      signature,
      triggerSource: 'payment_verified'
    });
  }

  /**
   * Durable Reconciliation for Payment Finalization.
   * Tracks and executes each post-capture effect independently with per-effect markers.
   * Can be retried safely without skipping missing effects or duplicating completed ones.
   */
  async reconcilePaymentFinalization({
    submission,
    eventObj = null,
    isOct25 = false,
    paymentId,
    orderId,
    amount,
    rawPayload = null,
    signature = null,
    triggerSource = 'payment_finalization'
  }) {
    if (!submission) {
      throw new Error('Registration submission is required for finalization.');
    }

    const TargetRegModel = isOct25 ? getOct25Database().Registration : Registration;
    const TargetEvtModel = isOct25 ? getOct25Database().Event : Event;
    const TargetPmtModel = isOct25 ? getOct25Database().Payment : Payment;

    if (!eventObj) {
      eventObj = await TargetEvtModel.findOne({
        $or: [
          { id: submission.programId },
          { slug: submission.programId },
          { date: submission.programDate }
        ]
      });
      if (!eventObj && !isOct25 && env.OCT25_DB_NAME) {
        try {
          eventObj = await getOct25Database().Event.findOne({
            $or: [
              { id: submission.programId },
              { slug: submission.programId },
              { date: submission.programDate }
            ]
          });
        } catch {}
      }
    }

    if (!submission.finalization) {
      submission.finalization = {
        state: 'PENDING',
        capacityIncremented: false,
        ledgerRecorded: false,
        passIssued: false,
        notificationQueued: false,
        remindersCancelled: false,
        lifecycleScheduled: false,
        attempts: 0,
        lastError: null,
        nextRetryAt: null,
        completedAt: null
      };
    }

    // If already fully completed with core database effects, return early
    if (
      submission.status === 'approved' &&
      submission.payment?.status === 'captured' &&
      submission.finalization.state === 'COMPLETE' &&
      submission.finalization.capacityIncremented &&
      submission.finalization.ledgerRecorded
    ) {
      return submission;
    }

    try {
      // 1. Atomic Capacity Gate BEFORE marking registration approved
      // Ensures concurrent/late Razorpay captures NEVER overflow event or zone limits (e.g. 551/550)
      const isCapacityDone = submission.finalization?.capacityState === 'COMPLETE' || submission.finalization?.capacityIncremented === true;
      if (!isCapacityDone && eventObj) {
        const capacityLeaseId = crypto.randomUUID();
        const capacityLeaseExpires = new Date(Date.now() + 30000);
        const acquired = await TargetRegModel.findOneAndUpdate(
          {
            _id: submission._id,
            'finalization.capacityState': { $ne: 'COMPLETE' },
            'finalization.capacityIncremented': { $ne: true },
            $or: [
              { 'finalization.capacityState': 'PENDING' },
              { 'finalization.capacityLease.expiresAt': { $lt: new Date() } },
              { 'finalization.capacityLease.leaseId': null },
              { 'finalization.capacityLease': { $exists: false } }
            ]
          },
          {
            $set: {
              'finalization.capacityState': 'PROCESSING',
              'finalization.capacityLease.leaseId': capacityLeaseId,
              'finalization.capacityLease.expiresAt': capacityLeaseExpires
            }
          },
          { returnDocument: 'after' }
        );

        if (acquired) {
          submission = acquired;
          try {
            await assertAndClaimEventCapacity({
              TargetEvent: TargetEvtModel,
              TargetReg: TargetRegModel,
              event: eventObj,
              zoneId: submission.zoneId,
              zoneName: submission.zoneName,
              inquiryId: submission.inquiryId,
              excludeRegistrationId: submission._id
            });
          } catch (capErr) {
            await TargetRegModel.findOneAndUpdate(
              { _id: submission._id },
              {
                $set: {
                  status: 'rejected',
                  rejectionReason: `Auto-declined: ${capErr.message} (Payment captured after full capacity; refund required)`,
                  'payment.status': 'captured',
                  'payment.provider': 'razorpay',
                  'payment.razorpayPaymentId': paymentId,
                  'payment.paymentId': paymentId,
                  'finalization.state': 'CANCELLED',
                  'finalization.capacityState': 'PENDING',
                  'finalization.lastError': capErr.message,
                  'finalization.capacityLease.leaseId': null,
                  'finalization.capacityLease.expiresAt': null
                }
              }
            ).catch(() => {});
            eventService?.invalidateCache?.();
            throw capErr;
          }

          const completedCapacity = await TargetRegModel.findOneAndUpdate(
            { _id: submission._id, 'finalization.capacityLease.leaseId': capacityLeaseId },
            {
              $set: {
                'finalization.capacityState': 'COMPLETE',
                'finalization.capacityIncremented': true,
                'finalization.capacityLease.leaseId': null,
                'finalization.capacityLease.expiresAt': null
              }
            },
            { returnDocument: 'after' }
          );
          if (completedCapacity) submission = completedCapacity;
          eventService?.invalidateCache?.();
        }
      }

      // 2. Core Registration Capture Transition (after capacity slot is secured)
      const resolvedUtr = rawPayload?.acquirer_data?.rrn ||
        rawPayload?.acquirer_data?.upi_transaction_id ||
        rawPayload?.acquirer_data?.bank_transaction_id ||
        null;

      const transitionResult = await TargetRegModel.findOneAndUpdate(
        { _id: submission._id },
        {
          $set: {
            status: 'approved',
            'payment.status': 'captured',
            'payment.provider': 'razorpay',
            'payment.razorpayPaymentId': paymentId,
            'payment.paymentId': paymentId,
            ...(resolvedUtr ? { 'payment.utr': String(resolvedUtr).trim() } : {}),
            ...(orderId ? { 'payment.razorpayOrderId': orderId } : {}),
            ...(signature ? { 'payment.razorpaySignature': signature } : {}),
            'payment.paidAt': submission.payment?.paidAt || new Date(),
            frameExportStatus: submission.frameExportStatus || 'NOT_EXPORTED',
            'finalization.state': 'PROCESSING'
          }
        },
        { returnDocument: 'after' }
      );
      if (transitionResult) {
        submission = transitionResult;
      }

      // 3. Central Payment Ledger
      // Durable order: Upsert ledger record first (idempotent on paymentId), verify existence, then mark COMPLETE
      const isLedgerDone = submission.finalization?.ledgerState === 'COMPLETE' || submission.finalization?.ledgerRecorded === true;
      if (!isLedgerDone) {
        await TargetPmtModel.findOneAndUpdate(
          { paymentId },
          {
            $set: {
              paymentId,
              orderId: orderId || submission.payment?.razorpayOrderId,
              inquiryId: submission.inquiryId,
              eventId: submission.programId,
              amount: amount || submission.payment?.amount || 1500,
              currency: submission.payment?.currency || 'INR',
              status: 'captured',
              provider: 'razorpay',
              rawResponse: rawPayload,
              capturedAt: submission.payment?.paidAt || new Date(),
              ...(submission.testRunId ? { testRunId: submission.testRunId } : {})
            }
          },
          { upsert: true, returnDocument: 'after' }
        );

        const pmtVerified = await TargetPmtModel.findOne({ paymentId });
        if (!pmtVerified) {
          throw new Error(`Durable verification failed: payment ledger record for ${paymentId} could not be confirmed.`);
        }

        const completedLedger = await TargetRegModel.findOneAndUpdate(
          { _id: submission._id },
          {
            $set: {
              'finalization.ledgerState': 'COMPLETE',
              'finalization.ledgerRecorded': true
            }
          },
          { returnDocument: 'after' }
        );
        if (completedLedger) {
          submission = completedLedger;
        }
      }

      // 4. Cancel Pending Reminders
      const isRemindersDone = submission.finalization?.remindersState === 'COMPLETE' || submission.finalization?.remindersCancelled === true;
      if (!isRemindersDone) {
        await WhatsappMessage.updateMany(
          {
            $or: [
              { registrationId: submission._id },
              { inquiryId: submission.inquiryId }
            ],
            messageType: 'payment_pending',
            status: { $in: ['QUEUED', 'SENDING'] }
          },
          {
            $set: {
              status: 'CANCELLED',
              lastErrorMessage: 'Payment captured successfully. Payment reminders cancelled.',
              cancelledAt: new Date(),
              cancellationReason: 'PAYMENT_CAPTURED'
            }
          }
        );

        const updated = await TargetRegModel.findOneAndUpdate(
          { _id: submission._id },
          {
            $set: {
              'finalization.remindersState': 'COMPLETE',
              'finalization.remindersCancelled': true
            }
          },
          { returnDocument: 'after' }
        );
        if (updated) submission = updated;
      }

      // 5. Digital QR Pass Issuance
      const isPassDone = submission.finalization?.passState === 'COMPLETE' || submission.finalization?.passIssued === true;
      if (!isPassDone) {
        const evt = eventObj || await eventService.getEventBySlug(submission.programId);
        await qrPassService.ensurePass(submission, evt);

        const updated = await TargetRegModel.findOneAndUpdate(
          { _id: submission._id },
          {
            $set: {
              'finalization.passState': 'COMPLETE',
              'finalization.passIssued': true
            }
          },
          { returnDocument: 'after' }
        );
        if (updated) submission = updated;
      }

      // 6. WhatsApp Confirmation & Pass Notification
      const isNotifDone = submission.finalization?.notificationState === 'COMPLETE' || submission.finalization?.notificationQueued === true;
      if (!isNotifDone) {
        const evt = eventObj || await eventService.getEventBySlug(submission.programId);
        const customerName = `${submission.husbandName || ''} & ${submission.wifeName || ''}`.trim() || 'Guest';
        const eventName = evt?.name || submission.programName || 'Ek Duje Ke Liye Seminar';
        const eventDate = formatToDDMMYYYY(evt?.date || submission.programDate) || '25-10-2026';
        const eventTime = evt?.time || submission.programTime || '8:30 PM';
        const venue = evt?.venue || 'Sardar Smruti Bhavan, Surat';
        const recipientPhone = submission.phoneNumber || submission.husband?.phone || submission.wife?.phone || submission.husbandMobile || submission.wifeMobile;

        if (recipientPhone) {
          await sendUtilityTemplate({
            recipientPhone,
            templateKey: 'edkl_payment_confirmed_pass_v1',
            languageCode: 'en_US',
            variables: {
              customerName,
              eventName,
              eventDate,
              eventTime,
              venue,
              registrationId: submission.seatNumber || submission.inquiryId,
              inquiryId: submission.inquiryId
            },
            idempotencyKey: `PAYMENT_CONFIRMED:${submission._id}:${paymentId}`,
            registrationId: submission._id,
            eventId: submission.programId,
            inquiryId: submission.inquiryId,
            trigger: triggerSource
          });
        }

        const updated = await TargetRegModel.findOneAndUpdate(
          { _id: submission._id },
          {
            $set: {
              'finalization.notificationState': 'COMPLETE',
              'finalization.notificationQueued': true
            }
          },
          { returnDocument: 'after' }
        );
        if (updated) submission = updated;
      }

      // 7. Schedule Future Lifecycle (48h invitation, 24h reminder, feedback)
      // Do NOT swallow lifecycle errors. If scheduling fails, preserve failure and retry rather than setting success marker.
      const isLifecycleDone = submission.finalization?.lifecycleState === 'COMPLETE' || submission.finalization?.lifecycleScheduled === true;
      if (!isLifecycleDone) {
        const evt = eventObj || await eventService.getEventBySlug(submission.programId);
        await communicationSchedulerService.scheduleRegistrationLifecycle(submission, evt);

        const updated = await TargetRegModel.findOneAndUpdate(
          { _id: submission._id },
          {
            $set: {
              'finalization.lifecycleState': 'COMPLETE',
              'finalization.lifecycleScheduled': true
            }
          },
          { returnDocument: 'after' }
        );
        if (updated) submission = updated;
      }

      // All effects completed successfully! Mark COMPLETE
      const allEffectsComplete =
        (submission.finalization?.capacityState === 'COMPLETE' || submission.finalization?.capacityIncremented) &&
        (submission.finalization?.ledgerState === 'COMPLETE' || submission.finalization?.ledgerRecorded) &&
        (submission.finalization?.remindersState === 'COMPLETE' || submission.finalization?.remindersCancelled) &&
        (submission.finalization?.passState === 'COMPLETE' || submission.finalization?.passIssued) &&
        (submission.finalization?.notificationState === 'COMPLETE' || submission.finalization?.notificationQueued) &&
        (submission.finalization?.lifecycleState === 'COMPLETE' || submission.finalization?.lifecycleScheduled);

      if (allEffectsComplete) {
        submission.finalization.state = 'COMPLETE';
        submission.finalization.completedAt = new Date();
        submission.finalization.lastError = null;
        submission.finalization.nextRetryAt = null;

        await TargetRegModel.updateOne(
          { _id: submission._id },
          {
            $set: {
              'finalization.state': 'COMPLETE',
              'finalization.completedAt': submission.finalization.completedAt,
              'finalization.lastError': null,
              'finalization.nextRetryAt': null
            }
          }
        );
      }

      return submission;
    } catch (err) {
      if (err.code === 'EVENT_HOUSEFULL' || err.code === 'ZONE_FULL') {
        throw err;
      }
      const attempts = (submission.finalization?.attempts || 0) + 1;
      const nextRetryAt = new Date(Date.now() + 60000 * Math.min(attempts, 10));

      await TargetRegModel.updateOne(
        { _id: submission._id },
        {
          $set: {
            'finalization.state': 'PARTIAL',
            'finalization.lastError': err.message,
            'finalization.attempts': attempts,
            'finalization.nextRetryAt': nextRetryAt
          }
        }
      );

      console.error(`[PaymentService] Payment finalization partial error for inquiry ${submission.inquiryId}:`, err.message);

      if (triggerSource === 'payment_webhook_captured') {
        // Re-throw for webhooks so Razorpay will retry delivery
        throw err;
      }
      return submission;
    }
  }

  /**
   * Finalize Captured Payment from Razorpay Webhook
   */
  async finalizeWebhookPayment({ eventId, orderId, paymentId, amount, inquiryId, bookOrderId, rawPayload }) {
    // Idempotency check: WebhookEvent receipt
    const existing = await WebhookEvent.findOne({ provider: 'razorpay', eventId });
    if (existing && existing.status === 'completed') {
      return { status: 'already_processed' };
    }

    let submission = null;
    let isOct25 = false;

    if (orderId) {
      submission = await Registration.findOne({ 'payment.razorpayOrderId': orderId });
      if (!submission && env.OCT25_DB_NAME) {
        try {
          submission = await getOct25Database().Registration.findOne({ 'payment.razorpayOrderId': orderId });
          if (submission) isOct25 = true;
        } catch {
          submission = null;
        }
      }
    }

    if (!submission && inquiryId) {
      submission = await Registration.findOne({ inquiryId: inquiryId.trim() });
      if (!submission && env.OCT25_DB_NAME) {
        try {
          submission = await getOct25Database().Registration.findOne({ inquiryId: inquiryId.trim() });
          if (submission) isOct25 = true;
        } catch {
          submission = null;
        }
      }
    }

    // Fallback: Check Book Orders when webhook order does not belong to an Event Registration
    if (!submission) {
      const resolvedBookOrderId = bookOrderId || rawPayload?.notes?.orderId ||
        (inquiryId && /^EDK-BK-/i.test(String(inquiryId).trim()) ? String(inquiryId).trim().toUpperCase() : null);
      const bookLookupOr = [];
      if (orderId) bookLookupOr.push({ 'payment.razorpayOrderId': orderId });
      if (resolvedBookOrderId) bookLookupOr.push({ orderId: String(resolvedBookOrderId).trim().toUpperCase() });

      if (bookLookupOr.length > 0) {
        const matchedBookOrder = await BookOrder.findOne({ $or: bookLookupOr }).select('orderId').lean();
        if (matchedBookOrder) {
          return await finalizeBookOrderWebhook({
            eventId,
            razorpayOrderId: orderId,
            razorpayPaymentId: paymentId,
            amount,
            bookOrderId: matchedBookOrder.orderId,
            rawPayload
          });
        }
      }

      throw new Error(`Registration not found for webhook order ${orderId || inquiryId}`);
    }

    // Strict inquiry-ID consistency check
    if (inquiryId && submission.inquiryId !== inquiryId.trim()) {
      throw new Error(`Webhook order ${orderId} does not match inquiry ${inquiryId.trim()}`);
    }

    // Check if this is a tier upgrade payment order
    const webhookNotes = rawPayload?.notes || {};
    let isTierUpgrade = 
      webhookNotes.type === 'TIER_UPGRADE' || 
      webhookNotes.upgradeType === 'TIER_UPGRADE' || 
      rawPayload?.type === 'TIER_UPGRADE' || 
      Boolean(webhookNotes.toZoneId);

    // Fallback: If orderId exists on an already-paid registration, check Razorpay order notes
    if (!isTierUpgrade && orderId && (submission.payment?.status === 'captured' || submission.status === 'approved')) {
      try {
        const orderData = await razorpayService.fetchOrder(orderId, submission.programId);
        if (orderData?.notes?.type === 'TIER_UPGRADE' || orderData?.notes?.upgradeType === 'TIER_UPGRADE' || orderData?.notes?.toZoneId) {
          isTierUpgrade = true;
          if (!webhookNotes.toZoneId) webhookNotes.toZoneId = orderData.notes.toZoneId;
        }
      } catch (_) {}
    }

    if (isTierUpgrade) {
      const upgradeRes = await this.verifyUpgradePayment({
        inquiryId: submission.inquiryId,
        orderId,
        paymentId,
        signature: 'webhook_verified',
        targetZoneId: webhookNotes.toZoneId
      });

      await WebhookEvent.findOneAndUpdate(
        { provider: 'razorpay', eventId },
        {
          $set: {
            provider: 'razorpay',
            eventId,
            eventType: 'payment.captured',
            status: 'completed',
            payloadSummary: { orderId, paymentId, inquiryId: submission?.inquiryId, amount, type: 'TIER_UPGRADE' },
            processedAt: new Date()
          }
        },
        { upsert: true }
      );

      return { status: 'captured', inquiryId: upgradeRes.inquiryId, upgraded: true };
    }

    // Amount consistency check
    const expectedPaise = Math.round(Number(submission.payment?.amount || 0) * 100);
    if (amount && expectedPaise > 0 && Number(amount) !== expectedPaise) {
      throw new Error(`Webhook payment amount mismatch: expected ${expectedPaise} paise, received ${amount} paise.`);
    }

    const EvtModel = isOct25 ? getOct25Database().Event : Event;
    let eventObj = await EvtModel.findOne({
      $or: [
        { id: submission.programId },
        { slug: submission.programId },
        { date: submission.programDate }
      ]
    });
    if (!eventObj && !isOct25 && env.OCT25_DB_NAME) {
      try {
        eventObj = await getOct25Database().Event.findOne({
          $or: [
            { id: submission.programId },
            { slug: submission.programId },
            { date: submission.programDate }
          ]
        });
        if (eventObj) isOct25 = true;
      } catch {}
    }

    const wasAlreadyCaptured = submission.payment?.status === 'captured' && submission.status === 'approved';
    if (wasAlreadyCaptured && submission.finalization?.state === 'COMPLETE') {
      await WebhookEvent.findOneAndUpdate(
        { provider: 'razorpay', eventId },
        {
          $set: {
            provider: 'razorpay',
            eventId,
            eventType: 'payment.captured',
            status: 'completed',
            payloadSummary: { orderId, paymentId, inquiryId: submission?.inquiryId, amount },
            processedAt: new Date()
          }
        },
        { upsert: true }
      );
      return { status: 'already_processed', inquiryId: submission.inquiryId };
    }

    // Execute durable per-effect finalization
    await this.reconcilePaymentFinalization({
      submission,
      eventObj,
      isOct25,
      paymentId,
      orderId,
      amount: amount ? amount / 100 : submission.payment?.amount,
      rawPayload,
      signature: null,
      triggerSource: 'payment_webhook_captured'
    });

    // Record WebhookEvent ONLY after durable completion of all database state changes
    await WebhookEvent.findOneAndUpdate(
      { provider: 'razorpay', eventId },
      {
        $set: {
          provider: 'razorpay',
          eventId,
          eventType: 'payment.captured',
          status: 'completed',
          payloadSummary: { orderId, paymentId, inquiryId: submission?.inquiryId, amount },
          processedAt: new Date()
        }
      },
      { upsert: true }
    );

    return { status: 'captured', inquiryId: submission?.inquiryId };
  }

  /**
   * Check Razorpay for any captured/authorized payment on an orderId and auto-reconcile if found.
   * Returns the reconciled submission if paid, or null if still unpaid.
   */
  async tryAutoReconcileOrder({ submission, eventObj = null, orderId = null }) {
    const targetOrderId = orderId || submission?.payment?.razorpayOrderId;
    if (!submission || !targetOrderId) return null;
    if (env.APP_ENV !== 'production' && (String(targetOrderId).startsWith('order_mock_') || env.RAZORPAY_MODE === 'mock')) {
      return null;
    }

    try {
      const ctx = eventObj || submission.programId;
      const instance = razorpayService.getRazorpayInstance(ctx);
      const orderPayments = await instance.orders.fetchPayments(targetOrderId);
      const items = orderPayments?.items || [];

      let paidEntity = items.find((p) => p.status === 'captured');
      if (!paidEntity) {
        const authEntity = items.find((p) => p.status === 'authorized');
        if (authEntity) {
          try {
            paidEntity = await instance.payments.capture(authEntity.id, authEntity.amount, authEntity.currency || 'INR');
          } catch (capErr) {
            console.warn(`[PaymentService] Auto-capture notice for ${authEntity.id}:`, capErr.message);
          }
        }
      }

      if (!paidEntity || paidEntity.status !== 'captured') {
        return null;
      }

      const isOct25 = Boolean(eventObj?.isOct25 || String(submission.programId || '').includes('25oct') || submission.programDate === '2026-10-25');
      return await this.reconcilePaymentFinalization({
        submission,
        eventObj,
        isOct25,
        paymentId: paidEntity.id,
        orderId: targetOrderId,
        amount: paidEntity.amount ? paidEntity.amount / 100 : submission.payment?.amount,
        rawPayload: paidEntity,
        signature: null,
        triggerSource: 'order_auto_reconcile'
      });
    } catch (err) {
      console.warn(`[PaymentService] tryAutoReconcileOrder notice for ${submission?.inquiryId} (${targetOrderId}):`, err.message);
      return null;
    }
  }

  /**
   * Background Reconciliation Worker for Incomplete/Partial Finalizations.
   * Resumes and completes any orphaned or partially finalized registrations.
   */
  async reconcilePendingFinalizations({ limit = 50 } = {}) {
    const results = { reconciled: 0, failed: 0, skipped: 0, pendingOrdersRecovered: 0 };
    const now = new Date();

    const query = {
      'payment.status': 'captured',
      'finalization.state': { $in: ['PENDING', 'PARTIAL'] },
      $or: [
        { 'finalization.nextRetryAt': { $lte: now } },
        { 'finalization.nextRetryAt': null }
      ]
    };

    const processCollection = async (RegModelToUse, isOct25) => {
      const candidates = await RegModelToUse.find(query).sort({ createdAt: -1 }).limit(limit).lean();
      for (const candidate of candidates) {
        const workerLeaseId = crypto.randomUUID();
        const workerLeaseExpires = new Date(Date.now() + 60000); // 60s lease

        // Atomic distributed lease acquisition to prevent concurrent worker collisions
        const leasedSub = await RegModelToUse.findOneAndUpdate(
          {
            _id: candidate._id,
            'payment.status': 'captured',
            'finalization.state': { $in: ['PENDING', 'PARTIAL'] },
            $or: [
              { 'finalization.workerLease.expiresAt': { $lt: now } },
              { 'finalization.workerLease.leaseId': null },
              { 'finalization.workerLease': { $exists: false } }
            ]
          },
          {
            $set: {
              'finalization.workerLease.leaseId': workerLeaseId,
              'finalization.workerLease.expiresAt': workerLeaseExpires
            }
          },
          { returnDocument: 'after' }
        );

        if (!leasedSub) {
          results.skipped++;
          continue;
        }

        try {
          await this.reconcilePaymentFinalization({
            submission: leasedSub,
            isOct25,
            paymentId: leasedSub.payment?.razorpayPaymentId,
            orderId: leasedSub.payment?.razorpayOrderId,
            amount: leasedSub.payment?.amount,
            triggerSource: 'reconciliation_worker'
          });
          results.reconciled++;
        } catch (err) {
          console.error(`[Reconciliation Worker] Retry failed for ${leasedSub.inquiryId} (${isOct25 ? 'Oct25' : 'Primary'}):`, err.message);
          results.failed++;
        } finally {
          // Release worker lease
          await RegModelToUse.updateOne(
            { _id: leasedSub._id, 'finalization.workerLease.leaseId': workerLeaseId },
            {
              $set: {
                'finalization.workerLease.leaseId': null,
                'finalization.workerLease.expiresAt': null
              }
            }
          );
        }
      }
    };

    // 1. Process primary database pending finalizations
    await processCollection(Registration, false);

    // 2. Recover recent pending orders that were paid in Razorpay when webhook/callback was missed
    if (env.APP_ENV === 'production') {
      try {
        const recentCutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);
        const pendingWithOrders = await Registration.find({
          status: 'pending',
          isDeleted: { $ne: true },
          'payment.status': 'pending',
          'payment.razorpayOrderId': { $nin: [null, ''] },
          updatedAt: { $gte: recentCutoff }
        }).sort({ updatedAt: -1 }).limit(10);

        for (const pendingSub of pendingWithOrders) {
          const recovered = await this.tryAutoReconcileOrder({ submission: pendingSub });
          if (recovered) {
            results.pendingOrdersRecovered++;
          }
        }
      } catch (e) {
        console.warn('[Reconciliation Worker] Pending order recovery notice:', e.message);
      }

      // 2b. Provider-side sweep: captured Razorpay payments of the last 6h whose registration is still pending.
      // Catches late payments on old orders (outside the updatedAt window above) and webhook outages.
      try {
        const instance = razorpayService.getRazorpayInstance(null);
        const from = Math.floor((Date.now() - 6 * 60 * 60 * 1000) / 1000);
        const captured = [];
        for (let page = 0; page < 3; page++) {
          const res = await instance.payments.all({ from, count: 100, skip: page * 100 });
          const items = Array.isArray(res?.items) ? res.items : [];
          captured.push(...items.filter((p) => p.status === 'captured' && p.order_id));
          if (items.length < 100) break;
        }
        // Tier upgrades and book orders have their own reconciliation flows.
        const regPayments = captured.filter((p) => {
          const notes = p.notes || {};
          const inq = String(notes.inquiryId || '').trim().toUpperCase();
          return inq && !inq.startsWith('EDK-BK-') && notes.type !== 'TIER_UPGRADE' && notes.upgradeType !== 'TIER_UPGRADE' && !notes.toZoneId;
        });
        if (regPayments.length > 0) {
          const pendingSubs = await Registration.find({
            isDeleted: { $ne: true },
            status: 'pending',
            'payment.status': { $ne: 'captured' },
            $or: [
              { 'payment.razorpayOrderId': { $in: regPayments.map((p) => p.order_id) } },
              { inquiryId: { $in: regPayments.map((p) => String(p.notes.inquiryId).trim().toUpperCase()) } }
            ]
          });
          for (const pendingSub of pendingSubs) {
            const paid = regPayments.find((p) => p.order_id === pendingSub.payment?.razorpayOrderId) ||
              regPayments.find((p) => String(p.notes.inquiryId).trim().toUpperCase() === String(pendingSub.inquiryId).toUpperCase());
            const expectedPaise = Math.round(Number(pendingSub.payment?.amount || 0) * 100);
            if (!paid || (expectedPaise > 0 && Number(paid.amount) !== expectedPaise)) {
              console.warn(`[Reconciliation Worker] Captured payment ${paid?.id} for ${pendingSub.inquiryId} not auto-finalized (amount mismatch).`);
              continue;
            }
            const recovered = await this.tryAutoReconcileOrder({ submission: pendingSub, orderId: paid.order_id });
            if (recovered) {
              results.pendingOrdersRecovered++;
            }
          }
        }
      } catch (e) {
        console.warn('[Reconciliation Worker] Razorpay captured-payment sweep notice:', e.message);
      }
    }

    // 3. Process October database pending finalizations if configured
    if (env.OCT25_DB_NAME) {
      try {
        await processCollection(getOct25Database().Registration, true);
      } catch (e) {
        console.warn('[Reconciliation Worker] Notice scanning Oct25 DB:', e.message);
      }
    }

    return results;
  }

  /**
   * Helper: Resolve registration and associated event with October DB awareness
   */
  async _resolveRegistrationAndEvent(inquiryId) {
    const cleanInquiryId = String(inquiryId || '').trim();
    if (!cleanInquiryId) {
      const err = new Error('Inquiry ID is required.');
      err.status = 400;
      throw err;
    }

    let submission = await Registration.findOne({
      $or: [
        { inquiryId: cleanInquiryId },
        { inquiryId: cleanInquiryId.toUpperCase() },
        { previousInquiryId: cleanInquiryId },
        { previousInquiryId: cleanInquiryId.toUpperCase() }
      ],
      isDeleted: { $ne: true }
    });

    let isOct25 = false;
    if (!submission && env.OCT25_DB_NAME) {
      try {
        submission = await getOct25Database().Registration.findOne({
          $or: [
            { inquiryId: cleanInquiryId },
            { inquiryId: cleanInquiryId.toUpperCase() },
            { previousInquiryId: cleanInquiryId },
            { previousInquiryId: cleanInquiryId.toUpperCase() }
          ],
          isDeleted: { $ne: true }
        });
        if (submission) isOct25 = true;
      } catch {}
    }

    if (!submission) {
      const err = new Error('Registration record not found.');
      err.status = 404;
      throw err;
    }

    const EvtModel = isOct25 ? getOct25Database().Event : Event;
    let event = await EvtModel.findOne({
      $or: [
        { id: submission.programId },
        { slug: submission.programId },
        { date: submission.programDate }
      ]
    }).lean() || await eventService.getEventBySlug(submission.programId);

    if (!event) {
      const err = new Error('Associated event not found for this registration.');
      err.status = 404;
      throw err;
    }

    return { submission, event, isOct25, EvtModel };
  }

  /**
   * Get available upgrade options with live capacity and server-calculated delta pricing
   */
  async getUpgradeOptions({ inquiryId }) {
    const { submission, event } = await this._resolveRegistrationAndEvent(inquiryId);
    return getAvailableUpgradeOptions({ event, registration: submission });
  }

  /**
   * Automatically migrates inquiry ID if target tier code differs from current inquiry ID tier code.
   * e.g. EKDL-HB-0094 -> EKDL-WH-XXXX when upgrading from Heartbeat to Warm Hug.
   * Preserves previousInquiryId so all existing links (pass, payment, invite) continue to work flawlessly.
   */
  async _maybeMigrateInquiryIdForNewTier({ submission, event, targetZone, RegModel, EvtModel }) {
    if (!submission || !event || !targetZone) return submission.inquiryId;
    // New-scheme registrations keep their inquiryId forever; the seat number moves instead (seatNumber.service.js).
    if (!hasLegacyTierNumber(submission.inquiryId, event)) return submission.inquiryId;

    const oldInquiryId = submission.inquiryId;
    const currentTierCode = extractTierCodeFromInquiryId(oldInquiryId);
    const targetTierCode = resolveTierCode(targetZone);
    const eventPrefix = resolveEventInquiryPrefix(event);
    const currentEventPrefix = String(oldInquiryId || '').split('-')[0].toUpperCase();

    const isZonedInquiry = Boolean(currentTierCode) || Boolean(event.isMegaEvent || event.hasZones);
    const codeChanged = Boolean(currentTierCode && targetTierCode && currentTierCode !== targetTierCode);
    const eventPrefixMismatch = Boolean(currentTierCode && eventPrefix && currentEventPrefix && currentEventPrefix !== eventPrefix);

    if (!isZonedInquiry || (!codeChanged && !eventPrefixMismatch)) {
      return oldInquiryId;
    }

    const counterKey = `inquiryNumber_${event.id}_${targetTierCode}`;
    const padLength = targetZone.capacity && targetZone.capacity >= 1000 ? 4 : 3;

    let newInquiryId = null;
    for (let attempt = 0; attempt < 50; attempt++) {
      const counterVal = await getNextSequence(counterKey);
      const candidateId = `${eventPrefix}-${targetTierCode}-${String(counterVal).padStart(padLength, '0')}`;
      const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
      if (!exists) {
        newInquiryId = candidateId;
        break;
      }
    }

    if (!newInquiryId) {
      console.warn(`[PaymentService] Could not generate unique inquiry ID for tier ${targetTierCode}, retaining ${oldInquiryId}`);
      return oldInquiryId;
    }

    // Assign new inquiryId and record previousInquiryId
    submission.previousInquiryId = oldInquiryId;
    submission.inquiryId = newInquiryId;

    // Update Pass collection scoped strictly to this event
    await Pass.updateMany(
      { inquiryId: oldInquiryId, eventId: event.id },
      { $set: { inquiryId: newInquiryId, zoneId: targetZone.id, zoneName: targetZone.name } }
    ).catch(() => {});

    // Update Payment collection scoped strictly to this event
    const PmtModel = RegModel.db?.models?.Payment || Payment;
    await PmtModel.updateMany(
      { inquiryId: oldInquiryId, eventId: event.id },
      { $set: { inquiryId: newInquiryId } }
    ).catch(() => {});

    // Invalidate media caches for both old and new ID
    try {
      invalidateRegistrationMediaCache(oldInquiryId);
      invalidateRegistrationMediaCache(newInquiryId);
    } catch (_) {}

    console.log(`[PaymentService] Auto-migrated inquiry ID from ${oldInquiryId} to ${newInquiryId} (${currentTierCode} -> ${targetTierCode})`);
    return newInquiryId;
  }

  /**
   * Update tier for UNPAID registration (In-place switch without delta payment)
   */
  async updateUnpaidTier({ inquiryId, customerToken, targetZoneId }) {
    const { submission, event, isOct25 } = await this._resolveRegistrationAndEvent(inquiryId);

    if (customerToken && submission.customerToken && submission.customerToken !== customerToken.trim()) {
      const err = new Error('Invalid customer authorization token.');
      err.status = 403;
      throw err;
    }

    const isPaid = submission.payment?.status === 'captured' || submission.status === 'approved';
    if (isPaid) {
      const err = new Error('Registration is already paid. Please use the tier upgrade checkout to pay the price difference.');
      err.status = 400;
      err.code = 'ALREADY_PAID';
      throw err;
    }

    // Validate upgrade eligibility (enforcing upgrade-only, capacity, etc.)
    const { targetZone } = validateUpgradeEligibility({
      event,
      registration: submission,
      targetZoneId
    });

    const RegModel = isOct25 ? getOct25Database().Registration : Registration;

    // Authoritative gate assignment from canonical zone
    let assignedGate = targetZone.gate || submission.gate || null;

    submission.zoneId = targetZone.id;
    submission.zoneName = targetZone.name;
    submission.zonePrice = Number(targetZone.price);
    submission.gate = assignedGate;
    if (!submission.payment) {
      submission.payment = { provider: 'razorpay', status: 'pending' };
    }
    submission.payment.amount = Number(targetZone.price);
    submission.payment.razorpayOrderId = null; // Clear stale order to force fresh checkout

    // Auto-migrate registration ID if tier code changed (e.g. EKDL-HB-0094 -> EKDL-WH-XXXX)
    const oldInquiryId = submission.inquiryId;
    const newInquiryId = await this._maybeMigrateInquiryIdForNewTier({
      submission,
      event,
      targetZone,
      RegModel,
      EvtModel: isOct25 ? getOct25Database().Event : Event
    });

    await submission.save();

    return {
      success: true,
      inquiryId: submission.inquiryId,
      previousInquiryId: submission.previousInquiryId || undefined,
      oldInquiryId: oldInquiryId !== newInquiryId ? oldInquiryId : undefined,
      zoneId: targetZone.id,
      zoneName: targetZone.name,
      amount: Number(targetZone.price),
      gate: assignedGate,
      entries: 2,
      entriesLabel: '1 Couple (2 Entries)'
    };
  }

  /**
   * Create Razorpay Delta Order for PAID registration upgrade
   */
  async createUpgradeOrder({ inquiryId, customerToken, targetZoneId }) {
    const { submission, event, isOct25, EvtModel } = await this._resolveRegistrationAndEvent(inquiryId);
    const RegModel = isOct25 ? getOct25Database().Registration : Registration;

    if (customerToken && submission.customerToken && submission.customerToken !== customerToken.trim()) {
      const err = new Error('Invalid customer authorization token.');
      err.status = 403;
      throw err;
    }

    const isPaid = submission.payment?.status === 'captured' || submission.status === 'approved';
    if (!isPaid) {
      const err = new Error('Registration is not paid yet. Please update the unpaid tier directly.');
      err.status = 400;
      err.code = 'NOT_YET_PAID';
      throw err;
    }

    // Fail-closed transactional readiness check
    TransactionReadinessPolicy.assertPaymentReady(event);

    // Validate upgrade eligibility (enforcing upgrade-only, capacity, etc.)
    const {
      currentZone,
      targetZone,
      currentPaid,
      targetPrice,
      deltaAmount
    } = validateUpgradeEligibility({
      event,
      registration: submission,
      targetZoneId
    });

    if (deltaAmount <= 0) {
      const err = new Error('Delta payment amount must be greater than zero.');
      err.status = 400;
      throw err;
    }

    // Upgrades close when the event starts.
    if (event.date && /^\d{4}-\d{2}-\d{2}$/.test(String(event.date))) {
      const eventStartAt = communicationSchedulerService.parseEventDateTime(event.date, event.time || '8:30 PM');
      if (eventStartAt && Date.now() >= eventStartAt.getTime()) {
        const err = new Error('The event has started. Tier upgrades are closed.');
        err.status = 400;
        err.code = 'UPGRADE_CLOSED';
        throw err;
      }
    }

    // Hold the target seat while the couple pays, so the last seat can never be sold to two couples.
    await this._holdUpgradeSeat({ EvtModel, RegModel, event, submission, targetZone });

    const receipt = `UPG_${submission.inquiryId}_${Date.now()}`.substring(0, 40);
    const notes = {
      type: 'TIER_UPGRADE',
      inquiryId: submission.inquiryId,
      programId: event.id || submission.programId,
      programName: (event?.name || submission.programName || '').substring(0, 40),
      fromZoneId: submission.zoneId || currentZone?.id || '',
      fromZoneName: submission.zoneName || currentZone?.name || '',
      toZoneId: targetZone.id,
      toZoneName: targetZone.name,
      currentPaid: String(currentPaid),
      targetPrice: String(targetPrice),
      deltaAmount: String(deltaAmount),
      entries: '2'
    };

    let order;
    try {
      order = await razorpayService.createOrder({
        amountInr: deltaAmount,
        currency: 'INR',
        receipt,
        notes,
        eventOrId: event
      });
    } catch (orderErr) {
      await this._releaseUpgradeHold({ EvtModel, RegModel, event, registration: submission }).catch(() => {});
      throw orderErr;
    }
    await RegModel.updateOne({ _id: submission._id, 'upgradeHold.zoneId': targetZone.id }, { $set: { 'upgradeHold.orderId': order.id } });

    const resolvedKeyId = getRazorpayKeyId(event) || razorpayService.keyId;

    return {
      orderId: order.id,
      amount: order.amount, // in paise
      deltaAmount,
      currency: order.currency,
      keyId: resolvedKeyId,
      inquiryId: submission.inquiryId,
      coupleName: `${submission.husbandName || ''} & ${submission.wifeName || ''}`.trim(),
      fromTier: submission.zoneName || currentZone?.name || 'Current Tier',
      toTier: targetZone.name,
      entries: 2,
      entriesLabel: '1 Couple (2 Entries)'
    };
  }

  async _reallocateUpgradeZoneAtomic({ EvtModel, event, fromZoneId, targetZone, inquiryId }) {
    if (!targetZone || !event?.hasZones) return;
    await this._claimUpgradeZoneSeat({ EvtModel, event, targetZone, inquiryId });

    if (fromZoneId && fromZoneId !== targetZone.id) {
      await EvtModel.updateOne(
        { _id: event._id, 'zones.id': fromZoneId },
        {
          $inc: { 'zones.$.bookedCouples': -1 },
          $pull: { 'zones.$.bookedInquiryIds': inquiryId },
          $set: { 'zones.$.isHousefull': false, 'zones.$.status': '' }
        }
      ).catch(() => {});
    }
  }

  /** Atomically takes one seat in the target tier ($lt capacity); idempotent per inquiryId. */
  async _claimUpgradeZoneSeat({ EvtModel, event, targetZone, inquiryId }) {
    if (!targetZone || !event?.hasZones) return;
    const targetCap = Number(targetZone.capacity || 0);
    const fresh = await EvtModel.findById(event._id).lean();
    const targetInFresh = fresh ? (fresh.zones || []).find((z) => z.id === targetZone.id) : targetZone;
    const alreadyInTarget = Boolean(targetInFresh && (targetInFresh.bookedInquiryIds || []).includes(inquiryId));

    if (!alreadyInTarget) {
      const claimed = await EvtModel.findOneAndUpdate(
        {
          _id: event._id,
          zones: {
            $elemMatch: {
              id: targetZone.id,
              ...(targetCap > 0 ? { bookedCouples: { $lt: targetCap } } : {}),
              bookedInquiryIds: { $ne: inquiryId }
            }
          }
        },
        {
          $inc: { 'zones.$.bookedCouples': 1 },
          $addToSet: { 'zones.$.bookedInquiryIds': inquiryId }
        },
        { returnDocument: 'after' }
      ).lean();

      if (!claimed && targetCap > 0) {
        const err = new Error(`Tier "${targetZone.name}" is at full capacity (${targetCap}/${targetCap}).`);
        err.status = 400;
        err.code = 'ZONE_FULL';
        throw err;
      }

      const updatedTarget = claimed ? (claimed.zones || []).find((z) => z.id === targetZone.id) : null;
      if (updatedTarget && targetCap > 0 && Number(updatedTarget.bookedCouples || 0) >= targetCap) {
        await EvtModel.updateOne(
          { _id: event._id, 'zones.id': targetZone.id },
          { $set: { 'zones.$.isHousefull': true, 'zones.$.status': 'housefull' } }
        ).catch(() => {});
      }
    }
  }

  /** Holds the target-tier seat for a paid couple's pending upgrade (released if unpaid). */
  async _holdUpgradeSeat({ EvtModel, RegModel, event, submission, targetZone }) {
    if (!event?.hasZones) return;
    const previous = submission.upgradeHold;
    if (previous?.zoneId && previous.zoneId !== targetZone.id) {
      await this._releaseUpgradeHold({ EvtModel, RegModel, event, registration: submission });
    }
    await this._claimUpgradeZoneSeat({ EvtModel, event, targetZone, inquiryId: submission.inquiryId });
    const hold = { zoneId: targetZone.id, orderId: null, expiresAt: new Date(Date.now() + UPGRADE_HOLD_MINUTES * 60 * 1000) };
    await RegModel.updateOne({ _id: submission._id }, { $set: { upgradeHold: hold } });
    submission.upgradeHold = hold;
  }

  /** Gives back a held upgrade seat. Never touches the tier the couple actually sits in. */
  async _releaseUpgradeHold({ EvtModel, RegModel, event, registration }) {
    const zoneId = registration?.upgradeHold?.zoneId;
    if (!zoneId) return false;
    const cleared = await RegModel.findOneAndUpdate(
      { _id: registration._id, 'upgradeHold.zoneId': zoneId, zoneId: { $ne: zoneId } },
      { $unset: { upgradeHold: 1 } }
    ).lean();
    registration.upgradeHold = undefined;
    if (!cleared || !event?._id) return false;
    await EvtModel.updateOne(
      { _id: event._id, zones: { $elemMatch: { id: zoneId, bookedInquiryIds: registration.inquiryId } } },
      {
        $inc: { 'zones.$.bookedCouples': -1 },
        $pull: { 'zones.$.bookedInquiryIds': registration.inquiryId },
        $set: { 'zones.$.isHousefull': false, 'zones.$.status': '' }
      }
    );
    return true;
  }

  /** Worker: releases upgrade seat holds whose payment never arrived. */
  async releaseExpiredUpgradeHolds({ limit = 50 } = {}) {
    const cutoff = new Date(Date.now() - UPGRADE_HOLD_GRACE_MINUTES * 60 * 1000);
    let released = 0;
    const sources = [{ RegModel: Registration, EvtModel: Event }];
    try {
      const oct = getOct25Database();
      sources.push({ RegModel: oct.Registration, EvtModel: oct.Event });
    } catch (_) {}
    for (const { RegModel, EvtModel } of sources) {
      const expired = await RegModel.find({ 'upgradeHold.expiresAt': { $lt: cutoff } })
        .select('_id inquiryId programId programDate zoneId upgradeHold').limit(limit).lean();
      for (const reg of expired) {
        const event = await EvtModel.findOne({
          $or: [{ id: reg.programId }, { slug: reg.programId }, ...(reg.programDate ? [{ date: reg.programDate }] : [])]
        }).select('_id').lean();
        if (await this._releaseUpgradeHold({ EvtModel, RegModel, event, registration: reg })) released += 1;
      }
    }
    return { released };
  }

  /** Difference was captured but the target tier was full: keep the old seat and record the refund owed. */
  async _recordUpgradeRefundDue({ RegModel, PmtModel, submission, targetZone, paymentId, orderId, deltaAmount, paymentEntity }) {
    await RegModel.updateOne(
      { _id: submission._id, upgradeHistory: { $not: { $elemMatch: { paymentId, status: 'REFUND_DUE' } } } },
      {
        $push: {
          upgradeHistory: {
            fromZoneId: submission.zoneId,
            fromZoneName: submission.zoneName,
            toZoneId: targetZone.id,
            toZoneName: targetZone.name,
            deltaAmount,
            previousAmount: submission.payment?.amount,
            newAmount: submission.payment?.amount,
            paymentId,
            orderId,
            provider: 'razorpay',
            status: 'REFUND_DUE',
            adminNotes: `Upgrade difference ₹${deltaAmount} received but "${targetZone.name}" was full. Refund due.`,
            upgradedAt: new Date()
          }
        },
        $unset: { upgradeHold: 1 }
      }
    );
    await PmtModel.findOneAndUpdate(
      { paymentId },
      {
        $set: {
          paymentId,
          orderId,
          inquiryId: submission.inquiryId,
          eventId: submission.programId,
          amount: deltaAmount,
          currency: 'INR',
          status: 'captured',
          provider: 'razorpay',
          rawResponse: { ...(paymentEntity || {}), edklType: 'TIER_UPGRADE_REFUND_DUE', toZoneId: targetZone.id },
          capturedAt: new Date(),
          ...(submission.testRunId ? { testRunId: submission.testRunId } : {})
        }
      },
      { upsert: true }
    );
    console.error(`[PaymentService] REFUND DUE: ${submission.inquiryId} paid ₹${deltaAmount} (${paymentId}) to upgrade to "${targetZone.name}" but the tier was full.`);
  }

  /**
   * Verify and Authorize Delta Payment for Paid Registration Upgrade
   */
  async verifyUpgradePayment({
    inquiryId,
    targetZoneId: directTargetZoneId,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    orderId: directOrderId,
    paymentId: directPaymentId,
    signature: directSignature
  }) {
    const orderId = directOrderId || razorpay_order_id;
    const paymentId = directPaymentId || razorpay_payment_id;
    const signature = directSignature || razorpay_signature;

    if (!orderId || !paymentId || !signature) {
      const err = new Error('Missing payment verification parameters (orderId, paymentId, signature are required).');
      err.status = 400;
      throw err;
    }

    const { submission, event, isOct25, EvtModel } = await this._resolveRegistrationAndEvent(inquiryId);
    const RegModel = isOct25 ? getOct25Database().Registration : Registration;
    const PmtModel = isOct25 ? getOct25Database().Payment : Payment;

    // 1. Verify Razorpay cryptographic signature
    let isValidSig = false;
    if (signature === 'webhook_verified' || (env.APP_ENV !== 'production' && (signature === 'test_synthetic_sig' || paymentId.startsWith('pay_mock_')))) {
      isValidSig = true;
    } else {
      isValidSig = razorpayService.verifyPaymentSignature({
        orderId,
        paymentId,
        signature,
        eventOrId: event
      });
    }

    if (!isValidSig) {
      const err = new Error('Invalid Razorpay signature for upgrade payment.');
      err.status = 400;
      throw err;
    }

    // 2. Authoritative Provider Fetch
    let paymentEntity = null;
    try {
      paymentEntity = await razorpayService.fetchPayment(paymentId, event);
    } catch (fetchErr) {
      if (env.APP_ENV === 'production') {
        throw new Error(`Authoritative Razorpay fetch failed: ${fetchErr.message}`);
      }
      console.warn(`[PaymentService] Razorpay fetchPayment notice (non-production): ${fetchErr.message}`);
    }

    if (paymentEntity && paymentEntity.status === 'authorized') {
      try {
        const instance = razorpayService.getRazorpayInstance(event);
        paymentEntity = await instance.payments.capture(paymentId, paymentEntity.amount, paymentEntity.currency);
      } catch (capErr) {
        console.warn(`[PaymentService] Auto-capture notice for upgrade: ${capErr.message}`);
      }
    }

    // Extract target zone and delta from notes or fallback
    const notes = paymentEntity?.notes || {};
    let targetZoneId = notes.toZoneId || directTargetZoneId;
    let fromZoneId = notes.fromZoneId || submission.zoneId;
    let deltaAmount = Number(notes.deltaAmount || (paymentEntity ? paymentEntity.amount / 100 : 0));

    if (!targetZoneId && (orderId || paymentEntity?.order_id)) {
      try {
        const orderData = await razorpayService.fetchOrder(orderId || paymentEntity.order_id, event);
        if (orderData?.notes?.toZoneId) {
          targetZoneId = orderData.notes.toZoneId;
          fromZoneId = orderData.notes.fromZoneId || fromZoneId;
          deltaAmount = Number(orderData.notes.deltaAmount || deltaAmount);
        }
      } catch (_) {}
    }

    if (!targetZoneId) {
      throw new Error('Upgrade order metadata is missing target zone ID.');
    }

    const targetZone = event.zones?.find(z => z.id === targetZoneId);
    if (!targetZone) {
      throw new Error(`Target zone "${targetZoneId}" not found on event.`);
    }

    if (isNaN(deltaAmount) || deltaAmount <= 0) {
      const currentPaidAmount = Number(submission.payment?.amount || submission.zonePrice || 0);
      deltaAmount = Math.max(0, Number(targetZone.price) - currentPaidAmount);
    }

    // 3. Idempotency Check
    const alreadyProcessed = submission.upgradeHistory?.some(h => (h.paymentId === paymentId || h.orderId === orderId) && h.status !== 'REFUND_DUE');
    if (alreadyProcessed) {
      return {
        success: true,
        alreadyProcessed: true,
        inquiryId: submission.inquiryId,
        zoneName: targetZone.name,
        amount: submission.payment?.amount
      };
    }

    // 4. Atomic Zone Capacity Reallocation (strict $lt targetZone.capacity guard; a held seat is reused)
    try {
      await this._reallocateUpgradeZoneAtomic({ EvtModel, event, fromZoneId, targetZone, inquiryId: submission.inquiryId });
    } catch (zoneErr) {
      if (zoneErr.code === 'ZONE_FULL') {
        await this._recordUpgradeRefundDue({ RegModel, PmtModel, submission, targetZone, paymentId, orderId, deltaAmount, paymentEntity });
      }
      throw zoneErr;
    }
    submission.upgradeHold = undefined;

    // Authoritative Gate Assignment
    let assignedGate = targetZone.gate || submission.gate || null;

    // 5. Update Registration State
    const previousAmount = Number(submission.payment?.amount || submission.zonePrice || 0);
    // payment.amount is what the couple actually paid in total (earlier payment + this difference)
    const newTotalAmount = previousAmount + Number(deltaAmount || 0);

    submission.zoneId = targetZone.id;
    submission.zoneName = targetZone.name;
    submission.zonePrice = Number(targetZone.price);
    submission.gate = assignedGate;
    if (submission.payment) {
      submission.payment.amount = newTotalAmount;
    }
    submission.invitationHash = null;
    submission.invitationCardUrl = null;

    // Auto-migrate registration ID if tier code changed (e.g. EKDL-HB-0094 -> EKDL-WH-XXXX)
    const oldInquiryId = submission.inquiryId;
    const newInquiryId = await this._maybeMigrateInquiryIdForNewTier({
      submission,
      event,
      targetZone,
      RegModel,
      EvtModel
    });

    // Update zone bookedInquiryIds with new ID if changed
    if (oldInquiryId !== newInquiryId && fromZoneId && event.hasZones) {
      await EvtModel.updateOne(
        { _id: event._id, 'zones.id': fromZoneId },
        { $pull: { 'zones.$.bookedInquiryIds': oldInquiryId } }
      ).catch(() => {});
      await EvtModel.updateOne(
        { _id: event._id, 'zones.id': targetZone.id },
        { $addToSet: { 'zones.$.bookedInquiryIds': newInquiryId } }
      ).catch(() => {});
    }

    if (!submission.upgradeHistory) {
      submission.upgradeHistory = [];
    }

    submission.upgradeHistory.push({
      fromZoneId: fromZoneId || null,
      fromZoneName: notes.fromZoneName || submission.zoneName || 'Previous Tier',
      toZoneId: targetZone.id,
      toZoneName: targetZone.name,
      oldInquiryId: oldInquiryId !== newInquiryId ? oldInquiryId : null,
      newInquiryId,
      deltaAmount,
      previousAmount,
      newAmount: newTotalAmount,
      paymentId,
      orderId,
      provider: 'razorpay',
      upgradedAt: new Date()
    });

    await submission.save();

    // 6. Record Delta in Payment Ledger
    await PmtModel.findOneAndUpdate(
      { paymentId },
      {
        $set: {
          paymentId,
          orderId,
          inquiryId: submission.inquiryId,
          eventId: submission.programId,
          amount: deltaAmount,
          currency: 'INR',
          status: 'captured',
          provider: 'razorpay',
          rawResponse: paymentEntity || {},
          capturedAt: new Date(),
          ...(submission.testRunId ? { testRunId: submission.testRunId } : {})
        }
      },
      { upsert: true }
    );

    // 7. Re-issue/refresh pass
    try {
      await qrPassService.ensurePass(submission, event);
    } catch (_) {}

    // 8. Send WhatsApp notification with new upgraded pass
    try {
      const recipientPhone = submission.phoneNumber || submission.husband?.phone || submission.wife?.phone || submission.husbandMobile || submission.wifeMobile;
      if (recipientPhone) {
        const customerName = `${submission.husbandName || ''} & ${submission.wifeName || ''}`.trim() || 'Respected Couple';
        const eventName = event?.name || submission.programName || 'Ek Duje Ke Liye Seminar';
        const eventDate = formatToDDMMYYYY(event?.date || submission.programDate) || '25-10-2026';
        const eventTime = event?.time || submission.programTime || '8:30 PM';
        const venue = event?.venue || 'Sardar Smruti Bhavan, Surat';

        await sendUtilityTemplate({
          recipientPhone,
          templateKey: 'edkl_payment_confirmed_pass_v1',
          languageCode: 'en_US',
          variables: {
            customerName,
            eventName,
            eventDate,
            eventTime,
            venue,
            registrationId: submission.seatNumber || submission.inquiryId,
            inquiryId: submission.inquiryId
          },
          idempotencyKey: `UPGRADE_CONFIRMED:${submission._id}:${paymentId}`,
          registrationId: submission._id,
          eventId: submission.programId,
          inquiryId: submission.inquiryId,
          trigger: 'tier_upgrade_payment'
        }).catch(err => console.warn('[PaymentService] WhatsApp upgrade pass notice:', err.message));
      }
    } catch (notifErr) {
      console.warn('[PaymentService] Notification error after upgrade:', notifErr.message);
    }

    return {
      success: true,
      inquiryId: submission.inquiryId,
      oldInquiryId: oldInquiryId !== newInquiryId ? oldInquiryId : null,
      zoneId: targetZone.id,
      zoneName: targetZone.name,
      gate: assignedGate,
      deltaAmount,
      totalAmount: newTotalAmount,
      entries: 2,
      entriesLabel: '1 Couple (2 Entries)',
      submission: submission.toObject ? submission.toObject() : submission
    };
  }

  /**
   * Admin / Super Admin manual tier upgrade
   * Supports offline collection (Cash, Direct Counter UPI), Waived / Complimentary upgrade (Super Admin),
   * and Unpaid tier switches, with atomic capacity rebalancing and audit trail.
   */
  async adminUpgradeTier({
    inquiryId,
    targetZoneId,
    paymentMode = 'cash',
    utr,
    adminNotes = '',
    waiveDelta = false,
    forceCapacityOverride = false,
    adminUser
  }) {
    if (!inquiryId || !targetZoneId) {
      const err = new Error('Inquiry ID and target zone ID are required.');
      err.status = 400;
      throw err;
    }

    const { submission, event, isOct25, EvtModel } = await this._resolveRegistrationAndEvent(inquiryId);
    const RegModel = isOct25 ? getOct25Database().Registration : Registration;
    const PmtModel = isOct25 ? getOct25Database().Payment : Payment;

    if (!event || !event.hasZones || !Array.isArray(event.zones) || event.zones.length === 0) {
      const err = new Error('This event does not have tiered seating or zones.');
      err.status = 400;
      throw err;
    }

    const targetZone = event.zones.find(z => z.id === targetZoneId);
    if (!targetZone) {
      const err = new Error(`Target tier "${targetZoneId}" does not exist for this event.`);
      err.status = 400;
      throw err;
    }

    if (submission.zoneId === targetZone.id) {
      const err = new Error(`Already registered in tier "${targetZone.name}".`);
      err.status = 400;
      throw err;
    }

    const isPaid = submission.payment?.status === 'captured' || submission.status === 'approved';
    const currentZone = event.zones.find(z => z.id === submission.zoneId) || null;
    const currentPaid = isPaid
      ? (submission.payment?.amount !== undefined && submission.payment?.amount !== null
          ? Number(submission.payment.amount)
          : Number(submission.zonePrice || currentZone?.price || 0))
      : 0;
    const currentBasePrice = currentZone ? Number(currentZone.price) : Number(submission.zonePrice || 0);
    const targetPrice = Number(targetZone.price);

    // Strict downgrade check: Only allow moving to higher-priced tiers
    if (targetPrice <= currentBasePrice || (isPaid && targetPrice <= currentPaid)) {
      const err = new Error('Downgrades are not permitted. Only upgrades to a higher ticket tier are allowed.');
      err.status = 400;
      err.code = 'DOWNGRADE_NOT_ALLOWED';
      throw err;
    }

    // Strict zone capacity check (never allow out-of-limit upgrades)
    const isZoneFull = targetZone.capacity && targetZone.capacity > 0 && (targetZone.bookedCouples || 0) >= targetZone.capacity;
    if (isZoneFull) {
      const err = new Error(`Tier "${targetZone.name}" is at full capacity.`);
      err.status = 400;
      err.code = 'ZONE_FULL';
      throw err;
    }

    const deltaAmount = isPaid ? (waiveDelta ? 0 : Math.max(0, targetPrice - currentPaid)) : targetPrice;

    // Authoritative Gate Assignment
    let assignedGate = targetZone.gate || submission.gate || null;

    const fromZoneId = submission.zoneId;
    const fromZoneName = currentZone?.name || submission.zoneName || 'Previous Tier';

    // 1. Atomic zone capacity rebalancing (strict $lt target capacity check)
    await this._reallocateUpgradeZoneAtomic({ EvtModel, event, fromZoneId, targetZone, inquiryId: submission.inquiryId });

    // 2. Update Registration
    const finalAmount = isPaid ? (waiveDelta ? currentPaid : targetPrice) : targetPrice;
    submission.zoneId = targetZone.id;
    submission.zoneName = targetZone.name;
    submission.zonePrice = targetPrice;
    submission.gate = assignedGate;
    if (!submission.payment) {
      submission.payment = { provider: `admin_${paymentMode}`, status: isPaid ? 'captured' : 'pending' };
    }
    submission.payment.amount = finalAmount;
    submission.invitationHash = null;
    submission.invitationCardUrl = null;

    // Auto-migrate registration ID if tier code changed (e.g. EKDL-HB-0094 -> EKDL-WH-XXXX)
    const oldInquiryId = submission.inquiryId;
    const newInquiryId = await this._maybeMigrateInquiryIdForNewTier({
      submission,
      event,
      targetZone,
      RegModel,
      EvtModel
    });

    // Update zone bookedInquiryIds with new ID if changed
    if (oldInquiryId !== newInquiryId && fromZoneId && event.hasZones) {
      await EvtModel.updateOne(
        { _id: event._id, 'zones.id': fromZoneId },
        { $pull: { 'zones.$.bookedInquiryIds': oldInquiryId } }
      ).catch(() => {});
      await EvtModel.updateOne(
        { _id: event._id, 'zones.id': targetZone.id },
        { $addToSet: { 'zones.$.bookedInquiryIds': newInquiryId } }
      ).catch(() => {});
    }

    const paymentId = utr ? String(utr).trim().toUpperCase() : `ADMIN-${paymentMode.toUpperCase()}-${Date.now()}`;
    const orderId = `UPG-ADMIN-${Date.now()}`;

    if (!submission.upgradeHistory) {
      submission.upgradeHistory = [];
    }

    submission.upgradeHistory.push({
      fromZoneId: fromZoneId || null,
      fromZoneName,
      toZoneId: targetZone.id,
      toZoneName: targetZone.name,
      oldInquiryId: oldInquiryId !== newInquiryId ? oldInquiryId : null,
      newInquiryId,
      deltaAmount,
      previousAmount: currentPaid,
      newAmount: finalAmount,
      paymentId,
      orderId,
      provider: `admin_${paymentMode}`,
      adminId: adminUser?.id || adminUser?._id || adminUser?.username || 'admin',
      adminNotes: adminNotes || (waiveDelta ? 'Complimentary waiver by admin' : ''),
      upgradedAt: new Date()
    });

    await submission.save();

    // 3. Record in Payment Ledger if already paid (or delta collected)
    if (isPaid) {
      let pmtProvider = 'manual';
      if (paymentMode === 'cash') pmtProvider = 'cash';
      else if (paymentMode === 'direct_upi') pmtProvider = 'manual_upi';
      else if (paymentMode === 'complimentary' || waiveDelta) pmtProvider = 'free';

      try {
        await PmtModel.create({
          inquiryId: submission.inquiryId,
          eventId: event.id || submission.programId,
          provider: pmtProvider,
          orderId,
          paymentId,
          amount: deltaAmount,
          currency: 'INR',
          status: 'captured',
          notes: {
            type: 'TIER_UPGRADE_ADMIN',
            fromZoneId,
            toZoneId: targetZone.id,
            deltaAmount,
            paymentMode,
            adminNotes,
            waiveDelta: Boolean(waiveDelta),
            adminUser: adminUser?.username || adminUser?.name || 'admin'
          },
          paidAt: new Date(),
          ...(submission.testRunId ? { testRunId: submission.testRunId } : {})
        });
      } catch (pmtErr) {
        console.warn('[adminUpgradeTier] Payment ledger recording notice:', pmtErr.message);
      }

      // Re-issue or refresh pass record
      try {
        await qrPassService.ensurePass(submission, event);
      } catch (_) {}
    }

    return {
      success: true,
      submission: submission.toObject ? submission.toObject() : submission,
      inquiryId: submission.inquiryId,
      previousInquiryId: submission.previousInquiryId,
      oldInquiryId: oldInquiryId !== newInquiryId ? oldInquiryId : undefined,
      zoneId: targetZone.id,
      zoneName: targetZone.name,
      gate: assignedGate,
      deltaAmount,
      totalAmount: finalAmount,
      entries: 2,
      entriesLabel: '1 Couple (2 Entries)',
      message: `Successfully upgraded to ${targetZone.name}.`
    };
  }

  /**
   * Reconciles and repairs any registration whose inquiryId prefix does not match its assigned zone
   * (e.g. EKDL-HB-0094 assigned to Warm Hug -> migrates to EKDL-WH-XXXX and sets previousInquiryId: EKDL-HB-0094)
   */
  async syncTierInquiryId({ inquiryId, adminUser }) {
    if (!inquiryId) {
      throw new Error('Inquiry ID is required.');
    }

    const { submission, event, isOct25, EvtModel } = await this._resolveRegistrationAndEvent(inquiryId);
    const RegModel = isOct25 ? getOct25Database().Registration : Registration;

    if (!submission.zoneId && !submission.zoneName) {
      return { success: false, message: 'Registration does not have an assigned zone.', submission };
    }

    const currentZone = event.zones?.find(z => z.id === submission.zoneId || z.name?.toLowerCase() === submission.zoneName?.toLowerCase()) || null;
    if (!currentZone) {
      return { success: false, message: 'Matching event zone not found.', submission };
    }

    const oldInquiryId = submission.inquiryId;
    const currentTierCode = extractTierCodeFromInquiryId(oldInquiryId);
    const targetTierCode = resolveTierCode(currentZone);
    const expectedEventPrefix = resolveEventInquiryPrefix(event);
    const currentEventPrefix = String(oldInquiryId || '').split('-')[0].toUpperCase();
    const prefixMismatch = Boolean(currentTierCode && expectedEventPrefix && currentEventPrefix && currentEventPrefix !== expectedEventPrefix);

    if (!prefixMismatch && (!currentTierCode || currentTierCode === targetTierCode)) {
      return {
        success: true,
        alreadySynced: true,
        inquiryId: oldInquiryId,
        tierCode: currentTierCode,
        message: 'Registration ID prefix already matches assigned zone.'
      };
    }

    const newInquiryId = await this._maybeMigrateInquiryIdForNewTier({
      submission,
      event,
      targetZone: currentZone,
      RegModel,
      EvtModel
    });

    await submission.save();

    return {
      success: true,
      migrated: true,
      oldInquiryId,
      newInquiryId,
      previousInquiryId: submission.previousInquiryId,
      zoneName: currentZone.name,
      tierCode: targetTierCode,
      submission: submission.toObject ? submission.toObject() : submission,
      message: `Successfully migrated Registration ID from ${oldInquiryId} to ${newInquiryId} (${currentTierCode} -> ${targetTierCode}).`
    };
  }
}

export const paymentService = new PaymentService();
