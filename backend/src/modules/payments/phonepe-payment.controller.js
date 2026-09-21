import { phonePeService } from '../../integrations/phonepe/phonepe.service.js';
import { promoService } from './promo.service.js';
import { Registration } from '../../models/Registration.js';
import { Payment } from '../../models/Payment.js';
import { PromoCode } from '../../models/PromoCode.js';
import { Event } from '../../models/Event.js';
import { eventService } from '../events/event.service.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { communicationSchedulerService } from '../../services/communicationScheduler.service.js';
import { sendUtilityTemplate } from '../../integrations/whatsapp/whatsapp.service.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';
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
      qrImageUrl: '/images/oct25_payment_qr.jpeg?v=2',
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

    // 2. Query PhonePe transactions via ppp.net.in with enhanced multi-app & UTR matching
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

    // Strict UTR Verification: If attendee submitted a manual UTR, it MUST be confirmed in the bank ledger
    if (cleanUtr) {
      if (!matchingTx) {
        return res.status(400).json({
          success: false,
          isPaid: false,
          error: 'આ 12-અંકનો UTR / UPI Ref નંબર અમારા બેંક રેકોર્ડમાં મળ્યો નથી. કૃપા કરીને ખાતરી કરો કે પેમેન્ટ સફળ થયું છે અને તમારી Google Pay / PhonePe એપની રસીદમાંથી સાચો 12-અંકનો UTR નંબર દાખલ કરો.',
          message: 'No matching transaction found for this UTR in bank records. Please verify the 12-digit UTR from your payment receipt.',
          code: 'UTR_NOT_FOUND'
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
    const { Payment: TargetPmtModel } = resolveModelsForEvent(registration.programId);
    const txId = String(matchingTx.transactionId || matchingTx.unitId || matchingTx.utr || cleanUtr).trim();
    const finalAmount = Number(matchingTx.amount) / 100;
    const paymentTimestamp = new Date(matchingTx?.transactionDate || Date.now());

    // Strict Amount Guard: Prevent ticket approval if paid amount is less than required price
    if (finalAmount < expectedAmount) {
      return res.status(400).json({
        error: `Paid amount (₹${finalAmount}) is less than the required ticket amount (₹${expectedAmount}). Payment cannot be approved.`,
        code: 'PAYMENT_AMOUNT_INSUFFICIENT'
      });
    }

    const existingPayment = await TargetPmtModel.findOne({ paymentId: txId });
    if (existingPayment && existingPayment.inquiryId !== registration.inquiryId) {
      return res.status(400).json({
        error: 'This payment transaction was already claimed by another registration.',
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
        amount: finalAmount,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        provider: 'phonepe',
        rawResponse: matchingTx,
        capturedAt: paymentTimestamp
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
    if (cleanUtr) {
      registration.payment.utr = cleanUtr;
    }
    registration.payment.paidAt = paymentTimestamp;
    registration.payment.attempts = (registration.payment.attempts || 0) + 1;

    await registration.save();

    // 6. Increment Promo Code Used Count if promo was applied (both databases)
    if (registration.promoCode?.code) {
      await promoService.recordPromoUsage(registration.promoCode.code);
    }

    // 7. Increment Event Capacity & Zone Booked Counters
    const { Event: TargetEvtModel } = resolveModelsForEvent(registration.programId);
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

    // 8. Issue Asymmetric Cryptographic Pass
    try {
      await qrPassService.ensurePass(registration, event);
    } catch (passErr) {
      console.warn(`[PhonePe Controller] Pass issuance notice for ${registration.inquiryId}:`, passErr.message);
    }

    // 9. Schedule Future Lifecycle (48h invitation, 24h reminder, feedback)
    try {
      await communicationSchedulerService.scheduleRegistrationLifecycle(registration, event);
    } catch (schedErr) {
      console.warn(`[PhonePe Controller] Lifecycle scheduler notice for ${registration.inquiryId}:`, schedErr.message);
    }

    // 10. WhatsApp Payment Confirmation & Pass Notification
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
          trigger: 'phonepe_payment_verified'
        });
      }
    } catch (waErr) {
      console.warn(`[PhonePe Controller] WhatsApp confirmation notice for ${registration.inquiryId}:`, waErr.message);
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
