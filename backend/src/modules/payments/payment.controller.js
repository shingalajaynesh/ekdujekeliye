import { paymentService } from './payment.service.js';
import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { eventService } from '../events/event.service.js';
import { communicationSchedulerService } from '../../services/communicationScheduler.service.js';
import { verifyWebhookSignature, getRazorpayKeyId } from '../../integrations/razorpay/razorpay.service.js';
import { env } from '../../config/env.js';
import { getOct25Database, resolveModelsForEvent } from '../../db/megaEventDb.js';
import { handleBookOrderRefundWebhook } from '../book/bookPaymentReconcile.service.js';

export const createOrder = async (req, res) => {
  const { inquiryId, customerToken, zoneId } = req.body;
  if (!inquiryId) return res.status(400).json({ error: 'Inquiry ID is required.' });

  try {
    const result = await paymentService.createOrder({ inquiryId, customerToken, zoneId });
    res.json({
      success: true,
      ...result
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Server error creating Razorpay order.' });
  }
};

export const verifyPayment = async (req, res) => {
  const inquiryId = req.body.inquiryId ? String(req.body.inquiryId).trim() : undefined;
  const orderId = req.body.razorpay_order_id || req.body.razorpayOrderId || req.body.orderId;
  const paymentId = req.body.razorpay_payment_id || req.body.razorpayPaymentId || req.body.paymentId;
  const signature = req.body.razorpay_signature || req.body.razorpaySignature || req.body.signature;

  if (!orderId || !paymentId || !signature) {
    return res.status(400).json({ error: 'Missing payment signature verification parameters (orderId, paymentId, signature are required).' });
  }

  try {
    const submission = await paymentService.verifyPayment({
      inquiryId,
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
      orderId,
      paymentId,
      signature
    });

    res.json({
      success: true,
      message: 'Payment verified successfully and registration confirmed.',
      inquiryId: submission.inquiryId,
      status: submission.status
    });
  } catch (err) {
    console.error(`[PaymentController] Payment verification failed for order ${orderId}:`, err.message);
    res.status(err.status || 400).json({ error: err.message || 'Payment verification failed.' });
  }
};

export const handleRazorpayWebhook = async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.rawBody;

  if (!signature || !rawBody) {
    return res.status(400).json({ error: 'Missing signature or payload.' });
  }

  let event = null;
  try {
    event = typeof req.body === 'object' && req.body !== null ? req.body : JSON.parse(rawBody);
  } catch {
    return res.status(400).json({ error: 'Invalid webhook JSON payload.' });
  }

  // Extract order/inquiry to authoritatively resolve account context if available
  const orderEntity = event.payload?.order?.entity || {};
  const paymentEntity = event.payload?.payment?.entity || orderEntity || {};
  const orderId = paymentEntity.order_id || orderEntity.id;
  const inquiryId = paymentEntity.notes?.inquiryId || orderEntity.notes?.inquiryId;
  const bookOrderId = paymentEntity.notes?.orderId || orderEntity.notes?.orderId ||
    (inquiryId && /^EDK-BK-/i.test(String(inquiryId).trim()) ? String(inquiryId).trim() : undefined);

  let eventOrId = null;
  if (orderId || inquiryId) {
    if (env.OCT25_DB_NAME) {
      try {
        const octSub = await getOct25Database().Registration.findOne({
          $or: [
            ...(orderId ? [{ 'payment.razorpayOrderId': orderId }] : []),
            ...(inquiryId ? [{ inquiryId: inquiryId.trim() }] : [])
          ]
        }).select('programId').lean();
        if (octSub) eventOrId = 'oct25';
      } catch {}
    }
    if (!eventOrId) {
      try {
        const priSub = await Registration.findOne({
          $or: [
            ...(orderId ? [{ 'payment.razorpayOrderId': orderId }] : []),
            ...(inquiryId ? [{ inquiryId: inquiryId.trim() }] : [])
          ]
        }).select('programId').lean();
        if (priSub) eventOrId = priSub.programId || 'primary';
      } catch {}
    }
  }

  const isValid = verifyWebhookSignature({ rawBody, signature, eventOrId });
  if (!isValid) {
    return res.status(400).json({ error: 'Invalid webhook signature.' });
  }

  try {
    const eventId = req.headers['x-razorpay-event-id'] || `rzp_evt_${Date.now()}`;

    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const paymentId = event.payload?.payment?.entity?.id || (paymentEntity.entity === 'payment' ? paymentEntity.id : undefined);
      const amount = paymentEntity.amount;

      await paymentService.finalizeWebhookPayment({
        eventId,
        orderId,
        paymentId,
        amount,
        inquiryId,
        bookOrderId,
        rawPayload: paymentEntity
      });
    } else if (event.event === 'refund.processed' || event.event === 'payment.refunded') {
      const refundEntity = event.payload?.refund?.entity || null;
      const refundPaymentId = refundEntity?.payment_id || (paymentEntity.entity === 'payment' ? paymentEntity.id : undefined);
      await handleBookOrderRefundWebhook({
        eventId,
        razorpayPaymentId: refundPaymentId,
        razorpayOrderId: orderId,
        refundEntity,
        rawPaymentEntity: paymentEntity
      });
    }

    return res.status(200).json({ status: 'ok' });
  } catch (err) {
    console.error('[Razorpay Webhook] Processing error:', err);
    return res.status(500).json({ error: 'Webhook processing failed.' });
  }
};

