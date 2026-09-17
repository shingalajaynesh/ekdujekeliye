import { phonePeService } from '../../integrations/phonepe/phonepe.service.js';
import { promoService } from './promo.service.js';
import { Registration } from '../../models/Registration.js';
import { Payment } from '../../models/Payment.js';
import { PromoCode } from '../../models/PromoCode.js';
import { Event } from '../../models/Event.js';
import { eventService } from '../events/event.service.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { communicationSchedulerService } from '../../services/communicationScheduler.service.js';
import { resolveModelsForEvent, getOct25Database } from '../../db/megaEventDb.js';

/**
 * Creates dynamic PhonePe UPI QR and deep link URI for an inquiry
 */
export async function createPhonePeQr(req, res) {
  try {
    const { inquiryId, customerToken } = req.body;
    if (!inquiryId) {
      return res.status(400).json({ error: 'Inquiry ID is required.' });
    }

    const cleanInquiryId = String(inquiryId).trim().toUpperCase();
    let registration = await Registration.findOne({
      inquiryId: cleanInquiryId,
      isDeleted: { $ne: true }
    });

    if (!registration) {
      try {
        registration = await getOct25Database().Registration.findOne({
          inquiryId: cleanInquiryId,
          isDeleted: { $ne: true }
        });
      } catch {}
    }

    if (!registration) {
      return res.status(404).json({ error: 'Registration not found.' });
    }

    // Strict Event Scoping: PhonePe dynamic UPI QR is EXCLUSIVELY for Guinness World Record 25 Oct Mega Seminar
    const isMega25Oct =
      registration.programId === 'prog-25oct-mega-seminar-2026' ||
      registration.programId === 'couple-seminar-25-october-2026' ||
      (registration.programId && registration.programId.includes('25oct'));

    if (!isMega25Oct) {
      return res.status(400).json({
        error: 'PhonePe QR payment is exclusive to the 25 October Guinness World Record Mega Seminar. Please use standard Razorpay checkout for this event.',
        code: 'EVENT_PAYMENT_GATEWAY_MISMATCH'
      });
    }

    if (customerToken && registration.customerToken && registration.customerToken !== customerToken) {
      return res.status(403).json({ error: 'Unauthorized access to this registration.' });
    }

    const amount = Number(registration.payment?.amount || registration.zonePrice || 1500);
    const upiUri = phonePeService.generateUpiUri({
      amount,
      inquiryId: registration.inquiryId
    });

    return res.json({
      success: true,
      inquiryId: registration.inquiryId,
      upiUri,
      amount,
      vpa: phonePeService.vpa,
      merchantName: phonePeService.merchantName,
      promoCode: registration.promoCode || null,
      zoneName: registration.zoneName || null,
      gate: registration.gate || null
    });
  } catch (err) {
    console.error('[PhonePe Controller] Error creating QR:', err);
    return res.status(500).json({ error: err.message || 'Error generating PhonePe UPI QR.' });
  }
}

/**
 * Verifies if PhonePe received a completed payment matching the inquiry
 */
