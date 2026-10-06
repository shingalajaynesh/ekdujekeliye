import { phonePeService } from '../../integrations/phonepe/phonepe.service.js';
import { promoService } from './promo.service.js';
import { Registration } from '../../models/Registration.js';
import { Payment } from '../../models/Payment.js';
import { Event } from '../../models/Event.js';
import { eventService } from '../events/event.service.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { communicationSchedulerService } from '../../services/communicationScheduler.service.js';
import { sendUtilityTemplate } from '../../integrations/whatsapp/whatsapp.service.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';
import { resolveModelsForEvent, getOct25Database } from '../../db/megaEventDb.js';
import { env } from '../../config/env.js';

/**
 * Shared helper to finalize payment capture, registration approval,
 * pass issuance, capacity increment, and WhatsApp confirmation
 */
async function finalizeApprovedPhonePeRegistration({
  registration,
  matchingTx,
  txId,
  finalAmount,
  paymentTimestamp,
  cleanUtr = null,
  trigger = 'phonepe_payment_verified'
}) {
  const { Payment: TargetPmtModel, Event: TargetEvtModel } = resolveModelsForEvent(registration.programId);

  // 1. Authoritative double-spend guard
  const existingPayment = await TargetPmtModel.findOne({ paymentId: txId });
  if (existingPayment && existingPayment.inquiryId && existingPayment.inquiryId !== registration.inquiryId) {
    const err = new Error('This payment transaction was already claimed by another registration.');
    err.code = 'TRANSACTION_ALREADY_CLAIMED';
    err.status = 400;
    throw err;
  }

  // 2. Record Authoritative Payment in Target DB
  await TargetPmtModel.findOneAndUpdate(
    { paymentId: txId },
    {
      paymentId: txId,
      orderId: matchingTx.merchantOrderId || matchingTx.merchantTransactionId || registration.inquiryId,
      inquiryId: registration.inquiryId,
      eventId: registration.programId,
      amount: finalAmount,
      currency: 'INR',
      status: 'captured',
      method: 'upi',
      provider: 'phonepe',
      rawResponse: matchingTx,
      capturedAt: paymentTimestamp
    },
    { upsert: true, returnDocument: 'after' }
  );

  // 3. Update Registration to Approved & Captured
  registration.status = 'approved';
  if (!registration.payment) {
    registration.payment = { provider: 'phonepe', status: 'captured', currency: 'INR' };
  }
  registration.payment.status = 'captured';
  registration.payment.provider = 'phonepe';
  const resolvedUtr = cleanUtr || matchingTx?.utr || matchingTx?.transactionId;
  if (resolvedUtr) {
    registration.payment.utr = String(resolvedUtr).trim();
  }
  if (txId) {
    registration.payment.paymentId = String(txId).trim();
  }
  registration.payment.paidAt = paymentTimestamp;
  registration.payment.attempts = (registration.payment.attempts || 0) + 1;

  await registration.save();

  // 4. Increment Promo Code Used Count if promo was applied
  if (registration.promoCode?.code) {
    await promoService.recordPromoUsage(registration.promoCode.code);
  }

  // 5. Increment Event Capacity & Zone Booked Counters
  const event = await TargetEvtModel.findOne({ id: registration.programId }) ||
    await eventService.getEventBySlug(registration.programId) ||
    await Event.findOne({ id: registration.programId });

  if (event) {
    if (registration.zoneId && event.hasZones) {
      await TargetEvtModel.updateOne(
        {
          _id: event._id,
          'zones.id': registration.zoneId,
          'zones.bookedInquiryIds': { $ne: registration.inquiryId }
        },
        {
          $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 },
          $addToSet: { 'zones.$.bookedInquiryIds': registration.inquiryId }
        }
      );
    } else {
      await TargetEvtModel.updateOne(
        {
          _id: event._id,
          bookedInquiryIds: { $ne: registration.inquiryId }
        },
        {
          $inc: { bookingsCount: 1 },
          $addToSet: { bookedInquiryIds: registration.inquiryId }
        }
      );
    }
  }

  // 6. Issue Asymmetric Cryptographic Pass
  try {
    await qrPassService.ensurePass(registration, event);
  } catch (passErr) {
    console.warn(`[PhonePe Controller] Pass issuance notice for ${registration.inquiryId}:`, passErr.message);
  }

  // 7. Schedule Future Lifecycle (48h invitation, 24h reminder, feedback)
  try {
    await communicationSchedulerService.scheduleRegistrationLifecycle(registration, event);
  } catch (schedErr) {
    console.warn(`[PhonePe Controller] Lifecycle scheduler notice for ${registration.inquiryId}:`, schedErr.message);
  }

  // 8. WhatsApp Payment Confirmation & Pass Notification
  try {
    const customerName = `${registration.husbandName || ''} & ${registration.wifeName || ''}`.trim() || 'Respected Couple';
    const eventName = event?.name || registration.programName || 'Ek Duje Ke Liye Seminar';
    const eventDate = formatToDDMMYYYY(event?.date || registration.programDate) || '25-10-2026';
    const eventTime = event?.time || registration.programTime || '8:30 PM';
    const venue = event?.venue || 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat';
    const recipientPhone = registration.phoneNumber || registration.husband?.phone || registration.wife?.phone || registration.husbandMobile || registration.wifeMobile;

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
          registrationId: registration.inquiryId,
          inquiryId: registration.inquiryId
        },
        idempotencyKey: `PAYMENT_CONFIRMED:${registration._id}:${txId || Date.now()}`,
        registrationId: registration._id,
        eventId: registration.programId,
        inquiryId: registration.inquiryId,
        trigger
      });
    }
  } catch (waErr) {
    console.warn(`[PhonePe Controller] WhatsApp confirmation notice for ${registration.inquiryId}:`, waErr.message);
  }
}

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
      qrImageUrl: null,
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
    let cleanUtr = null;
    if (utr) {
      let stripped = String(utr).trim().replace(/^(UPI|UTR|REF|NO|TXN|ID|#|:|-|\s)+/i, '');
      stripped = stripped.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      const digitMatch = stripped.match(/\d{10,22}/);
      cleanUtr = digitMatch ? digitMatch[0] : stripped;

      const isValidUtr = /^[A-Z0-9]{8,24}$/i.test(cleanUtr);
      if (!isValidUtr) {
        return res.status(400).json({
          error: 'Invalid UTR format. Please enter the 12-digit UPI reference number from your payment app receipt (e.g. 626315339547).',
          code: 'INVALID_UTR_FORMAT'
        });
      }
    }

    // Gather all captured/claimed transaction IDs across both DBs to prevent double-spending
    const [octPayments, priPayments, octRegs, priRegs] = await Promise.all([
      getOct25Database().Payment.find({ status: 'captured' }).select('paymentId orderId rawResponse inquiryId').lean().catch(() => []),
      Payment.find({ status: 'captured' }).select('paymentId orderId rawResponse inquiryId').lean().catch(() => []),
      cleanUtr ? getOct25Database().Registration.find({ 'payment.utr': cleanUtr, inquiryId: { $ne: registration.inquiryId } }).select('inquiryId').lean().catch(() => []) : [],
      cleanUtr ? Registration.find({ 'payment.utr': cleanUtr, inquiryId: { $ne: registration.inquiryId } }).select('inquiryId').lean().catch(() => []) : []
    ]);

    const claimedTxIds = new Set([
      ...octPayments.map((p) => p.paymentId),
      ...octPayments.map((p) => p.orderId),
      ...octPayments.map((p) => p.rawResponse?.utr),
      ...priPayments.map((p) => p.paymentId),
      ...priPayments.map((p) => p.orderId),
      ...priPayments.map((p) => p.rawResponse?.utr)
    ].filter(Boolean));

    // If UTR is provided, verify it has not been claimed by another registration
    if (cleanUtr) {
      const isClaimedByOtherPmt =
        octPayments.some(p => (p.paymentId === cleanUtr || p.rawResponse?.utr === cleanUtr) && p.inquiryId && p.inquiryId !== registration.inquiryId) ||
        priPayments.some(p => (p.paymentId === cleanUtr || p.rawResponse?.utr === cleanUtr) && p.inquiryId && p.inquiryId !== registration.inquiryId);

      const isClaimedByOtherReg = (octRegs && octRegs.length > 0) || (priRegs && priRegs.length > 0);

      if (isClaimedByOtherPmt || isClaimedByOtherReg) {
        return res.status(400).json({
          error: 'This UPI UTR / Reference Number was already claimed by another registration.',
          code: 'TRANSACTION_ALREADY_CLAIMED'
        });
      }
    }

    // 2. Query PhonePe transactions via TrueUPI gateway
    let matchingTx = null;
    try {
      matchingTx = await phonePeService.findMatchingTransaction({
        inquiryId: registration.inquiryId,
        expectedAmount,
        minTimestamp,
        utr: cleanUtr,
        claimedTxIds
      });
    } catch (pollErr) {
      console.warn('[PhonePe Controller] Polling lookup notice:', pollErr.message);
    }

    // Strict UTR Verification: If attendee submitted a manual UTR, verify in bank ledger
    if (cleanUtr) {
      if (!matchingTx) {
        // Record the submitted UTR on the registration so admins see it immediately and attendee is not blocked
        try {
          registration.payment = registration.payment || {};
          registration.payment.utr = cleanUtr;
          registration.payment.utrSubmittedAt = new Date();
          await registration.save();
        } catch (e) {
          console.warn('[PhonePe Controller] Error saving submitted UTR:', e.message);
        }

        return res.status(200).json({
          success: false,
          isPaid: false,
          isUnderReview: true,
          status: registration.status,
          inquiryId: registration.inquiryId,
          message: `તમારો 12-અંકનો UTR (${cleanUtr}) પ્રાપ્ત થયો છે. બેંક સર્વર સાથે વેરિફિકેશન ચાલુ છે. વેરિફિકેશન પૂર્ણ થતાં જ તમારા WhatsApp પર પાસ મોકલવામાં આવશે.`
        });
      }

      if (matchingTx.insufficientAmount) {
        const actualPaid = Number(matchingTx.amount) / 100;
        return res.status(400).json({
          success: false,
          isPaid: false,
          error: `આ UTR માટે જમા થયેલ રકમ (₹${actualPaid}) ટિકિટની જરૂરી રકમ (₹${expectedAmount}) કરતાં ઓછી છે. પેમેન્ટ અમાન્ય છે.`,
          message: `Paid amount (₹${actualPaid}) is less than required ticket price (₹${expectedAmount}). Payment cannot be approved.`,
          code: 'PAYMENT_AMOUNT_INSUFFICIENT'
        });
      }
    }

    // If silent auto-poll and no matching payment detected yet
    if (!matchingTx) {
      return res.json({
        success: false,
        isPaid: false,
        status: registration.status,
        inquiryId: registration.inquiryId,
        message: 'પેમેન્ટ હજી મળ્યું નથી. જો તમારા ખાતામાંથી રકમ કપાઈ ગઈ હોય તો નીચે તમારો 12-અંકનો UTR / UPI Ref નંબર દાખલ કરીને "Confirm & Get Pass" પર ક્લિક કરો.'
      });
    }

    // 3. Strict Replay & Double-Spend Guard: Check if transactionId was already consumed
    const txId = String(matchingTx.transactionId || matchingTx.unitId || matchingTx.utr || cleanUtr).trim();
    const finalAmount = Number(matchingTx.amount) / 100;
    const paymentTimestamp = new Date(matchingTx?.transactionDate || Date.now());

    // Strict Amount Guard
    if (finalAmount < expectedAmount) {
      return res.status(400).json({
        error: `Paid amount (₹${finalAmount}) is less than the required ticket amount (₹${expectedAmount}). Payment cannot be approved.`,
        code: 'PAYMENT_AMOUNT_INSUFFICIENT'
      });
    }

    // 4. Finalize Approved Registration
    await finalizeApprovedPhonePeRegistration({
      registration,
      matchingTx,
      txId,
      finalAmount,
      paymentTimestamp,
      cleanUtr,
      trigger: 'phonepe_payment_verified'
    });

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
 * Processes Real-Time Webhook Callbacks from TrueUPI / PhonePe
 * When PhonePe sends a push notification, TrueUPI POSTs to this webhook.
 */
export async function handlePhonePeWebhook(req, res) {
  try {
    // Optional secret verification if configured in .env
    if (env.PHONEPE_WEBHOOK_SECRET) {
      const incomingSecret = req.headers['x-webhook-secret'] ||
        req.headers['x-trueupi-secret'] ||
        req.headers['authorization']?.replace(/^Bearer\s+/i, '') ||
        req.query.secret;
      if (incomingSecret && incomingSecret !== env.PHONEPE_WEBHOOK_SECRET) {
        return res.status(401).json({ ok: false, error: 'Unauthorized webhook request.' });
      }
    }

    const payload = req.body || {};
    const { event, data } = payload;

    if (event !== 'phonepe.notification' || data?.type !== 'transaction.received') {
      return res.status(200).json({ ok: true, ignored: true, message: 'Event ignored: not a transaction.received event.' });
    }

    const txId = String(data.transactionId || '').trim();
    if (!txId) {
      return res.status(400).json({ ok: false, error: 'transactionId is missing in webhook payload.' });
    }

    const amountRupees = Number(data.amountRupees || (data.amount ? Number(data.amount) : 0));
    const rawMessage = String(data.message || '');
    const txTimestamp = new Date(data.timestamp || Date.now());

    // 1. Strict Idempotency Check: Was this transaction already captured?
    const [octExisting, priExisting] = await Promise.all([
      getOct25Database().Payment.findOne({ paymentId: txId }).lean().catch(() => null),
      Payment.findOne({ paymentId: txId }).lean().catch(() => null)
    ]);
    const existingPmt = octExisting || priExisting;

    if (existingPmt) {
      return res.status(200).json({
        ok: true,
        idempotent: true,
        message: 'Payment already processed and recorded.',
        inquiryId: existingPmt.inquiryId
      });
    }

    // 2. Identify Target Registration
    let targetRegistration = null;

    // Strategy A: Check if note/message contains an explicit inquiry ID (e.g. EKDL-...)
    const inquiryMatch = rawMessage.match(/\b((?:EKDL|EDKL|CPL)-[A-Z0-9-]+)\b/i);
    if (inquiryMatch) {
      const cleanInquiryId = inquiryMatch[1].toUpperCase();
      targetRegistration = await getOct25Database().Registration.findOne({
        inquiryId: cleanInquiryId,
        isDeleted: { $ne: true }
      }) || await Registration.findOne({
        inquiryId: cleanInquiryId,
        isDeleted: { $ne: true }
      });
    }

    // Strategy B: Match pending 25 Oct Mega Seminar registration by exact expected amount
    if (!targetRegistration) {
      const windowStart = new Date(txTimestamp.getTime() - 60 * 60 * 1000); // within last 1 hour
      const candidateRegs = await getOct25Database().Registration.find({
        status: { $in: ['pending', 'draft'] },
        isDeleted: { $ne: true },
        createdAt: { $gte: windowStart }
      }).sort({ createdAt: -1 }).limit(10);

      const exactAmountMatches = candidateRegs.filter((reg) => {
        const expected = Number(reg.payment?.amount || reg.zonePrice || 0);
        return expected === amountRupees;
      });

      if (exactAmountMatches.length === 1) {
        targetRegistration = exactAmountMatches[0];
      }
    }

    // If still no registration found, record unmatched payment for audit
    if (!targetRegistration) {
      const octDb = getOct25Database();
      await octDb.Payment.findOneAndUpdate(
        { paymentId: txId },
        {
          paymentId: txId,
          orderId: txId,
          inquiryId: 'UNMATCHED',
          eventId: 'prog-25oct-mega-seminar-2026',
          amount: amountRupees,
          currency: 'INR',
          status: 'captured',
          method: 'upi',
          provider: 'phonepe',
          rawResponse: payload,
          capturedAt: txTimestamp
        },
        { upsert: true, returnDocument: 'after' }
      );

      return res.status(200).json({
        ok: true,
        unmatched: true,
        message: 'Payment received and recorded into ledger, awaiting attendee association.'
      });
    }

    // 3. Amount Guard
    const expectedAmount = Number(targetRegistration.payment?.amount || targetRegistration.zonePrice || 0);
    if (amountRupees < expectedAmount) {
      return res.status(200).json({
        ok: false,
        insufficientAmount: true,
        message: `Paid amount (₹${amountRupees}) is less than required (₹${expectedAmount}).`
      });
    }

    // 4. Finalize Approved Registration
    await finalizeApprovedPhonePeRegistration({
      registration: targetRegistration,
      matchingTx: {
        ...data,
        amount: Math.round(amountRupees * 100),
        transactionDate: txTimestamp
      },
      txId,
      finalAmount: amountRupees,
      paymentTimestamp: txTimestamp,
      cleanUtr: txId,
      trigger: 'phonepe_webhook_notification'
    });

    return res.status(200).json({
      ok: true,
      inquiryId: targetRegistration.inquiryId,
      status: 'approved',
      message: 'Payment successfully captured via TrueUPI webhook.'
    });
  } catch (err) {
    console.error('[PhonePe Controller] Error in webhook processing:', err);
    return res.status(500).json({ ok: false, error: err.message || 'Internal webhook error' });
  }
}

/**
 * Super Admin Diagnostic Endpoint for TrueUPI / PhonePe Gateway
 */
export async function getPhonePeDiagnostics(req, res) {
  try {
    let merchantsResult = null;
    let storesResult = null;
    let connectivityNotice = null;

    try {
      merchantsResult = await phonePeService.fetchMerchants();
    } catch (mErr) {
      connectivityNotice = mErr.message;
    }

    try {
      storesResult = await phonePeService.fetchStores();
    } catch {}

    return res.json({
      ok: true,
      baseUrl: phonePeService.baseUrl,
      apiKeyMasked: phonePeService.apiKey ? `${phonePeService.apiKey.slice(0, 8)}...` : 'NONE',
      phone: phonePeService.phone,
      merchantId: phonePeService.merchantId,
      storeId: phonePeService.storeId,
      vpa: phonePeService.vpa,
      merchantName: phonePeService.merchantName,
      merchants: merchantsResult?.merchants || null,
      stores: storesResult?.stores || null,
      connectivityNotice
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}

/**
 * Direct Status Verification Endpoint (POST /api/payments/phonepe/status)
 */
export async function checkPhonePeStatus(req, res) {
  try {
    const { transactionId, phoneNumber } = req.body || {};
    if (!transactionId) {
      return res.status(400).json({ ok: false, error: 'transactionId is required.' });
    }
    const result = await phonePeService.fetchTransactionStatus({ transactionId, phoneNumber });
    return res.json({ ok: true, data: result });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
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

/**
 * Validates promo code before submission (e.g. directly on registration form)
 */
export async function validatePromo(req, res) {
  try {
    const { code, baseAmount, eventId, zoneId } = req.body;
    const result = await promoService.validatePromoCode({ code, baseAmount, eventId, zoneId });
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message || 'Invalid promo code.' });
  }
}