export const getPaymentStatus = async (req, res) => {
  const { inquiryId } = req.params;
  try {
    if (!inquiryId) return res.status(400).json({ error: 'Inquiry ID is required.' });
    const formattedId = String(inquiryId).trim();
    let submission = await Registration.findOne({
      $or: [
        { inquiryId: formattedId },
        { inquiryId: formattedId.toUpperCase() },
        { previousInquiryId: formattedId },
        { previousInquiryId: formattedId.toUpperCase() }
      ],
      isDeleted: { $ne: true }
    }).lean();

    if (!submission) {
      try {
        submission = await getOct25Database().Registration.findOne({
          $or: [
            { inquiryId: formattedId },
            { inquiryId: formattedId.toUpperCase() },
            { previousInquiryId: formattedId },
            { previousInquiryId: formattedId.toUpperCase() }
          ],
          isDeleted: { $ne: true }
        }).lean();
      } catch {
        submission = null;
      }
    }

    if (!submission) return res.status(404).json({ error: 'Registration not found.' });

    const program = await eventService.getEventBySlug(submission.programId) || await Event.findOne({ id: submission.programId }).lean();
    let isPaid = submission.payment?.status === 'captured' || submission.status === 'approved';

    // Self-heal: if still pending and has a Razorpay orderId, check Razorpay once before reporting pending
    if (!isPaid && submission.payment?.razorpayOrderId && !submission.isVip) {
      const reconciled = await paymentService.tryAutoReconcileOrder({ submission, eventObj: program });
      if (reconciled) {
        submission = typeof reconciled.toObject === 'function' ? reconciled.toObject() : reconciled;
        isPaid = submission.payment?.status === 'captured' || submission.status === 'approved';
      }
    }

    const coupleName = `${submission.husbandName || ''} & ${submission.wifeName || ''} ${submission.surname || ''}`.trim();

    let isCompleted = false;
    let isHousefull = false;
    let isClosed = false;
    let nextUpcomingEvent = null;

    if (!isPaid && program) {
      // Check if event has completed or concluded
      isCompleted = program.status === 'completed' || program.status === 'archived';
      if (!isCompleted && program.date && program.date.toUpperCase() !== 'TBD' && program.date.toUpperCase() !== 'TBA') {
        const eventStartAt = communicationSchedulerService.parseEventDateTime(program.date, program.time || '8:30 PM');
        if (eventStartAt && Date.now() >= eventStartAt.getTime()) {
          isCompleted = true;
        }
      }

      const progIdentifiers = [program.id, program.slug, submission.programId, program.date, submission.programDate].filter(Boolean);
      const capacity = program.capacity && program.capacity > 0 ? program.capacity : 1000;
      const RegModelToUse = resolveModelsForEvent(submission.programId).Registration;
      const approvedCount = await RegModelToUse.countDocuments({
        $or: [
          { programId: { $in: progIdentifiers } },
          ...(submission.programDate ? [{ programDate: submission.programDate }] : []),
          ...(program.date ? [{ programDate: program.date }] : [])
        ],
        status: 'approved',
        isDeleted: { $ne: true }
      });
      isHousefull = (capacity > 0 && approvedCount >= capacity) || program.status === 'housefull' || program.isHousefull === true;
      isClosed = program.status === 'registration_closed' || program.isInquiryClosed === true;

      // Find the next upcoming available event to redirect attendees to
      if (isCompleted || isHousefull || isClosed) {
        try {
          const upcomingList = await eventService.getPublicUpcomingEvents();
          if (upcomingList && upcomingList.length > 0) {
            const candidate = upcomingList.find(e => e.id !== program.id && e.slug !== program.slug) || upcomingList[0];
            if (candidate) {
              nextUpcomingEvent = {
                id: candidate.id,
                slug: candidate.slug,
                name: candidate.name,
                date: candidate.date,
                time: candidate.time,
                city: candidate.city,
                venue: candidate.venue,
                price: candidate.price
              };
            }
          }
        } catch (e) {
          console.warn('[getPaymentStatus] Error retrieving upcoming event:', e.message);
        }
      }
    }

    res.json({
      inquiryId: submission.inquiryId,
      status: submission.status,
      registrationStatus: submission.status,
      paymentStatus: submission.payment?.status || (isPaid ? 'captured' : 'pending'),
      payment: submission.payment || {},
      amount: submission.payment?.amount || program?.price || 1500,
      price: submission.payment?.amount || program?.price || 1500,
      programId: submission.programId,
      programSlug: program?.slug || '',
      isMegaEvent: Boolean(program?.isMegaEvent),
      hasZones: Boolean(program?.hasZones),
      zoneId: submission.zoneId || '',
      zoneName: submission.zoneName || '',
      zones: program?.zones || [],
      gate: submission.gate || '',
      promoCode: submission.promoCode || null,
      programName: program?.name || submission.programName,
      programDate: program?.date || submission.programDate,
      programTime: program?.time || submission.programTime,
      venue: program?.venue || '',
      venueAddress: program?.venueAddress || '',
      husbandName: submission.husbandName,
      wifeName: submission.wifeName,
      surname: submission.surname,
      coupleName: coupleName || 'Valued Couple',
      phoneNumber: submission.phoneNumber,
      isPaid,
      passAvailable: isPaid,
      isCompleted,
      isHousefull,
      isClosed,
      nextUpcomingEvent,
      isPaymentEnabled: program?.isPaymentEnabled !== false,
      earlyRegistrationMode: Boolean(program?.earlyRegistrationMode || program?.isPaymentEnabled === false),
      paymentOpeningNote: program?.paymentOpeningNote || ''
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching payment status.' });
  }
};

export const triggerReconciliation = async (req, res) => {
  try {
    const limit = Math.min(Number(req.body?.limit || 50), 100);
    const result = await paymentService.reconcilePendingFinalizations({ limit });
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    console.error('[PaymentController] Reconciliation trigger error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getUpgradeOptions = async (req, res) => {
  const { inquiryId } = req.params;
  if (!inquiryId) return res.status(400).json({ error: 'Inquiry ID is required.' });

  try {
    const options = await paymentService.getUpgradeOptions({ inquiryId });
    res.json(options);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Server error fetching upgrade options.' });
  }
};

export const updateUnpaidTier = async (req, res) => {
  const { inquiryId, customerToken, targetZoneId } = req.body;
  if (!inquiryId || !targetZoneId) {
    return res.status(400).json({ error: 'Inquiry ID and targetZoneId are required.' });
  }

  try {
    const result = await paymentService.updateUnpaidTier({ inquiryId, customerToken, targetZoneId });
    res.json(result);
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message || 'Failed to update unpaid tier.' });
  }
};

export const createUpgradeOrder = async (req, res) => {
  const { inquiryId, customerToken, targetZoneId } = req.body;
  if (!inquiryId || !targetZoneId) {
    return res.status(400).json({ error: 'Inquiry ID and targetZoneId are required.' });
  }

  try {
    const result = await paymentService.createUpgradeOrder({ inquiryId, customerToken, targetZoneId });
    res.json({
      success: true,
      ...result
    });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message || 'Server error creating upgrade order.' });
  }
};

export const verifyUpgradePayment = async (req, res) => {
  const inquiryId = req.body.inquiryId ? String(req.body.inquiryId).trim() : undefined;
  const orderId = req.body.razorpay_order_id || req.body.razorpayOrderId || req.body.orderId;
  const paymentId = req.body.razorpay_payment_id || req.body.razorpayPaymentId || req.body.paymentId;
  const signature = req.body.razorpay_signature || req.body.razorpaySignature || req.body.signature;

  if (!inquiryId || !orderId || !paymentId || !signature) {
    return res.status(400).json({ error: 'Missing parameters (inquiryId, orderId, paymentId, signature are required).' });
  }

  try {
    const result = await paymentService.verifyUpgradePayment({
      inquiryId,
      orderId,
      paymentId,
      signature
    });

    res.json(result);
  } catch (err) {
    console.error(`[PaymentController] Upgrade payment verification failed for order ${orderId}:`, err.message);
    res.status(err.status || 400).json({ error: err.message || 'Upgrade payment verification failed.' });
  }
};