export async function verifyPhonePePayment(req, res) {
  try {
    const { inquiryId, utr } = req.body;
    if (!inquiryId) {
      return res.status(400).json({ error: 'Inquiry ID is required.' });
    }

    const cleanInquiryId = String(inquiryId).trim().toUpperCase();
    let registration = await Registration.findOne({
      inquiryId: cleanInquiryId,
      isDeleted: { $ne: true }
    });

    if (!registration) {
      try {
        registration = await getOct25Database().Registration.findOne({
          inquiryId: cleanInquiryId,
          isDeleted: { $ne: true }
        });
      } catch {}
    }

    if (!registration) {
      return res.status(404).json({ error: 'Registration not found.' });
    }

    // Strict Event Scoping: PhonePe verification is EXCLUSIVELY for Guinness World Record 25 Oct Mega Seminar
    const isMega25Oct =
      registration.programId === 'prog-25oct-mega-seminar-2026' ||
      registration.programId === 'couple-seminar-25-october-2026' ||
      (registration.programId && registration.programId.includes('25oct'));

    if (!isMega25Oct) {
      return res.status(400).json({
        error: 'PhonePe verification is exclusive to the 25 October Mega Seminar. Standard events use Razorpay.',
        code: 'EVENT_PAYMENT_GATEWAY_MISMATCH'
      });
    }

    // 1. Idempotent check: if already captured and approved, early return
    if (registration.status === 'approved' && registration.payment?.status === 'captured') {
      return res.json({
        success: true,
        isPaid: true,
        status: 'approved',
        inquiryId: registration.inquiryId,
        passUrl: `/pass/${encodeURIComponent(registration.inquiryId)}`,
        message: 'Payment already confirmed and pass issued.'
      });
    }

    const expectedAmount = Number(registration.payment?.amount || registration.zonePrice || 0);
    const minTimestamp = new Date(registration.promoCode?.appliedAt || registration.createdAt).getTime();

    // Gather all captured/claimed transaction IDs across both DBs to prevent double-spending
    const [octPayments, priPayments] = await Promise.all([
      getOct25Database().Payment.find({ status: 'captured' }).select('paymentId orderId').lean().catch(() => []),
      Payment.find({ status: 'captured' }).select('paymentId orderId').lean().catch(() => [])
    ]);
    const claimedTxIds = new Set([
      ...octPayments.map((p) => p.paymentId),
      ...octPayments.map((p) => p.orderId),
      ...priPayments.map((p) => p.paymentId),
      ...priPayments.map((p) => p.orderId)
    ].filter(Boolean));

    // 2. Query PhonePe transactions via ppp.net.in with enhanced multi-app & UTR matching
    const matchingTx = await phonePeService.findMatchingTransaction({
      inquiryId: registration.inquiryId,
      expectedAmount,
      minTimestamp,
      utr,
      claimedTxIds
    });

    if (!matchingTx) {
      return res.json({
        success: false,
        isPaid: false,
        status: registration.status,
        inquiryId: registration.inquiryId,
        message: 'પેમેન્ટ હજી મળ્યું નથી. જો ખાતામાંથી રકમ કપાઈ ગઈ હોય તો થોડી ક્ષણોમાં આપોઆપ કન્ફર્મ થઈ જશે. અથવા નીચે તમારો 12-અંકનો UTR / UPI Ref દાખલ કરો.'
      });
    }

    // 3. Strict Replay & Double-Spend Guard: Check if transactionId was already consumed
    const { Payment: TargetPmtModel } = resolveModelsForEvent(registration.programId);
    const txId = matchingTx.transactionId || matchingTx.unitId;
    const existingPayment = await TargetPmtModel.findOne({ paymentId: txId });
    if (existingPayment && existingPayment.inquiryId !== registration.inquiryId) {
      return res.status(400).json({
        error: 'This PhonePe transaction was already claimed by another registration.',
        code: 'TRANSACTION_ALREADY_CLAIMED'
      });
    }

    // 4. Record Authoritative Payment in Target DB
    await TargetPmtModel.findOneAndUpdate(
      { paymentId: txId },
      {
        paymentId: txId,
        orderId: matchingTx.merchantOrderId || matchingTx.merchantTransactionId || registration.inquiryId,
        inquiryId: registration.inquiryId,
        eventId: registration.programId,
        amount: Number(matchingTx.amount) / 100,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        rawResponse: matchingTx,
        capturedAt: new Date(matchingTx.transactionDate || Date.now())
      },
      { upsert: true, new: true }
    );

    // 5. Update Registration to Approved & Captured
    registration.status = 'approved';
    if (!registration.payment) {
      registration.payment = { provider: 'phonepe', status: 'captured', currency: 'INR' };
    }
    registration.payment.status = 'captured';
    registration.payment.provider = 'phonepe';
    registration.payment.paidAt = new Date(matchingTx.transactionDate || Date.now());
    registration.payment.attempts = (registration.payment.attempts || 0) + 1;

    await registration.save();

    // 6. Increment Promo Code Used Count if promo was applied (both databases)
    if (registration.promoCode?.code) {
      await promoService.recordPromoUsage(registration.promoCode.code);
    }

    // 7. Issue Asymmetric Cryptographic Pass
    const event = await eventService.getEventBySlug(registration.programId) || await Event.findOne({ id: registration.programId }).lean();
    try {
      await qrPassService.ensurePass(registration, event);
    } catch (passErr) {
      console.warn(`[PhonePe Controller] Pass issuance notice for ${registration.inquiryId}:`, passErr.message);
    }

    // 8. Trigger Post-Payment Lifecycle Effects (WhatsApp confirmation, capacity ledger)
    try {
      await communicationSchedulerService.schedulePaymentSuccessEffects(registration, event);
    } catch (schedErr) {
      console.warn(`[PhonePe Controller] Post-payment scheduler notice for ${registration.inquiryId}:`, schedErr.message);
    }

    return res.json({
      success: true,
      isPaid: true,
      status: 'approved',
      inquiryId: registration.inquiryId,
      passUrl: `/pass/${encodeURIComponent(registration.inquiryId)}`,
      message: 'પેમેન્ટ સફળતાપૂર્વક કન્ફર્મ થયું છે! તમારો ડિજિટલ પાસ તૈયાર છે.'
    });
  } catch (err) {
    console.warn('[PhonePe Controller] Verification polling notice:', err.message);
    return res.status(200).json({
      success: false,
      isPaid: false,
      status: 'pending',
      inquiryId: req.body?.inquiryId ? String(req.body.inquiryId).trim().toUpperCase() : '',
      message: 'ચકાસણી ચાલુ છે... કૃપા કરીને થોડી ક્ષણો રાહ જુઓ. (Verifying payment...)'
    });
  }
}

/**
 * Applies promo code to registration
 */
export async function applyPromo(req, res) {
  try {
    const { inquiryId, code } = req.body;
    const result = await promoService.applyPromoCode({ inquiryId, code });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Error applying promo code.' });
  }
}

/**
 * Removes promo code from registration
 */
export async function removePromo(req, res) {
  try {
    const { inquiryId } = req.body;
    const result = await promoService.removePromoCode({ inquiryId });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Error removing promo code.' });
  }
}
