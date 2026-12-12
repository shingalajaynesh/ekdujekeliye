import crypto from 'crypto';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { Registration } from '../../models/Registration.js';
import { Event } from '../../models/Event.js';
import { Payment } from '../../models/Payment.js';
import { Pass } from '../../models/Pass.js';
import { ScanRecord } from '../../models/ScanRecord.js';
import { ScannerStation } from '../../models/ScannerStation.js';
import { VipLink } from '../../models/VipLink.js';
import { invalidateLiveAttendanceStatsCache } from '../scanner/scanner.controller.js';
import { MediaArchive } from '../../models/MediaArchive.js';
import { eventService } from '../events/event.service.js';
import { getNextSequence } from '../../models/Counter.js';
import { storageService } from '../../services/storage.service.js';
import { r2Provider } from '../../integrations/r2/r2.provider.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { invitationCardService } from '../../services/invitationCard.service.js';
import { transferNotificationService } from '../../services/transferNotification.service.js';
import { communicationSchedulerService } from '../../services/communicationScheduler.service.js';
import { mediaService } from '../media/media.service.js';
import { warmRegistrationMediaCache, invalidateRegistrationMediaCache } from '../media/media.controller.js';
import { resolveModelsForEvent, getOct25Database, resolveEventInquiryPrefix, LEAD_INQUIRY_ID_REGEX } from '../../db/megaEventDb.js';
import { sendUtilityTemplate } from '../../integrations/whatsapp/whatsapp.service.js';
import { formatToDDMMYYYY } from '../../utils/dateFormat.js';
import { paymentService } from '../payments/payment.service.js';
import { phonePeService } from '../../integrations/phonepe/phonepe.service.js';
import { getRazorpayInstance } from '../../integrations/razorpay/razorpay.service.js';
import { isEventAllowedForUser } from '../../middleware/auth.js';
import { recordAuditLog } from '../../services/auditLog.service.js';
import { VIP_FALSE_FILTER, VIP_TRUE_FILTER } from '../vip/vipFilter.helper.js';

// High-speed In-Memory Query Cache for Admin Registrations List (8s TTL to deduplicate polling without persisting stale data)
const submissionsQueryCache = new Map();
const SUBMISSIONS_CACHE_TTL_MS = 8 * 1000; // 8s TTL for deduplication and background sync

export function clearSubmissionsCache() {
  submissionsQueryCache.clear();
}

export const approveRegistration = async (req, res) => {
  const { inquiryId } = req.params;
  const { utr } = req.body || {};
  try {
    let sub = await Registration.findOne({ inquiryId });
    if (!sub) {
      try {
        sub = await getOct25Database().Registration.findOne({ inquiryId });
      } catch (err) {
        console.warn(`[approveRegistration] Oct25 lookup notice for ${inquiryId}:`, err.message);
      }
    }
    if (!sub) return res.status(404).json({ error: 'Registration not found.' });
    if (!isEventAllowedForUser(req.user, sub.programId)) {
      return res.status(403).json({ error: 'Access Denied: You are not assigned to this registration event.' });
    }

    const userRole = req.user?.role || 'STAFF';
    const isSuperAdmin = userRole === 'SUPER_ADMIN';
    const isAlreadyPaid = (sub.payment?.status === 'captured' && (sub.payment?.razorpayPaymentId || sub.payment?.utr)) || sub.isVip;

    const { Event: TargetEvtModel, Payment: TargetPmtModel } = resolveModelsForEvent(sub.programId);
    const event = await TargetEvtModel.findOne({
      $or: [{ id: sub.programId }, { slug: sub.programId }, { date: sub.programDate }]
    }) || await eventService.getEventBySlug(sub.programId) || await Event.findOne({
      $or: [{ id: sub.programId }, { slug: sub.programId }, { date: sub.programDate }]
    }).lean();

    // Step-1 leads have no category yet; they must register/choose a tier before any approval.
    if (sub.status === 'inquiry' && !sub.zoneId && LEAD_INQUIRY_ID_REGEX.test(sub.inquiryId || '')) {
      return res.status(400).json({
        error: 'This is an inquiry lead without a ticket category. The couple must choose a category and register before approval.',
        code: 'LEAD_CATEGORY_REQUIRED'
      });
    }

    const finalAmount = sub.isVip ? 0 : (sub.payment?.amount || sub.zonePrice || (event?.price || 1500));

    // Zone capacity guard for approving registrations
    if (sub.status !== 'approved' && sub.zoneId && event?.zones && Array.isArray(event.zones)) {
      const targetZone = event.zones.find((z) => z.id === sub.zoneId);
      if (targetZone && targetZone.capacity > 0) {
        const cleanZoneName = (targetZone.name || '').replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
        const RegModelToUse = resolveModelsForEvent(event).Registration;
        const currentZoneBooked = await RegModelToUse.countDocuments({
          status: 'approved',
          isDeleted: { $ne: true },
          $and: [
            {
              $or: [
                { programId: { $in: [event.id, event.slug, event.date, sub.programId].filter(Boolean) } },
                ...(event.date ? [{ programDate: event.date }] : [])
              ]
            },
            {
              $or: [
                { zoneId: targetZone.id },
                { zoneName: new RegExp(cleanZoneName, 'i') }
              ]
            }
          ]
        });

        if (currentZoneBooked >= targetZone.capacity && !req.body?.forceOverride) {
          return res.status(400).json({
            error: `Capacity exceeded: Zone "${targetZone.name}" is already at full capacity (${currentZoneBooked}/${targetZone.capacity}). Registration cannot be approved into a full zone.`,
            code: 'ZONE_CAPACITY_EXCEEDED',
            currentCount: currentZoneBooked,
            capacity: targetZone.capacity
          });
        }
      }
    }

    // Validate and check duplicate UTR if provided
    let cleanUtr = utr ? String(utr).trim().toUpperCase() : null;
    let verifiedGateway = null;
    let verificationMethod = 'manual';

    if (cleanUtr) {
      const isValidUtr = /^[A-Z0-9]{10,22}$/i.test(cleanUtr);
      if (!isValidUtr) {
        return res.status(400).json({
          error: 'Invalid UTR format. Please enter a valid 10-22 character UPI reference number.',
          code: 'INVALID_UTR_FORMAT'
        });
      }

      // Replay & double-spending guard across both databases and central ledger
      const [priClaimed, octClaimed, pmtClaimed] = await Promise.all([
        Registration.findOne({ 'payment.utr': cleanUtr, inquiryId: { $ne: inquiryId } }).select('inquiryId').lean().catch(() => null),
        getOct25Database().Registration.findOne({ 'payment.utr': cleanUtr, inquiryId: { $ne: inquiryId } }).select('inquiryId').lean().catch(() => null),
        TargetPmtModel.findOne({
          $or: [{ paymentId: cleanUtr }, { utr: cleanUtr }, { 'rawResponse.utr': cleanUtr }],
          inquiryId: { $ne: inquiryId },
          status: 'captured'
        }).select('inquiryId').lean().catch(() => null)
      ]);

      if (priClaimed || octClaimed || pmtClaimed) {
        const otherId = priClaimed?.inquiryId || octClaimed?.inquiryId || pmtClaimed?.inquiryId;
        return res.status(400).json({
          error: `This UTR (${cleanUtr}) has already been claimed by registration ${otherId}. Duplicate approval is blocked.`,
          code: 'UTR_ALREADY_CLAIMED'
        });
      }

      // Authoritative Verification against Gateways & Bank Records
      // 1. Check PhonePe / TrueUPI
      try {
        const phonePeMatch = await phonePeService.findMatchingTransaction({
          inquiryId: sub.inquiryId,
          expectedAmount: finalAmount,
          utr: cleanUtr
        });
        if (phonePeMatch && !phonePeMatch.insufficientAmount) {
          verifiedGateway = 'phonepe';
          verificationMethod = 'phonepe_gateway';
        }
      } catch (err) {
        console.warn(`[approveRegistration] PhonePe verification lookup notice for ${cleanUtr}:`, err.message);
      }

      // 2. Check Razorpay (if pay_ or order payments match)
      if (!verifiedGateway) {
        try {
          const rzp = getRazorpayInstance(event);
          if (cleanUtr.startsWith('PAY_')) {
            const p = await rzp.payments.fetch(cleanUtr.toLowerCase()).catch(() => null);
            if (p && p.status === 'captured') {
              verifiedGateway = 'razorpay';
              verificationMethod = 'razorpay_direct';
            }
          } else if (sub.payment?.razorpayOrderId) {
            const orderPayments = await rzp.orders.fetchPayments(sub.payment.razorpayOrderId).catch(() => null);
            if (orderPayments && Array.isArray(orderPayments.items)) {
              const matched = orderPayments.items.find(p =>
                p.status === 'captured' && (
                  p.id?.toUpperCase() === cleanUtr ||
                  p.acquirer_data?.rrn?.toUpperCase() === cleanUtr ||
                  p.acquirer_data?.upi_transaction_id?.toUpperCase() === cleanUtr
                )
              );
              if (matched) {
                verifiedGateway = 'razorpay';
                verificationMethod = 'razorpay_order_rrn';
              }
            }
          }
        } catch (err) {
          console.warn(`[approveRegistration] Razorpay verification notice for ${cleanUtr}:`, err.message);
        }
      }

      // 3. Check existing captured ledger in DB
      if (!verifiedGateway) {
        const existingPmt = await TargetPmtModel.findOne({
          $or: [{ paymentId: cleanUtr }, { utr: cleanUtr }],
          status: 'captured'
        }).lean().catch(() => null);
        if (existingPmt) {
          verifiedGateway = existingPmt.provider || 'bank_transfer';
          verificationMethod = 'database_ledger';
        }
      }

      // Strict Enforcement: If not verified by any bank or gateway, reject for Staff / Admin
      if (!verifiedGateway && !isSuperAdmin) {
        return res.status(400).json({
          error: `UTR verification failed: Reference number "${cleanUtr}" could not be matched against any bank statement or payment gateway record. Admin and Staff cannot approve unverified UTRs. Please verify with the bank or ask Super Admin to review.`,
          code: 'UTR_NOT_FOUND_IN_GATEWAY'
        });
      }
    } else {
      // No UTR was provided
      if (!isAlreadyPaid && !sub.isVip) {
        if (!isSuperAdmin) {
          return res.status(403).json({
            error: 'Admin and Staff cannot approve unpaid registrations without a valid verified UTR. Only Super Admin has manual override permission.',
            code: 'UTR_REQUIRED'
          });
        }
        verificationMethod = 'super_admin_manual_override';
      }
    }

    sub.status = 'approved';
    const resolvedProvider = verifiedGateway || (cleanUtr ? 'phonepe' : (sub.isVip ? 'manual_invite' : (isSuperAdmin ? 'super_admin_manual' : (sub.payment?.provider || 'manual'))));

    if (!sub.payment) {
      sub.payment = {
        provider: resolvedProvider,
        status: 'captured',
        amount: finalAmount,
        currency: 'INR'
      };
    } else {
      sub.payment.status = 'captured';
      sub.payment.amount = finalAmount;
      sub.payment.provider = resolvedProvider;
      if (sub.isVip) {
        sub.payment.provider = 'manual_invite';
        sub.payment.amount = 0;
      }
    }
    if (cleanUtr) {
      sub.payment.utr = cleanUtr;
      sub.payment.paymentId = cleanUtr;
    }
    sub.payment.paidAt = sub.payment.paidAt || new Date();
    sub.frameExportStatus = 'NOT_EXPORTED';
    sub.frameExportedAt = null;
    if (!sub.finalization) {
      sub.finalization = {
        state: 'COMPLETE',
        passIssued: true,
        completedAt: new Date()
      };
    } else {
      sub.finalization.state = 'COMPLETE';
      sub.finalization.passIssued = true;
      sub.finalization.completedAt = sub.finalization.completedAt || new Date();
    }
    await sub.save();
    clearSubmissionsCache();

    // Increment event zone / bookings capacity
    if (event) {
      if (sub.zoneId && event.hasZones) {
        await TargetEvtModel.updateOne(
          {
            _id: event._id,
            'zones.id': sub.zoneId,
            'zones.bookedInquiryIds': { $ne: sub.inquiryId }
          },
          {
            $inc: { 'zones.$.bookedCouples': 1, bookingsCount: 1 },
            $addToSet: { 'zones.$.bookedInquiryIds': sub.inquiryId }
          }
        ).catch(() => {});
      } else {
        await TargetEvtModel.updateOne(
          {
            _id: event._id,
            bookedInquiryIds: { $ne: sub.inquiryId }
          },
          {
            $inc: { bookingsCount: 1 },
            $addToSet: { bookedInquiryIds: sub.inquiryId }
          }
        ).catch(() => {});
      }
    }

    // Sync central payment ledger
    const pmtId = cleanUtr || sub.payment?.razorpayPaymentId || sub.payment?.utr || `SUPER_MANUAL_${sub.inquiryId}`;
    await TargetPmtModel.updateOne(
      { paymentId: pmtId },
      {
        $set: {
          paymentId: pmtId,
          orderId: sub.payment?.razorpayOrderId || sub.inquiryId,
          inquiryId: sub.inquiryId,
          eventId: sub.programId,
          amount: finalAmount,
          currency: 'INR',
          status: 'captured',
          method: sub.payment?.provider === 'phonepe' ? 'upi' : (sub.isVip ? 'vip' : 'manual'),
          provider: sub.payment?.provider || (sub.isVip ? 'manual_invite' : 'manual'),
          capturedAt: sub.payment?.paidAt || new Date(),
          rawResponse: {
            utr: cleanUtr,
            mode: verificationMethod,
            verifiedAt: new Date(),
            verifiedBy: userRole,
            superAdminOverride: !verifiedGateway && isSuperAdmin
          }
        }
      },
      { upsert: true }
    ).catch(() => {});

    // Ensure asymmetric pass & communication lifecycle are triggered for ANY approved registration (VIP or Normal)
    try {
      if (event) {
        await qrPassService.ensurePass(sub, event);
        if (sub.isVip) {
          await invitationCardService.ensureInvitationCardImage(sub, event);
        }
        await communicationSchedulerService.scheduleRegistrationLifecycle(sub, event);

        // Automatically dispatch official WhatsApp digital pass confirmation to attendee
        if (!sub.isVip) {
          const recipientPhone = sub.phoneNumber || sub.husband?.phone || sub.wife?.phone || sub.husbandMobile || sub.wifeMobile;
          if (recipientPhone) {
            const customerName = `${sub.husbandName || ''} & ${sub.wifeName || ''}`.trim() || 'Respected Couple';
            const eventName = event.name || sub.programName || 'Ek Duje Ke Liye Seminar';
            const eventDate = formatToDDMMYYYY(event.date || sub.programDate) || '25-10-2026';
            const eventTime = event.time || sub.programTime || '8:30 PM';
            const venue = event.venue || 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat';
            sendUtilityTemplate({
              recipientPhone,
              templateKey: 'edkl_payment_confirmed_pass_v1',
              languageCode: 'en_US',
              variables: {
                customerName,
                eventName,
                eventDate,
                eventTime,
                venue,
                registrationId: sub.inquiryId,
                inquiryId: sub.inquiryId
              },
              idempotencyKey: `PAYMENT_CONFIRMED:${sub._id}:${Date.now()}`,
              registrationId: sub._id,
              eventId: sub.programId,
              inquiryId: sub.inquiryId,
              trigger: 'admin_manual_approval'
            }).catch(err => console.warn(`[approveRegistration] WhatsApp confirmation notice for ${sub.inquiryId}:`, err.message));
          }
        }
      }
    } catch (passErr) {
      console.warn(`[approveRegistration] Pass/Card/Lifecycle generation notice for ${inquiryId}:`, passErr.message);
    }

    // Increment approved count on dynamic VIP link if applicable
    if (sub.isVip && sub.vipLinkCode) {
      await VipLink.updateOne(
        { code: sub.vipLinkCode },
        { $inc: { approvedSeats: 1 } }
      ).catch(() => {});
    }

    void recordAuditLog({
      req,
      res,
      category: 'REGISTRATION',
      action: 'REGISTRATION_APPROVED',
      entityType: 'Registration',
      entityId: sub.inquiryId,
      eventId: sub.programId,
      summary: `Approved registration ${sub.inquiryId} (${sub.husbandName || ''} & ${sub.wifeName || ''})${cleanUtr ? ` [UTR: ${cleanUtr}]` : ''}`,
      metadata: {
        inquiryId: sub.inquiryId,
        coupleName: `${sub.husbandName || ''} & ${sub.wifeName || ''} ${sub.surname || ''}`.trim(),
        amount: finalAmount,
        utr: cleanUtr || null,
        verificationMethod,
        provider: resolvedProvider
      }
    });

    res.json({ success: true, message: 'Registration approved successfully.', submission: sub });
  } catch (err) {
    console.error('[approveRegistration Error]:', err);
    res.status(500).json({ error: 'Server error approving registration.' });
  }
};

export const rejectRegistration = async (req, res) => {
  const { inquiryId } = req.params;
  const { reason } = req.body || {};
  try {
    const cleanInquiryId = String(inquiryId || '').trim();
    const searchFilter = {
      $or: [
        { inquiryId: cleanInquiryId.toUpperCase() },
        { inquiryId: cleanInquiryId },
        { inquiryId: new RegExp(`^${cleanInquiryId}$`, 'i') }
      ]
    };

    let isOct25 = false;
    let sub = await Registration.findOne(searchFilter);
    if (!sub) {
      try {
        sub = await getOct25Database().Registration.findOne(searchFilter);
        if (sub) isOct25 = true;
      } catch (octErr) {
        console.warn(`[rejectRegistration] Oct25 lookup notice for ${inquiryId}:`, octErr.message);
      }
    }
    if (!sub) return res.status(404).json({ error: 'Registration not found.' });

    const TargetRegModel = isOct25 ? getOct25Database().Registration : Registration;
    const wasApproved = sub.status === 'approved';

    const updateFields = {
      status: 'rejected',
      rejectionReason: reason || 'Declined by administrator',
      'finalization.state': 'CANCELLED'
    };

    const updated = await TargetRegModel.findOneAndUpdate(
      { _id: sub._id },
      { $set: updateFields },
      { returnDocument: 'after' }
    );

    // If previously approved, safely release booked capacity and cancel issued passes
    if (wasApproved) {
      try {
        const { Event: TargetEvtModel } = resolveModelsForEvent(sub.programId);
        const event = await TargetEvtModel.findOne({
          $or: [{ id: sub.programId }, { slug: sub.programId }, { date: sub.programDate }]
        }).catch(() => null);

        if (event) {
          if (sub.zoneId && event.hasZones) {
            await TargetEvtModel.updateOne(
              {
                _id: event._id,
                'zones.id': sub.zoneId,
                'zones.bookedInquiryIds': sub.inquiryId
              },
              {
                $inc: { 'zones.$.bookedCouples': -1, bookingsCount: -1 },
                $pull: { 'zones.$.bookedInquiryIds': sub.inquiryId, bookedInquiryIds: sub.inquiryId }
              }
            ).catch(() => {});
          } else {
            await TargetEvtModel.updateOne(
              {
                _id: event._id,
                bookedInquiryIds: sub.inquiryId
              },
              {
                $inc: { bookingsCount: -1 },
                $pull: { bookedInquiryIds: sub.inquiryId }
              }
            ).catch(() => {});
          }
        }
      } catch (capErr) {
        console.warn(`[rejectRegistration] Capacity decrement notice for ${sub.inquiryId}:`, capErr.message);
      }

      try {
        await Pass.updateMany(
          { inquiryId: sub.inquiryId, status: { $in: ['ACTIVE', 'USED'] } },
          { $set: { status: 'CANCELLED' } }
        ).catch(() => {});
      } catch (passErr) {
        console.warn(`[rejectRegistration] Pass cancellation notice for ${sub.inquiryId}:`, passErr.message);
      }
    }

    clearSubmissionsCache();
    invalidateRegistrationMediaCache(sub.inquiryId);

    void recordAuditLog({
      req,
      res,
      category: 'REGISTRATION',
      action: 'REGISTRATION_REJECTED',
      entityType: 'Registration',
      entityId: sub.inquiryId,
      eventId: sub.programId,
      summary: `Rejected registration ${sub.inquiryId}${reason ? `: ${reason}` : ''}`,
      metadata: { inquiryId: sub.inquiryId, reason: reason || 'Declined by administrator', wasApproved }
    });

    res.json({ success: true, message: 'Registration rejected.', submission: updated || sub });
  } catch (err) {
    console.error('[rejectRegistration Error]:', err);
    res.status(500).json({ error: err.message || 'Server error rejecting registration.' });
  }
};

export const markAttendance = async (req, res) => {
  const { inquiryId } = req.params;
  const { attendance, attended } = req.body || {};
  try {
    const cleanInquiryId = String(inquiryId || '').trim();
    const searchFilter = {
      $or: [
        { inquiryId: cleanInquiryId.toUpperCase() },
        { inquiryId: cleanInquiryId },
        { inquiryId: new RegExp(`^${cleanInquiryId}$`, 'i') }
      ]
    };

    let isOct25 = false;
    let sub = await Registration.findOne(searchFilter);
    if (!sub) {
      try {
        sub = await getOct25Database().Registration.findOne(searchFilter);
        if (sub) isOct25 = true;
      } catch {}
    }
    if (!sub) return res.status(404).json({ error: 'Registration not found.' });

    const TargetRegModel = isOct25 ? getOct25Database().Registration : Registration;
    const resolvedAttendance = attendance || (attended !== undefined ? (attended ? 'present' : 'absent') : 'present');
    const markedAt = new Date();

    const updated = await TargetRegModel.findOneAndUpdate(
      { _id: sub._id },
      { $set: { attendance: resolvedAttendance, attendanceMarkedAt: markedAt } },
      { returnDocument: 'after' }
    );

    if (resolvedAttendance === 'unmarked') {
      const existingPasses = await Pass.find({ inquiryId: sub.inquiryId, firstScannedAt: { $ne: null } }).lean();
      if (existingPasses.length > 0) {
        const priorAcceptedScans = await ScanRecord.find({
          inquiryId: sub.inquiryId,
          result: 'ACCEPTED',
          stationNumber: { $ne: null }
        }).select('eventId stationNumber').lean();

        await Pass.updateMany(
          { inquiryId: sub.inquiryId },
          {
            $set: { firstScannedAt: null, lastScannedAt: null, scanCount: 0 },
            $unset: { firstScannedBy: '' }
          }
        );
        await ScanRecord.deleteMany({ inquiryId: sub.inquiryId });

        const decrementedStations = new Set();
        for (const p of existingPasses) {
          const stNum = p.firstScannedBy?.stationNumber || priorAcceptedScans.find((s) => s.stationNumber)?.stationNumber;
          if (stNum && p.eventId) {
            const key = `${p.eventId}:${stNum}`;
            if (!decrementedStations.has(key)) {
              decrementedStations.add(key);
              await ScannerStation.updateOne(
                { eventId: p.eventId, stationNumber: Number(stNum), admittedCount: { $gt: 0 } },
                { $inc: { admittedCount: -1 } }
              ).catch(() => {});
            }
          }
        }
      }
    }
    invalidateLiveAttendanceStatsCache(sub.programId);
    clearSubmissionsCache();

    void recordAuditLog({
      req,
      res,
      category: 'SCANNER',
      action: 'REGISTRATION_ATTENDANCE_UPDATED',
      entityType: 'Registration',
      entityId: sub.inquiryId,
      eventId: sub.programId,
      summary: `Marked attendance "${updated?.attendance || resolvedAttendance}" for ${sub.inquiryId}`,
      metadata: { inquiryId: sub.inquiryId, attendance: updated?.attendance || resolvedAttendance }
    });

    res.json({ success: true, attendance: updated?.attendance || resolvedAttendance, markedAt });
  } catch (err) {
    console.error('[markAttendance Error]:', err);
    res.status(500).json({ error: err.message || 'Server error marking attendance.' });
  }
};

export const adminCreateRegistration = async (req, res) => {
  const {
    husbandName,
    wifeName,
    surname,
    phoneNumber,
    husbandEmail,
    wifeMobile,
    wifeEmail,
    anniversaryDate,
    programId,
    zoneId,
    ticketingPlatform,
    externalOrderId,
    externalTicketId,
    status = 'pending',
    paymentStatus = 'pending',
    paymentAmount,
    paymentProvider = 'manual',
    whatsappOptIn = true
  } = req.body;

  if (!husbandName || !wifeName || !surname || !phoneNumber || !programId) {
    return res.status(400).json({
      error: 'Husband name, wife name, surname, phone number, and program slot are required.'
    });
  }

  const cleanPhone = String(phoneNumber).replace(/\D/g, '').slice(-10);
  if (!cleanPhone || cleanPhone.length !== 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }

  const cleanWifePhone = wifeMobile ? String(wifeMobile).replace(/\D/g, '').slice(-10) : null;

  try {
    let program = await eventService.getEventBySlug(programId) || await Event.findOne({
      $or: [{ id: programId }, { slug: programId }, { date: programId }]
    });
    if (!program) {
      try {
        program = await getOct25Database().Event.findOne({
          $or: [{ id: programId }, { slug: programId }, { date: programId }]
        });
      } catch {}
    }
    if (!program) return res.status(404).json({ error: 'Selected event program not found.' });

    const progIdentifiers = [program.id, program.slug, program.date].filter(Boolean);
    const eventFilter = {
      $or: [
        { programId: { $in: progIdentifiers } },
        ...(program.date ? [{ programDate: program.date }] : [])
      ]
    };

    const { Registration: RegModel } = resolveModelsForEvent(program);

    // Duplicate phone check for the same event date
    const existing = await RegModel.findOne({
      phoneNumber: { $in: [cleanPhone, `91${cleanPhone}`, `+91${cleanPhone}`] },
      ...eventFilter,
      status: { $ne: 'rejected' },
      inquiryId: { $not: LEAD_INQUIRY_ID_REGEX }, // Step-1 leads never block this flow
      isDeleted: { $ne: true }
    });

    if (existing) {
      return res.status(400).json({
        error: `This mobile number is already registered for this event date (${existing.inquiryId}).`
      });
    }

    // Resolve Seating Tier dynamically from event config (only fall back to Oct-25 tiers on Mega Event)
    const isOct25Mega = Boolean(program?.isMegaEvent || program?.id === 'prog-25oct-mega-seminar-2026');
    const allZones = [
      ...((program?.seatingZones && Array.isArray(program.seatingZones)) ? program.seatingZones : []),
      ...((program?.zones && Array.isArray(program.zones)) ? program.zones : []),
      ...(isOct25Mega ? [
        { id: 'zone-forever-love', name: 'Forever Love', price: 4999, gate: 'Gate C1 - C2' },
        { id: 'zone-beloved', name: 'Beloved', price: 3499, gate: 'Gate C1 - C2' },
        { id: 'zone-pure-love', name: 'Pure Love', price: 2999, gate: 'Gate C1 - C2' },
        { id: 'zone-warm-hug', name: 'Warm Hug', price: 1499, gate: 'Gate C / Gate D' },
        { id: 'zone-heartbeat', name: 'Heartbeat', price: 999, gate: 'Gate C / Gate D' },
        { id: 'zone-vvip-guest', name: 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)', price: 0, gate: 'Gate B' }
      ] : [])
    ];

    let selectedZone = null;
    if (zoneId) {
      selectedZone = allZones.find(z => z.id === zoneId || z.name?.toLowerCase() === String(zoneId).toLowerCase());
    }

    const cleanCanonicalZoneName = (name, zId) => {
      const zid = (zId || '').toLowerCase();
      if (zid === 'zone-forever-love' || name?.includes('Forever Love')) return 'Forever Love';
      if (zid === 'zone-beloved' || name?.includes('Beloved')) return 'Beloved';
      if (zid === 'zone-pure-love' || name?.includes('Pure Love')) return 'Pure Love';
      if (zid === 'zone-warm-hug' || name?.includes('Warm Hug')) return 'Warm Hug';
      if (zid === 'zone-heartbeat' || name?.includes('Heartbeat')) return 'Heartbeat';
      if (zid === 'zone-vvip-guest' || name?.includes('Special VVIP Guest')) return 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)';
      return (name || '').replace(/\s*\([^)]*\)/g, '').trim() || name;
    };

    const eventPrefix = resolveEventInquiryPrefix(program);
    let inquiryId = '';
    if (program.isMegaEvent || program.hasZones || selectedZone) {
      const resolveTierPrefix = () => {
        const zid = (selectedZone?.id || zoneId || '').toLowerCase();
        if (zid.includes('vvip')) return 'VVIP';
        if (zid.includes('forever-love') || selectedZone?.price >= 4999) return 'FL';
        if (zid.includes('beloved') || selectedZone?.price >= 3499) return 'BL';
        if (zid.includes('pure-love') || selectedZone?.price === 2999) return 'PL';
        if (zid.includes('warm-hug') || selectedZone?.price === 1499) return 'WH';
        if (zid.includes('heartbeat') || (isOct25Mega && selectedZone?.price === 999)) return 'HB';
        if (selectedZone?.name) {
          return String(selectedZone.name).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'GN';
        }
        return 'GN';
      };

      const tierCode = resolveTierPrefix();
      const counterKey = `inquiryNumber_${program.id}_${tierCode}`;
      const padLength = tierCode === 'VVIP' ? 2 : (tierCode === 'HB' ? 4 : 3);

      for (let attempt = 0; attempt < 50; attempt++) {
        const counterVal = await getNextSequence(counterKey);
        const candidateId = `${eventPrefix}-${tierCode}-${String(counterVal).padStart(padLength, '0')}`;
        const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
        if (!exists) {
          inquiryId = candidateId;
          break;
        }
      }
    } else {
      const counterKey = program.sequenceNumber ? `inquiryNumber_${program.id}` : 'inquiryNumber';

      for (let attempt = 0; attempt < 50; attempt++) {
        const counterVal = await getNextSequence(counterKey);
        const candidateId = program.sequenceNumber
          ? `${eventPrefix}-${String(counterVal).padStart(2, '0')}`
          : `CPL-${counterVal}`;

        const exists = await RegModel.findOne({ inquiryId: candidateId }).select('_id').lean();
        if (!exists) {
          inquiryId = candidateId;
          break;
        }
      }
    }

    if (!inquiryId) {
      const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
      inquiryId = `${eventPrefix}-${rand}`;
    }

    let couplePhotoUrl = '/sample_couple.png';
    let r2MediaData = null;
    const couplePhotoFile = req.files && req.files['couplePhoto'] ? req.files['couplePhoto'][0] : null;

    if (couplePhotoFile && couplePhotoFile.buffer) {
      try {
        const opaqueMediaId = crypto.randomBytes(16).toString('hex');
        const eventKey = program.sequenceNumber ? `EK${String(program.sequenceNumber).padStart(2, '0')}` : (inquiryId.split('-')[0] || 'EK06');
        const baseKey = `prod/events/${eventKey}/registrations/${inquiryId}/couple/${opaqueMediaId}`;
        const thumbKey = `${baseKey}/thumb.webp`;
        const normalKey = `${baseKey}/normal.webp`;
        const largeKey = `${baseKey}/large.webp`;

        const [thumbBuf, normBuf, largeBuf] = await Promise.all([
          sharp(couplePhotoFile.buffer).rotate().resize(240, null, { withoutEnlargement: true }).webp({ quality: 80, effort: 4 }).toBuffer(),
          sharp(couplePhotoFile.buffer).rotate().resize(720, null, { withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toBuffer(),
          sharp(couplePhotoFile.buffer).rotate().resize(1200, null, { withoutEnlargement: true }).webp({ quality: 85, effort: 4 }).toBuffer()
        ]);

        await Promise.all([
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: thumbKey, body: thumbBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' }),
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: normalKey, body: normBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' }),
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: largeKey, body: largeBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' })
        ]);

        r2MediaData = {
          status: 'R2_PRIMARY',
          bucket: r2Provider.privateBucket,
          isPrivate: true,
          key: normalKey,
          thumbKey,
          normalKey,
          largeKey,
          verifiedAt: new Date()
        };
        couplePhotoUrl = `/api/media/${inquiryId}/couple-photo?preset=normal`;
      } catch (uploadErr) {
        console.error(`[AdminCreateRegistration] Direct private R2 upload failed for ${inquiryId}:`, uploadErr.message);
      }
    }

    const isPartner = ticketingPlatform === 'tickevent' || ticketingPlatform === 'fastticket' || ticketingPlatform === 'fastigo' || ticketingPlatform === 'hisurat';
    const resolvedProvider = isPartner ? ticketingPlatform : (paymentProvider || 'manual');
    const isPaid = isPartner || paymentStatus === 'captured' || status === 'approved';
    const finalStatus = isPaid ? 'approved' : (status === 'rejected' ? 'rejected' : 'pending');
    const finalPaymentStatus = isPaid ? 'captured' : 'pending';
    const amount = Number(paymentAmount) || (selectedZone?.price !== undefined ? selectedZone.price : (program.price !== undefined ? Number(program.price) : 1500));

    const cleanHusband = husbandName.trim();
    const cleanWife = wifeName.trim();
    const cleanSurname = surname.trim();

    const sub = new RegModel({
      inquiryId,
      customerToken: crypto.randomBytes(16).toString('hex'),
      husbandName: cleanHusband,
      wifeName: cleanWife,
      surname: cleanSurname,
      phoneNumber: cleanPhone,
      husband: {
        name: cleanHusband,
        phone: cleanPhone,
        mobile: cleanPhone,
        email: husbandEmail ? String(husbandEmail).trim().toLowerCase() : null
      },
      wife: {
        name: cleanWife,
        phone: cleanWifePhone,
        mobile: cleanWifePhone,
        email: wifeEmail ? String(wifeEmail).trim().toLowerCase() : null
      },
      anniversaryDate: anniversaryDate ? String(anniversaryDate).trim() : null,
      primaryContact: 'husband',
      whatsappOptIn: Boolean(whatsappOptIn !== false),
      whatsappOptInAt: new Date(),
      whatsappConsentSource: isPartner ? `${ticketingPlatform}_import` : 'admin_direct',
      whatsappMarketingOptIn: false,
      whatsappOptOutAt: null,
      whatsappOptOutReason: '',
      isVip: Boolean(req.body?.isVip === true || resolvedProvider === 'manual_invite'),
      zoneId: selectedZone?.id || null,
      zoneName: selectedZone ? cleanCanonicalZoneName(selectedZone.name, selectedZone.id) : null,
      zonePrice: selectedZone?.price !== undefined ? selectedZone.price : null,
      gate: selectedZone?.gate ? String(selectedZone.gate).trim() : null,
      programId: program.id,
      programName: program.name,
      programDate: program.date,
      programTime: program.time || '8:30 PM',
      venue: program.venue,
      venueAddress: program.venueAddress,
      couplePhoto: couplePhotoFile ? couplePhotoUrl : null,
      paymentScreenshot: null,
      mediaProvider: r2MediaData ? 'R2' : 'CLOUDINARY',
      ...(r2MediaData ? { r2Media: r2MediaData } : {}),
      status: finalStatus,
      ticketingPlatform: isPartner ? ticketingPlatform : null,
      externalOrderId: externalOrderId ? String(externalOrderId).trim() : null,
      externalTicketId: externalTicketId ? String(externalTicketId).trim() : null,
      payment: {
        provider: resolvedProvider,
        status: finalPaymentStatus,
        amount,
        currency: 'INR',
        orderId: externalOrderId ? String(externalOrderId).trim() : undefined,
        paymentId: externalTicketId ? String(externalTicketId).trim() : undefined,
        attempts: 1,
        paidAt: isPaid ? new Date() : null,
        createdAt: new Date()
      },
      attendance: 'unmarked',
      frameExportStatus: 'NOT_EXPORTED',
      transferHistory: []
    });

    await sub.save();

    // Mirror to primary registration collection if separate
    if (RegModel !== Registration) {
      await Registration.findOneAndUpdate(
        { inquiryId: sub.inquiryId },
        { $set: sub.toObject ? sub.toObject() : { ...sub } },
        { upsert: true, new: true }
      ).catch(() => {});
    }

    clearSubmissionsCache();

    // If marked paid/captured, ensure digital pass is issued and schedule communication lifecycle
    if (isPaid) {
      try {
        await qrPassService.ensurePass(sub, program);
        await communicationSchedulerService.scheduleRegistrationLifecycle(sub, program);
      } catch (schErr) {
        console.warn(`[AdminCreateRegistration] Pass/Scheduling notice for ${inquiryId}:`, schErr.message);
      }
    }

    const paymentUrl = `https://www.ekdujekeliye.in/payment/${inquiryId}`;

    void recordAuditLog({
      req,
      res,
      category: 'REGISTRATION',
      action: 'REGISTRATION_ADMIN_CREATED',
      entityType: 'Registration',
      entityId: sub.inquiryId,
      eventId: sub.programId,
      summary: `Created manual registration ${sub.inquiryId} for ${sub.husbandName || ''} & ${sub.wifeName || ''}`,
      metadata: {
        inquiryId: sub.inquiryId,
        programId: sub.programId,
        status: sub.status,
        paymentStatus: sub.payment?.status,
        amount: sub.payment?.amount
      }
    });

    res.status(201).json({
      success: true,
      message: 'Registration created successfully.',
      data: sub,
      inquiryId: sub.inquiryId,
      paymentUrl
    });
  } catch (err) {
    console.error('[AdminCreateRegistration] Error creating registration:', err);
    res.status(500).json({ error: err.message || 'Error creating registration.' });
  }
};

/**
 * Build a targeted MongoDB filter for Admin/Staff registration search.
 * Routes inputs to indexed fast-paths (phone, email, token/inquiryId, payment/UTR)
 * and clean multi-word name matching without duplicate regex scans.
 */
function buildRegistrationSearchFilter(rawInput) {
  const rawSearch = String(rawInput || '').trim();
  if (!rawSearch) return null;

  const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escaped = escapeRegex(rawSearch);
  const searchOr = [];

  const digitsOnly = rawSearch.replace(/\D/g, '');
  const isPhoneLike = digitsOnly.length >= 4 && /^[\d\s+\-()]+$/.test(rawSearch);
  const isExactPhone = digitsOnly.length === 10 || (digitsOnly.length === 12 && digitsOnly.startsWith('91'));
  const isEmailSearch = rawSearch.includes('@') || /^[^\s@]+\.[a-z]{2,}$/i.test(rawSearch);
  const isRazorpayId = /^(pay_|order_)/i.test(rawSearch);
  const isUtr = /^\d{10,22}$/.test(rawSearch);
  const isTokenOrInquiryId =
    /^(EK\d*|OCT25|EDKL|CPL|IP-|INQ-|VIP|SP-|FS-)/i.test(rawSearch) ||
    (/^[A-Z0-9_-]*-[A-Z0-9_-]+$/i.test(rawSearch) && !isPhoneLike && !isEmailSearch);

  // 1. Phone number path (10-digit exact index lookup or 4+ digit partial/suffix match)
  if (isPhoneLike) {
    const clean10 = digitsOnly.slice(-10);
    if (isExactPhone && clean10.length === 10) {
      const phoneCandidates = [clean10, `91${clean10}`, `+91${clean10}`];
      searchOr.push(
        { phoneNumber: { $in: phoneCandidates } },
        { 'husband.phone': { $in: phoneCandidates } },
        { 'wife.phone': { $in: phoneCandidates } },
        { 'husband.normalizedPhone': { $in: phoneCandidates } },
        { 'wife.normalizedPhone': { $in: phoneCandidates } },
        { 'partner1.phone': { $in: phoneCandidates } },
        { 'partner2.phone': { $in: phoneCandidates } }
      );
    } else {
      const phoneRegex = new RegExp(escapeRegex(digitsOnly));
      searchOr.push(
        { phoneNumber: phoneRegex },
        { 'husband.phone': phoneRegex },
        { 'wife.phone': phoneRegex },
        { 'partner1.phone': phoneRegex },
        { 'partner2.phone': phoneRegex }
      );
    }
  }

  // 2. Email path (unanchored case-insensitive so partial username or domain matches)
  if (isEmailSearch) {
    const emailRegex = new RegExp(escapeRegex(rawSearch.toLowerCase()), 'i');
    searchOr.push(
      { email: emailRegex },
      { 'husband.email': emailRegex },
      { 'wife.email': emailRegex },
      { 'husband.normalizedEmail': emailRegex },
      { 'wife.normalizedEmail': emailRegex },
      { 'partner1.email': emailRegex },
      { 'partner2.email': emailRegex }
    );
  }

  // 3. Token / Inquiry ID path (handles EK09-*, EK10-*, OCT25-*, EDKL-*, CPL-*, tokenNumber, customerToken)
  const upperSearch = rawSearch.toUpperCase();
  if (isTokenOrInquiryId) {
    const idRegex = /^(EK\d+|OCT25|EDKL|CPL|IP-|INQ-|VIP|SP-|FS-)/i.test(rawSearch)
      ? new RegExp(`^${escaped}`, 'i')
      : new RegExp(escaped, 'i');
    searchOr.push(
      { inquiryId: upperSearch },
      { inquiryId: idRegex },
      { previousInquiryId: upperSearch },
      { tokenNumber: upperSearch },
      { tokenNumber: idRegex },
      { customerToken: rawSearch },
      { 'upgradeHistory.oldInquiryId': upperSearch },
      { 'upgradeHistory.newInquiryId': upperSearch }
    );
  }

  // 4. Payment / UTR path
  if (isRazorpayId || isUtr) {
    searchOr.push(
      { 'payment.paymentId': upperSearch },
      { 'payment.razorpayPaymentId': rawSearch },
      { 'payment.razorpayOrderId': rawSearch },
      { 'payment.utr': rawSearch }
    );
  }

  // 5. Generic short code (Team 100 referral, Promo code, or numeric tokenNumber)
  if (/^[A-Z0-9_-]{3,20}$/i.test(rawSearch) && !isExactPhone && !isTokenOrInquiryId && !isRazorpayId && !isEmailSearch) {
    searchOr.push(
      { inquiryId: upperSearch },
      { tokenNumber: upperSearch },
      { customerToken: rawSearch },
      { team100ReferralCode: upperSearch },
      { 'promoCode.code': upperSearch },
      { 'payment.utr': upperSearch }
    );
  }

  // 6. Attendee Names & Surname (avoid redundant duplicate prefix+unanchored regexes; support multi-word queries across husband/wife/surname)
  const hasLetters = /[a-zA-Z\u0A80-\u0AFF]/.test(rawSearch);
  if (hasLetters && !isEmailSearch && !isTokenOrInquiryId && !isRazorpayId) {
    const words = rawSearch.split(/\s+/).filter(Boolean).slice(0, 4);
    if (words.length >= 2) {
      const wordConditions = words.map((w) => {
        const wRegex = new RegExp(escapeRegex(w), 'i');
        return {
          $or: [
            { husbandName: wRegex },
            { wifeName: wRegex },
            { surname: wRegex },
            { 'husband.name': wRegex },
            { 'wife.name': wRegex }
          ]
        };
      });
      searchOr.push({ $and: wordConditions });
    } else {
      const nameRegex = new RegExp(escaped, 'i');
      searchOr.push(
        { husbandName: nameRegex },
        { wifeName: nameRegex },
        { surname: nameRegex },
        { 'husband.name': nameRegex },
        { 'wife.name': nameRegex },
        { team100MemberName: nameRegex }
      );
    }
  }

  return searchOr.length > 0 ? { $or: searchOr } : null;
}

export const getSubmissionsList = async (req, res) => {
  try {
    const userRole = req.user?.role || 'ANON';
    const { programId, status, attendance, paymentStatus, isVip, search, sortBy = 'createdAt', sortOrder = 'desc', page = 1, limit = 50, frameExportStatus, tier, zone, photo, dateRange, startDate, endDate, view } = req.query;
    const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 10000);
    const safePage = Math.max(1, Number(page) || 1);
    const tierFilter = tier || zone;
    const normalizedSearch = search ? String(search).trim().toLowerCase() : '';

    // Fast In-Memory Cache Check (< 1ms) - bypass if cache-buster _t is present
    const isCacheBusted = Boolean(req.query._t);
    const ambassador = req.query.ambassador;
    const userEventScope = req.user?.role === 'SUPER_ADMIN'
      ? 'SUPER_ALL'
      : `${req.user?.eventAccessMode || 'ALL'}:${(req.user?.assignedEvents || []).join(',')}`;
    const cacheKey = JSON.stringify({ userRole, userEventScope, programId, status, attendance, paymentStatus, isVip, ambassador, search: normalizedSearch, sortBy, sortOrder, frameExportStatus, tier: tierFilter, photo, dateRange, startDate, endDate, view, page: safePage, limit: safeLimit });
  const now = Date.now();
  const cached = !isCacheBusted ? submissionsQueryCache.get(cacheKey) : null;
  if (cached && now < cached.expiry) {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    return res.json(cached.data);
  }
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');

  // Role Boundary Scoping: Staff only sees assigned events; Event Admin only sees visible events
  let staffEvents = null;
  let hasStaffMegaEvent = false;
  let hasStaffPrimaryEvent = false;

  if (userRole === 'STAFF') {
    const [primStaffEvents, octStaffEvents] = await Promise.all([
      Event.find({ visibleToStaff: true })
        .select('id slug date isMegaEvent targetDatabase')
        .lean(),
      getOct25Database().Event.find({ visibleToStaff: true })
        .select('id slug date isMegaEvent targetDatabase')
        .lean().catch(() => [])
    ]);
    const merged = [...primStaffEvents, ...octStaffEvents];
    const seen = new Set();
    staffEvents = merged.filter(e => {
      const id = e.id || e.slug || e._id;
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return isEventAllowedForUser(req.user, e);
    });

    // If staff has NO assigned events, they cannot view ANY registrations
    if (!staffEvents || staffEvents.length === 0) {
      return res.json({
        success: true,
        submissions: [],
        totalSubmissions: 0,
        total: 0,
        currentPage: safePage,
        page: safePage,
        totalPages: 1
      });
    }

    hasStaffMegaEvent = staffEvents.some(
      (e) => e.isMegaEvent || e.id === 'prog-25oct-mega-seminar-2026' || e.slug === 'couple-seminar-25-october-2026' || (e.targetDatabase && e.targetDatabase !== 'primary' && e.targetDatabase !== 'default')
    );
    hasStaffPrimaryEvent = staffEvents.some(
      (e) => !e.isMegaEvent && e.id !== 'prog-25oct-mega-seminar-2026' && e.slug !== 'couple-seminar-25-october-2026' && (!e.targetDatabase || e.targetDatabase === 'primary' || e.targetDatabase === 'default')
    );

    if (programId && programId !== 'all') {
      const isAllowed = staffEvents.some(
        (e) => e.id === programId || e.slug === programId || e.date === programId
      );
      if (!isAllowed) {
        return res.json({
          success: true,
          submissions: [],
          totalSubmissions: 0,
          total: 0,
          currentPage: safePage,
          page: safePage,
          totalPages: 1
        });
      }
    }
  }

  let adminScopedEvents = null;
  if (userRole === 'EVENT_ADMIN') {
    const [hiddenEvents, allVisibleEvents] = await Promise.all([
      Event.find({ visibleToAdmin: false }).select('id slug date').lean(),
      req.user?.eventAccessMode === 'SELECTED'
        ? Event.find({ visibleToAdmin: { $ne: false } }).select('id slug date isMegaEvent targetDatabase').lean()
        : Promise.resolve([])
    ]);

    if (req.user?.eventAccessMode === 'SELECTED') {
      adminScopedEvents = allVisibleEvents.filter((e) => isEventAllowedForUser(req.user, e));
      if (adminScopedEvents.length === 0) {
        return res.json({
          success: true,
          submissions: [],
          totalSubmissions: 0,
          total: 0,
          currentPage: safePage,
          page: safePage,
          totalPages: 1
        });
      }
      if (programId && programId !== 'all') {
        const isAllowed = adminScopedEvents.some(
          (e) => e.id === programId || e.slug === programId || e.date === programId
        );
        if (!isAllowed) {
          return res.json({
            success: true,
            submissions: [],
            totalSubmissions: 0,
            total: 0,
            currentPage: safePage,
            page: safePage,
            totalPages: 1
          });
        }
      }
    }

    if (hiddenEvents && hiddenEvents.length > 0) {
      if (programId && programId !== 'all') {
        const isHidden = hiddenEvents.some(
          (e) => e.id === programId || e.slug === programId || e.date === programId
        );
        if (isHidden) {
          return res.json({
            success: true,
            submissions: [],
            totalSubmissions: 0,
            total: 0,
            currentPage: safePage,
            page: safePage,
            totalPages: 1
          });
        }
      }
    }
  }

  const andConditions = [
    { isDeleted: { $ne: true } }
  ];

  if (userRole === 'STAFF' && (!programId || programId === 'all') && staffEvents) {
    const allowedIds = staffEvents.flatMap((e) => [e.id, e.slug, e.date].filter(Boolean));
    andConditions.push({
      $or: [
        { programId: { $in: allowedIds } },
        { programDate: { $in: staffEvents.map((e) => e.date).filter(Boolean) } }
      ]
    });
  }

  if (userRole === 'EVENT_ADMIN' && (!programId || programId === 'all')) {
    if (adminScopedEvents) {
      const allowedIds = adminScopedEvents.flatMap((e) => [e.id, e.slug, e.date].filter(Boolean));
      andConditions.push({
        $or: [
          { programId: { $in: allowedIds } },
          { programDate: { $in: adminScopedEvents.map((e) => e.date).filter(Boolean) } }
        ]
      });
    } else {
      const hiddenEvents = await Event.find({ visibleToAdmin: false })
        .select('id slug date')
        .lean();
      if (hiddenEvents && hiddenEvents.length > 0) {
        const hiddenIds = hiddenEvents.flatMap((e) => [e.id, e.slug, e.date].filter(Boolean));
        andConditions.push({
          programId: { $nin: hiddenIds }
        });
      }
    }
  }

  if (isVip === 'true') {
    andConditions.push(VIP_TRUE_FILTER);
  } else if (isVip === 'false') {
    andConditions.push(VIP_FALSE_FILTER);
  } else if (isVip === 'team100') {
    andConditions.push({
      $or: [
        { team100MemberId: { $exists: true, $ne: null } },
        { team100ReferralCode: { $exists: true, $ne: null } },
        { team100MemberName: { $exists: true, $ne: null } },
        { 'payment.provider': 'manual' }
      ]
    });
  }

  if (ambassador) {
    const amb = String(ambassador).trim();
    const ambOr = [
      { team100MemberName: { $regex: amb, $options: 'i' } },
      { team100ReferralCode: { $regex: amb, $options: 'i' } },
      { 'promoCode.code': { $regex: amb, $options: 'i' } }
    ];
    if (mongoose.Types.ObjectId.isValid(amb)) {
      ambOr.unshift({ team100MemberId: amb });
    }
    andConditions.push({ $or: ambOr });
  }

  let eventObj = null;
  if (programId && programId !== 'all') {
    eventObj = await eventService.getEventBySlug(programId) || await Event.findOne(
      { $or: [{ id: programId }, { slug: programId }, { date: programId }] },
      'id slug date isDateFinal status isMegaEvent targetDatabase'
    ).lean();

    const isTbdFilter = Boolean(
      programId.toLowerCase() === 'tbd' ||
      programId.toLowerCase() === 'tba' ||
      (eventObj && (eventObj.isDateFinal === false || eventObj.status === 'date_tba' || eventObj.date === 'TBD' || eventObj.date === 'TBA'))
    );

    const matchedIds = [programId];
    if (eventObj) {
      if (eventObj.id && !matchedIds.includes(eventObj.id)) matchedIds.push(eventObj.id);
      if (eventObj.slug && !matchedIds.includes(eventObj.slug)) matchedIds.push(eventObj.slug);
    }
    if (isTbdFilter) {
      ['TBD', 'TBA', 'tbd', 'tba'].forEach((id) => {
        if (!matchedIds.includes(id)) matchedIds.push(id);
      });
    }

    andConditions.push({
      $or: [
        { programId: { $in: matchedIds } },
        ...(eventObj?.date ? [{ programDate: eventObj.date }] : []),
        ...(isTbdFilter ? [{ programDate: { $in: ['TBD', 'TBA', 'tbd', 'tba'] } }] : [])
      ]
    });
  }

  if (status && status !== 'all') {
    andConditions.push({ status });
  }

  if (paymentStatus && paymentStatus !== 'all') {
    if (paymentStatus === 'paid' || paymentStatus === 'captured') {
      andConditions.push({
        $or: [
          { 'payment.status': 'captured' },
          { status: 'approved' }
        ]
      });
    } else if (paymentStatus === 'pending') {
      andConditions.push({
        'payment.status': { $in: ['pending', null, undefined] },
        status: { $ne: 'approved' }
      });
    } else if (paymentStatus === 'failed') {
      andConditions.push({ 'payment.status': 'failed' });
    }
  }

  if (attendance && attendance !== 'all') {
    if (attendance === 'unmarked') {
      andConditions.push({
        $or: [{ attendance: 'unmarked' }, { attendance: { $exists: false } }, { attendance: null }]
      });
    } else {
      andConditions.push({ attendance });
    }
  }

  if (search) {
    const searchFilter = buildRegistrationSearchFilter(search);
    if (searchFilter) {
      andConditions.push(searchFilter);
    }
  }

  if (frameExportStatus && frameExportStatus !== 'all') {
    if (frameExportStatus === 'NOT_EXPORTED') {
      andConditions.push({
        $or: [
          { frameExportStatus: 'NOT_EXPORTED' },
          { frameExportStatus: { $exists: false } },
          { frameExportStatus: null },
          { frameExportStatus: 'MODIFIED', frameExportedAt: null },
          { frameExportStatus: 'MODIFIED', frameExportedAt: { $exists: false } }
        ]
      });
    } else if (frameExportStatus === 'EXPORTED') {
      andConditions.push({
        $or: [
          { frameExportStatus: 'EXPORTED' },
          { frameExportStatus: 'MODIFIED', frameExportedAt: { $ne: null, $exists: true } }
        ]
      });
    } else if (frameExportStatus === 'MODIFIED') {
      andConditions.push({
        $or: [
          { frameAdjusted: true },
          { frameExportStatus: 'MODIFIED' }
        ]
      });
    } else {
      andConditions.push({ frameExportStatus });
    }
  }

  if (tierFilter && tierFilter !== 'all') {
    if (tierFilter.toLowerCase() === 'general') {
      andConditions.push({
        $or: [
          { zoneName: { $in: ['General', 'general', null] } },
          { zoneName: { $exists: false } },
          { zoneId: { $in: ['General', 'general', null] } },
          { zoneId: { $exists: false } }
        ]
      });
    } else {
      const escapedTier = tierFilter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      andConditions.push({
        $or: [
          { zoneName: tierFilter },
          { zoneName: { $regex: new RegExp(`^${escapedTier}$`, 'i') } },
          { zoneId: tierFilter }
        ]
      });
    }
  }

  if (photo && photo !== 'all') {
    if (photo === 'missing') {
      andConditions.push({
        $or: [
          { couplePhoto: null },
          { couplePhoto: '' },
          { couplePhoto: '/sample_couple.png' },
          { couplePhoto: { $regex: 'sample_couple', $options: 'i' } }
        ]
      });
    } else if (photo === 'uploaded') {
      andConditions.push({
        couplePhoto: {
          $exists: true,
          $ne: null,
          $nin: ['', '/sample_couple.png'],
          $not: /sample_couple/i
        }
      });
    }
  }

  if (startDate || endDate || (dateRange && dateRange !== 'all')) {
    let dateCondition = {};
    const now = new Date();
    const istToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
    const startOfToday = new Date(`${istToday}T00:00:00+05:30`);
    const endOfToday = new Date(`${istToday}T23:59:59.999+05:30`);

    if (dateRange === 'today') {
      dateCondition = { $gte: startOfToday, $lte: endOfToday };
    } else if (dateRange === 'yesterday') {
      const yesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
      const istYesterday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(yesterday);
      const startOfYesterday = new Date(`${istYesterday}T00:00:00+05:30`);
      const endOfYesterday = new Date(`${istYesterday}T23:59:59.999+05:30`);
      dateCondition = { $gte: startOfYesterday, $lte: endOfYesterday };
    } else if (dateRange === '7d' || dateRange === 'last_7_days') {
      const past7 = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);
      const istPast7 = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(past7);
      dateCondition = { $gte: new Date(`${istPast7}T00:00:00+05:30`), $lte: endOfToday };
    } else if (dateRange === '30d' || dateRange === 'last_30_days') {
      const past30 = new Date(startOfToday.getTime() - 29 * 24 * 60 * 60 * 1000);
      const istPast30 = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(past30);
      dateCondition = { $gte: new Date(`${istPast30}T00:00:00+05:30`), $lte: endOfToday };
    } else if (dateRange === 'this_month') {
      const [year, month] = istToday.split('-');
      const startOfMonth = new Date(`${year}-${month}-01T00:00:00+05:30`);
      dateCondition = { $gte: startOfMonth, $lte: endOfToday };
    } else if (startDate || endDate) {
      if (startDate) {
        const sDate = String(startDate).split('T')[0];
        dateCondition.$gte = new Date(`${sDate}T00:00:00+05:30`);
      }
      if (endDate) {
        const eDate = String(endDate).split('T')[0];
        dateCondition.$lte = new Date(`${eDate}T23:59:59.999+05:30`);
      }
    }
    if (Object.keys(dateCondition).length > 0) {
      if (status === 'approved' || paymentStatus === 'paid' || paymentStatus === 'captured') {
        andConditions.push({
          $or: [
            { createdAt: dateCondition },
            { 'payment.paidAt': dateCondition }
          ]
        });
      } else {
        andConditions.push({ createdAt: dateCondition });
      }
    }
  }

  const query = andConditions.length === 1 ? andConditions[0] : { $and: andConditions };

  const skip = (safePage - 1) * safeLimit;
    const sortField = sortBy === 'inquiryId' ? 'inquiryId' : 'createdAt';
    const sortDirection = sortOrder === 'asc' ? 1 : -1;

    const isMega = Boolean(
      programId === 'prog-25oct-mega-seminar-2026' ||
      programId === 'couple-seminar-25-october-2026' ||
      (eventObj && (
        eventObj.isMegaEvent ||
        eventObj.id === 'prog-25oct-mega-seminar-2026' ||
        eventObj.slug === 'couple-seminar-25-october-2026' ||
        (eventObj.targetDatabase && eventObj.targetDatabase !== 'primary' && eventObj.targetDatabase !== 'default')
      ))
    );

    let submissions = [];
    let total = 0;
    const isFrameReviewView = view === 'frame_review';
    const selectProjection = isFrameReviewView
      ? 'inquiryId husbandName wifeName surname husband wife phoneNumber status isVip vipCategory freeSeatLinkCode freeSeatLinkId freeSeatType team100MemberId team100MemberName team100ReferralCode zoneId zoneName zonePrice ticketTier tierCode gate couplePhoto photoThumbnailUrl r2Media mediaProvider mediaArchive cloudinaryPublicId photoZoom photoOffsetX photoOffsetY photoRotate frameExportStatus frameExportedAt frameExportBatch frameAdjusted frameAdjustedAt programId programName programDate amount payment.status payment.amount payment.provider createdAt updatedAt'
      : '-paymentScreenshot';

    if (isMega) {
      const TargetReg = resolveModelsForEvent(eventObj || programId).Registration;
      [submissions, total] = await Promise.all([
        TargetReg.find(query)
          .sort({ [sortField]: sortDirection })
          .skip(skip)
          .limit(safeLimit)
          .select(selectProjection)
          .lean(),
        TargetReg.countDocuments(query)
      ]);
    } else if (programId && programId !== 'all') {
      [submissions, total] = await Promise.all([
        Registration.find(query)
          .sort({ [sortField]: sortDirection })
          .skip(skip)
          .limit(safeLimit)
          .select(selectProjection)
          .lean(),
        Registration.countDocuments(query)
      ]);
    } else {
      // Global query ('all' or omitted): aggregate across primary and dedicated databases based on role boundaries
      const shouldQueryOct25 = userRole !== 'STAFF' || hasStaffMegaEvent;
      const shouldQueryPrimary = userRole !== 'STAFF' || hasStaffPrimaryEvent;

      const oct25Reg = shouldQueryOct25 ? getOct25Database().Registration : null;
      const [primaryCount, oct25Count] = await Promise.all([
        shouldQueryPrimary ? Registration.countDocuments(query) : 0,
        oct25Reg ? oct25Reg.countDocuments(query).catch(() => 0) : 0
      ]);
      total = primaryCount + oct25Count;

      if (oct25Count === 0 && shouldQueryPrimary) {
        submissions = await Registration.find(query)
          .sort({ [sortField]: sortDirection })
          .skip(skip)
          .limit(safeLimit)
          .select(selectProjection)
          .lean();
      } else if (!shouldQueryPrimary && oct25Reg) {
        submissions = await oct25Reg.find(query)
          .sort({ [sortField]: sortDirection })
          .skip(skip)
          .limit(safeLimit)
          .select(selectProjection)
          .lean();
      } else if (oct25Count > 0 && shouldQueryPrimary) {
        const fetchLimit = skip + safeLimit;
        const [primaryItems, oct25Items] = await Promise.all([
          Registration.find(query)
            .sort({ [sortField]: sortDirection })
            .limit(fetchLimit)
            .select(selectProjection)
            .lean(),
          oct25Reg.find(query)
            .sort({ [sortField]: sortDirection })
            .limit(fetchLimit)
            .select(selectProjection)
            .lean()
        ]);

        const combined = [...primaryItems, ...oct25Items];
        combined.sort((a, b) => {
          let valA = a[sortField];
          let valB = b[sortField];
          if (sortField === 'createdAt' || sortField === 'updatedAt') {
            valA = new Date(valA || 0).getTime();
            valB = new Date(valB || 0).getTime();
          } else {
            valA = String(valA || '').toLowerCase();
            valB = String(valB || '').toLowerCase();
          }
          if (valA < valB) return sortDirection === 1 ? -1 : 1;
          if (valA > valB) return sortDirection === 1 ? 1 : -1;
          return 0;
        });

        submissions = combined.slice(skip, skip + safeLimit);
      }
    }

    // Batch resolve media storage status for fast Admin UI rendering
    const inquiryIds = submissions.map((s) => s.inquiryId);
    const programIds = Array.from(new Set(submissions.map((s) => s.programId).filter(Boolean)));

    const eventMap = new Map();
    if (eventObj) {
      if (eventObj.id) eventMap.set(eventObj.id, eventObj);
      if (eventObj.slug) eventMap.set(eventObj.slug, eventObj);
    }
    const missingPids = programIds.filter((pid) => !eventMap.has(pid));

    // Only query external payments for submissions missing payment info (exclude free seat / influencer passes / lean frame review view)
    const neededPaymentInquiryIds = isFrameReviewView
      ? []
      : submissions
          .filter((s) => !s.payment?.utr && !s.payment?.paymentId && !s.freeSeatLinkCode && !s.freeSeatLinkId && !s.freeSeatType && s.payment?.amount !== 0 && s.amount !== 0)
          .map((s) => s.inquiryId);

    const [archives, events, primaryPayments, oct25Payments] = await Promise.all([
      inquiryIds.length > 0 ? MediaArchive.find({
        registrationId: { $in: inquiryIds },
        status: { $in: ['VERIFIED', 'ARCHIVED', 'QUEUED', 'COPYING'] }
      }).select('registrationId status driveFileId filename operationalThumbnailUrl operationalThumbnailPublicId cloudinaryOriginalStatus').lean().catch(() => []) : [],

      missingPids.length > 0 ? Event.find({
        $or: [{ id: { $in: missingPids } }, { slug: { $in: missingPids } }]
      }).select('id slug status date').lean().catch(() => []) : [],

      (!isMega && neededPaymentInquiryIds.length > 0) ? Payment.find({
        inquiryId: { $in: neededPaymentInquiryIds }
      }).select('inquiryId paymentId orderId amount currency status method provider utr capturedAt').lean().catch(() => []) : [],

      ((isMega || !programId || programId === 'all') && neededPaymentInquiryIds.length > 0) ? getOct25Database().Payment.find({
        inquiryId: { $in: neededPaymentInquiryIds }
      }).select('inquiryId paymentId orderId amount currency status method provider utr capturedAt').lean().catch(() => []) : []
    ]);

    const archiveMap = new Map();
    archives.forEach((a) => archiveMap.set(a.registrationId, a));

    const paymentMap = new Map();
    primaryPayments.forEach((p) => {
      if (p.inquiryId) paymentMap.set(p.inquiryId, p);
    });
    oct25Payments.forEach((p) => {
      if (p.inquiryId) paymentMap.set(p.inquiryId, p);
    });

    events.forEach((e) => {
      if (e.id) eventMap.set(e.id, e);
      if (e.slug) eventMap.set(e.slug, e);
    });

    const stillMissingPids = programIds.filter((pid) => !eventMap.has(pid));
    if (stillMissingPids.length > 0 && (isMega || !programId || programId === 'all')) {
      try {
        const octEvents = await getOct25Database().Event.find({
          $or: [{ id: { $in: stillMissingPids } }, { slug: { $in: stillMissingPids } }]
        }).select('id slug status date').lean();
        octEvents.forEach((e) => {
          if (e.id) eventMap.set(e.id, e);
          if (e.slug) eventMap.set(e.slug, e);
        });
      } catch {}
    }

    const enrichedSubmissions = submissions.map((sub) => {
      const archive = archiveMap.get(sub.inquiryId);
      const eventObj = eventMap.get(sub.programId);
      const pmt = paymentMap.get(sub.inquiryId);
      const mediaState = mediaService.resolveRegistrationMediaSync(sub, archive, eventObj);

      const isOldEvent = sub.programDate?.startsWith('2026-08') || sub.inquiryId?.startsWith('EK05') || sub.inquiryId?.startsWith('IP') || sub.inquiryId?.startsWith('EK01') || sub.inquiryId?.startsWith('EK02') || sub.inquiryId?.startsWith('EK03') || sub.inquiryId?.startsWith('EK04');
      const defaultAmount = isOldEvent ? 1000 : 1500;

      let resolvedProvider = sub.payment?.provider;
      let resolvedUtr = sub.payment?.utr;
      let resolvedPaymentId = sub.payment?.paymentId;
      let resolvedRazorpayPaymentId = sub.payment?.razorpayPaymentId;

      if (pmt) {
        if (pmt.provider) {
          resolvedProvider = pmt.provider;
        }
        const phonePeUtr = pmt.utr || (pmt.provider === 'phonepe' && /^\d{10,22}$/.test(String(pmt.paymentId || '')) ? pmt.paymentId : null);
        resolvedUtr = resolvedUtr || pmt.utr || phonePeUtr;
        if (pmt.provider === 'razorpay') {
          resolvedRazorpayPaymentId = resolvedRazorpayPaymentId || pmt.paymentId;
        }
      }

      // Detection fallback: if razorpayPaymentId exists and starts with "pay_", provider is Razorpay
      if (resolvedRazorpayPaymentId && String(resolvedRazorpayPaymentId).startsWith('pay_')) {
        resolvedProvider = 'razorpay';
        resolvedPaymentId = resolvedPaymentId || resolvedRazorpayPaymentId;
      }

      // If UTR is in paymentId (e.g. 10-22 numeric digits for PhonePe/UPI)
      if (!resolvedUtr && resolvedPaymentId && /^\d{10,22}$/.test(String(resolvedPaymentId).trim())) {
        resolvedUtr = String(resolvedPaymentId).trim();
      }

      // Team 100 Cash check: registrations via Team 100 link without online gateway ID are cash collected by the ambassador
      const isTeam100 = Boolean(sub.team100MemberId || sub.team100MemberName || sub.team100ReferralCode);
      const hasOnlineGatewayId = Boolean(
        (resolvedRazorpayPaymentId && String(resolvedRazorpayPaymentId).startsWith('pay_')) ||
        (resolvedPaymentId && String(resolvedPaymentId).startsWith('pay_')) ||
        resolvedUtr
      );

      // Free Seat / Influencer / Complimentary pass check: zero-cost pass should never inherit external statement payments
      const isFreeSeat = Boolean(
        sub.freeSeatLinkCode ||
        sub.freeSeatLinkId ||
        sub.freeSeatType ||
        sub.vipCategory === 'INFLUENCER' ||
        (sub.isVip && (sub.payment?.amount === 0 || sub.amount === 0))
      );

      if (isFreeSeat) {
        resolvedProvider = 'free_complimentary';
        resolvedUtr = null;
        resolvedPaymentId = null;
        resolvedRazorpayPaymentId = null;
      } else if (isTeam100 && !hasOnlineGatewayId) {
        resolvedProvider = 'cash';
      }

      // Default provider fallback
      if (!resolvedProvider) {
        resolvedProvider = isFreeSeat ? 'free_complimentary' : (isTeam100 ? 'cash' : ((sub.status === 'approved' || sub.payment?.status === 'captured') ? 'phonepe' : 'legacy_upi'));
      }

      const paymentObj = sub.payment ? {
        ...sub.payment,
        provider: resolvedProvider,
        amount: isFreeSeat ? 0 : (sub.payment.amount !== undefined ? sub.payment.amount : defaultAmount),
        utr: isFreeSeat ? null : (resolvedUtr || sub.payment.utr),
        paymentId: isFreeSeat ? null : (resolvedPaymentId || sub.payment.paymentId),
        razorpayPaymentId: isFreeSeat ? null : (resolvedRazorpayPaymentId || sub.payment.razorpayPaymentId)
      } : {
        provider: resolvedProvider,
        status: sub.status === 'approved' ? 'captured' : 'pending',
        amount: isFreeSeat ? 0 : defaultAmount,
        currency: 'INR',
        utr: isFreeSeat ? null : resolvedUtr,
        paymentId: isFreeSeat ? null : resolvedPaymentId,
        razorpayPaymentId: isFreeSeat ? null : resolvedRazorpayPaymentId
      };

      return {
        ...sub,
        payment: paymentObj,
        amount: paymentObj.amount,
        ...mediaState
      };
    });

    if (!normalizedSearch) {
      if (safeLimit <= 100) {
        warmRegistrationMediaCache(submissions);
      } else {
        warmRegistrationMediaCache(submissions.slice(0, 30));
      }
    }

    const responsePayload = {
      success: true,
      submissions: enrichedSubmissions,
      totalSubmissions: total,
      total,
      currentPage: safePage,
      page: safePage,
      totalPages: Math.ceil(total / safeLimit) || 1
    };
    if (safeLimit <= 100) {
      responsePayload.data = enrichedSubmissions;
    }

    const firstSubId = submissions[0]?.inquiryId || '';
    const lastSubId = submissions[submissions.length - 1]?.inquiryId || '';
    const etag = `W/"subs-${total}-${safePage}-${safeLimit}-${firstSubId}-${lastSubId}"`;

    if (safeLimit <= 100 || photo === 'uploaded' || isFrameReviewView) {
      submissionsQueryCache.set(cacheKey, {
        data: responsePayload,
        etag,
        expiry: now + SUBMISSIONS_CACHE_TTL_MS
      });

      if (submissionsQueryCache.size > 25) {
        const oldest = submissionsQueryCache.keys().next().value;
        submissionsQueryCache.delete(oldest);
      }
    }

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');

    res.json(responsePayload);

  } catch (err) {
    console.error('[getSubmissionsList Error]:', err);
    res.status(500).json({ error: 'Server error fetching submissions.' });
  }
};

export const getDuplicateSubmissions = async (req, res) => {
  if (req.user?.role === 'STAFF') {
    return res.status(403).json({ error: 'Forbidden: Staff cannot access duplicate registrations analysis.' });
  }
  try {
    const [primarySubs, oct25Subs] = await Promise.all([
      Registration.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 }).lean(),
      getOct25Database().Registration.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 }).lean().catch(() => [])
    ]);
    const allSubs = [...primarySubs, ...oct25Subs];
    
    const phoneMap = new Map();
    const nameMap = new Map();

    allSubs.forEach((sub) => {
      if (sub.phoneNumber) {
        const phone = sub.phoneNumber.trim();
        if (!phoneMap.has(phone)) phoneMap.set(phone, []);
        phoneMap.get(phone).push(sub);
      }

      const nameKey = `${(sub.husbandName || '').trim().toLowerCase()}_${(sub.wifeName || '').trim().toLowerCase()}`;
      if (nameKey.length > 3) {
        if (!nameMap.has(nameKey)) nameMap.set(nameKey, []);
        nameMap.get(nameKey).push(sub);
      }
    });

    const duplicateGroups = [];
    let groupId = 1;

    phoneMap.forEach((subs, phone) => {
      if (subs.length > 1) {
        duplicateGroups.push({
          id: `phone_${groupId++}`,
          type: 'phone',
          label: `Same Phone: ${phone}`,
          submissions: subs
        });
      }
    });

    nameMap.forEach((subs, nameKey) => {
      if (subs.length > 1) {
        const distinctPhones = new Set(subs.map((s) => String(s.phoneNumber || '').replace(/\D/g, '').slice(-10)));
        if (distinctPhones.size > 1) {
          const first = subs[0];
          duplicateGroups.push({
            id: `couple_${groupId++}`,
            type: 'couple',
            label: `Same Couple (${first.husbandName} & ${first.wifeName} ${first.surname || ''}) - Different Phones`,
            submissions: subs
          });
        }
      }
    });

    res.json(duplicateGroups);
  } catch (err) {
    res.status(500).json({ error: 'Server error finding duplicates.' });
  }
};

export const getTrashSubmissions = async (req, res) => {
  if (req.user?.role === 'STAFF') {
    return res.status(403).json({ error: 'Forbidden: Staff cannot access trash bin.' });
  }
  const { page = 1, limit = 10 } = req.query;
  const safeLimit = Math.max(1, Number(limit) || 10);
  const safePage = Math.max(1, Number(page) || 1);

  try {
    const skip = (safePage - 1) * safeLimit;
    const query = { isDeleted: true };
    const [primarySubs, oct25Subs, primaryTotal, oct25Total] = await Promise.all([
      Registration.find(query).sort({ updatedAt: -1 }).skip(skip).limit(safeLimit).lean(),
      getOct25Database().Registration.find(query).sort({ updatedAt: -1 }).skip(skip).limit(safeLimit).lean().catch(() => []),
      Registration.countDocuments(query),
      getOct25Database().Registration.countDocuments(query).catch(() => 0)
    ]);

    const combined = [...primarySubs, ...oct25Subs]
      .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
      .slice(0, safeLimit);
    const total = primaryTotal + oct25Total;

    res.json({
      submissions: combined,
      totalSubmissions: total,
      currentPage: safePage,
      totalPages: Math.ceil(total / safeLimit) || 1
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching trash.' });
  }
};

export const restoreSubmission = async (req, res) => {
  if (req.user?.role === 'STAFF') {
    return res.status(403).json({ error: 'Forbidden: Staff cannot restore submissions.' });
  }
  const { inquiryId } = req.params;
  try {
    let result = await Registration.updateOne({ inquiryId }, { $set: { isDeleted: false } });
    if (!result.matchedCount) {
      try {
        result = await getOct25Database().Registration.updateOne({ inquiryId }, { $set: { isDeleted: false } });
      } catch {}
    }
    clearSubmissionsCache();
    void recordAuditLog({
      req,
      res,
      category: 'REGISTRATION',
      action: 'REGISTRATION_RESTORED',
      entityType: 'Registration',
      entityId: inquiryId,
      summary: `Restored registration ${inquiryId} from trash`
    });
    res.json({ success: true, message: 'Submission restored.' });
  } catch (err) {
    res.status(500).json({ error: 'Server error restoring submission.' });
  }
};

export const permanentDeleteSubmission = async (req, res) => {
  const { inquiryId } = req.params;
  try {
    let result = await Registration.deleteOne({ inquiryId });
    if (!result.deletedCount) {
      try {
        result = await getOct25Database().Registration.deleteOne({ inquiryId });
      } catch {}
    }
    clearSubmissionsCache();
    void recordAuditLog({
      req,
      res,
      category: 'REGISTRATION',
      action: 'REGISTRATION_PURGED',
      entityType: 'Registration',
      entityId: inquiryId,
      summary: `Permanently purged registration ${inquiryId}`
    });
    res.json({ success: true, message: 'Submission permanently deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Server error permanently deleting submission.' });
  }
};

export const softDeleteSubmission = async (req, res) => {
  if (req.user?.role === 'STAFF') {
    return res.status(403).json({ error: 'Forbidden: Staff cannot delete registrations.' });
  }
  const { inquiryId } = req.params;
  try {
    let result = await Registration.updateOne({ inquiryId }, { $set: { isDeleted: true } });
    if (!result.matchedCount) {
      try {
        result = await getOct25Database().Registration.updateOne({ inquiryId }, { $set: { isDeleted: true } });
      } catch {}
    }
    clearSubmissionsCache();
    void recordAuditLog({
      req,
      res,
      category: 'REGISTRATION',
      action: 'REGISTRATION_SOFT_DELETED',
      entityType: 'Registration',
      entityId: inquiryId,
      summary: `Moved registration ${inquiryId} to trash`
    });
    res.json({ success: true, message: 'Submission moved to trash.' });
  } catch (err) {
    res.status(500).json({ error: 'Server error deleting submission.' });
  }
};

export const updateSubmission = async (req, res) => {
  const { inquiryId } = req.params;
  const updateData = { ...req.body };
  try {
    const cleanInquiryId = inquiryId.trim().toUpperCase();
    let isOct25 = cleanInquiryId.startsWith('EKDL-') || cleanInquiryId.startsWith('EK25-');
    let existing = null;
    if (isOct25) {
      try {
        existing = await getOct25Database().Registration.findOne({
          $or: [
            { inquiryId: cleanInquiryId, isDeleted: { $ne: true } },
            { inquiryId: inquiryId.trim(), isDeleted: { $ne: true } },
            { inquiryId: cleanInquiryId }
          ]
        });
      } catch {}
    }

    if (!existing) {
      existing = await Registration.findOne({
        $or: [
          { inquiryId: cleanInquiryId, isDeleted: { $ne: true } },
          { inquiryId: inquiryId.trim(), isDeleted: { $ne: true } },
          { inquiryId: cleanInquiryId }
        ]
      });
      if (!existing && !isOct25) {
        try {
          existing = await getOct25Database().Registration.findOne({
            $or: [
              { inquiryId: cleanInquiryId, isDeleted: { $ne: true } },
              { inquiryId: inquiryId.trim(), isDeleted: { $ne: true } },
              { inquiryId: cleanInquiryId }
            ]
          });
          if (existing) isOct25 = true;
        } catch {}
      }
    }
    if (!existing) return res.status(404).json({ error: 'Submission not found.' });
    if (!isEventAllowedForUser(req.user, existing.programId)) {
      return res.status(403).json({ error: 'Access Denied: You are not assigned to this registration event.' });
    }
    if (existing.programId === 'prog-25oct-mega-seminar-2026' || existing.programDate === '25-10-2026' || existing.inquiryId?.startsWith('EKDL-')) {
      isOct25 = true;
    }

    let isEventTransferred = false;
    let targetEventObj = null;

    if (updateData.programId && updateData.programId !== existing.programId) {
      const eventObj = await eventService.getEventBySlug(updateData.programId) || await Event.findOne({
        $or: [{ id: updateData.programId }, { slug: updateData.programId }, { date: updateData.programId }]
      }).lean();

      if (eventObj) {
        isEventTransferred = true;
        targetEventObj = eventObj;
        const seqPad = String(eventObj.sequenceNumber || 1).padStart(2, '0');
        const counterKey = eventObj.sequenceNumber ? `inquiryNumber_${eventObj.id}` : 'inquiryNumber';
        const nextSeq = await getNextSequence(counterKey);
        const newInquiryId = eventObj.sequenceNumber
          ? `EK${seqPad}-${String(nextSeq).padStart(2, '0')}`
          : `CPL-${nextSeq}`;

        updateData.inquiryId = newInquiryId;
        updateData.previousInquiryId = existing.inquiryId;
        updateData.programId = eventObj.id || updateData.programId;
        updateData.programName = eventObj.name;
        updateData.programDate = eventObj.date;
        updateData.programTime = eventObj.time || '8:30 PM';
        if (eventObj.venue) updateData.venue = eventObj.venue;
        if (eventObj.venueAddress) updateData.venueAddress = eventObj.venueAddress;

        updateData.$push = {
          transferHistory: {
            fromProgramId: existing.programId,
            toProgramId: eventObj.id,
            oldInquiryId: existing.inquiryId,
            newInquiryId: newInquiryId,
            transferredAt: new Date(),
            reason: 'Single edit transfer'
          }
        };

        await Pass.updateMany(
          { inquiryId: existing.inquiryId },
          { $set: { inquiryId: newInquiryId, eventId: eventObj.id } }
        ).catch(() => {});
      }
    }

    // 1. Synchronize couple names to both top-level and nested sub-documents
    if (updateData.husbandName) {
      updateData.husbandName = updateData.husbandName.trim();
      updateData['husband.name'] = updateData.husbandName;
    }
    if (updateData.wifeName) {
      updateData.wifeName = updateData.wifeName.trim();
      updateData['wife.name'] = updateData.wifeName;
    }
    if (updateData.surname) {
      updateData.surname = updateData.surname.trim();
    }

    // 2. Synchronize direct Husband and Wife phone numbers and primary contact
    if (updateData.primaryContact && ['husband', 'wife'].includes(updateData.primaryContact)) {
      updateData.primaryContact = updateData.primaryContact;
    }

    let resolvedHPhone = null;
    let resolvedWPhone = null;

    if (updateData.husbandPhone !== undefined || updateData.husbandMobile !== undefined) {
      const cleanHPhone = String(updateData.husbandPhone || updateData.husbandMobile || '').replace(/\D/g, '').slice(-10);
      if (cleanHPhone) {
        resolvedHPhone = cleanHPhone;
        updateData['husband.phone'] = cleanHPhone;
        updateData['husband.normalizedPhone'] = `+91${cleanHPhone}`;
      }
      delete updateData.husbandPhone;
      delete updateData.husbandMobile;
    }
    if (updateData.wifePhone !== undefined || updateData.wifeMobile !== undefined) {
      const cleanWPhone = String(updateData.wifePhone || updateData.wifeMobile || '').replace(/\D/g, '').slice(-10);
      if (cleanWPhone) {
        resolvedWPhone = cleanWPhone;
        updateData['wife.phone'] = cleanWPhone;
        updateData['wife.normalizedPhone'] = `+91${cleanWPhone}`;
      }
      delete updateData.wifePhone;
      delete updateData.wifeMobile;
    }
    if (updateData.phoneNumber) {
      const cleanPrimary = String(updateData.phoneNumber).replace(/\D/g, '').slice(-10);
      if (cleanPrimary) {
        updateData.phoneNumber = cleanPrimary;
      }
    } else {
      const chosenPrimary = updateData.primaryContact || existing.primaryContact || 'husband';
      if (chosenPrimary === 'wife' && (resolvedWPhone || existing.wife?.phone)) {
        updateData.phoneNumber = resolvedWPhone || existing.wife?.phone;
      } else if (resolvedHPhone || existing.husband?.phone) {
        updateData.phoneNumber = resolvedHPhone || existing.husband?.phone;
      }
    }

    // 3. Robust payment amount and status synchronization
    const parsedAmount = (updateData.paymentAmount !== undefined && updateData.paymentAmount !== null && updateData.paymentAmount !== '')
      ? Number(updateData.paymentAmount)
      : undefined;

    if (updateData.paymentStatus === 'captured' || updateData.status === 'approved') {
      if (!existing.payment) {
        updateData.payment = {
          provider: 'manual',
          status: 'captured',
          amount: parsedAmount !== undefined ? parsedAmount : (existing.payment?.amount || 1500),
          currency: 'INR',
          paidAt: new Date()
        };
      } else {
        updateData['payment.status'] = 'captured';
        if (parsedAmount !== undefined) {
          updateData['payment.amount'] = parsedAmount;
        }
        if (!existing.payment.paidAt) {
          updateData['payment.paidAt'] = new Date();
        }
      }
    } else if (updateData.paymentStatus === 'pending' || updateData.paymentStatus === 'unpaid') {
      if (existing.payment) {
        updateData['payment.status'] = 'created';
        if (parsedAmount !== undefined) {
          updateData['payment.amount'] = parsedAmount;
        }
      }
    } else if (parsedAmount !== undefined) {
      if (existing.payment) {
        updateData['payment.amount'] = parsedAmount;
      }
    }

    if (parsedAmount !== undefined || updateData['payment.status'] !== undefined) {
      try {
        const TargetPaymentModel = isOct25 ? getOct25Database().Payment : Payment;
        const pmtUpdates = {};
        if (parsedAmount !== undefined) pmtUpdates.amount = parsedAmount;
        if (updateData['payment.status'] !== undefined) pmtUpdates.status = updateData['payment.status'];
        await TargetPaymentModel.updateMany(
          { inquiryId: existing.inquiryId },
          { $set: pmtUpdates }
        );
      } catch (pmtErr) {
        console.warn(`[updateSubmission] Payment model sync notice for ${existing.inquiryId}:`, pmtErr.message);
      }
    }

    delete updateData.paymentAmount;
    delete updateData.paymentStatus;

    let newPhotoUploaded = false;
    const couplePhotoFile = req.files && req.files['couplePhoto'] ? req.files['couplePhoto'][0] : null;
    if (couplePhotoFile && couplePhotoFile.buffer) {
      newPhotoUploaded = true;
      try {
        const opaqueMediaId = crypto.randomBytes(16).toString('hex');
        const eventKey = existing.programId?.startsWith('prog-')
          ? (existing.inquiryId.split('-')[0] || 'EK06')
          : (existing.programId || 'EK06');
        const baseKey = `prod/events/${eventKey}/registrations/${existing.inquiryId}/couple/${opaqueMediaId}`;
        const thumbKey = `${baseKey}/thumb.webp`;
        const normalKey = `${baseKey}/normal.webp`;
        const largeKey = `${baseKey}/large.webp`;

        const [thumbBuf, normBuf, largeBuf] = await Promise.all([
          sharp(couplePhotoFile.buffer).rotate().resize(240, null, { withoutEnlargement: true }).webp({ quality: 80, effort: 4 }).toBuffer(),
          sharp(couplePhotoFile.buffer).rotate().resize(720, null, { withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toBuffer(),
          sharp(couplePhotoFile.buffer).rotate().resize(1200, null, { withoutEnlargement: true }).webp({ quality: 85, effort: 4 }).toBuffer()
        ]);

        await Promise.all([
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: thumbKey, body: thumbBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' }),
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: normalKey, body: normBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' }),
          r2Provider.putObject({ bucket: r2Provider.privateBucket, key: largeKey, body: largeBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' })
        ]);

        const publicPhotoUrl = r2Provider.getPublicUrl(normalKey);
        updateData.mediaProvider = 'R2';
        updateData.r2Media = {
          status: 'R2_PRIMARY',
          bucket: r2Provider.privateBucket,
          isPrivate: true,
          key: normalKey,
          thumbKey,
          normalKey,
          largeKey,
          thumbUrl: publicPhotoUrl,
          normalUrl: publicPhotoUrl,
          largeUrl: publicPhotoUrl,
          verifiedAt: new Date()
        };
        updateData.couplePhoto = `/api/media/${existing.inquiryId}/couple-photo?preset=normal`;
        updateData.photoThumbnailUrl = `/api/media/${existing.inquiryId}/couple-photo?preset=thumb`;
        updateData.invitationHash = null;
        updateData.invitationCardUrl = null;
        updateData.frameAdjusted = true;
        updateData.frameAdjustedAt = new Date();
      } catch (uploadErr) {
        console.error(`[updateSubmission] Direct private R2 upload failed for ${existing.inquiryId}, falling back to storage upload:`, uploadErr.message);
        try {
          const base64Data = `data:${couplePhotoFile.mimetype || 'image/jpeg'};base64,${couplePhotoFile.buffer.toString('base64')}`;
          const couplePhotoUrl = await storageService.upload({
            data: base64Data,
            folder: 'couplePhotos',
            filename: `${existing.inquiryId}_couple`
          });
          updateData.couplePhoto = couplePhotoUrl;
          updateData.photoThumbnailUrl = couplePhotoUrl;
          const rawKey = couplePhotoUrl.replace(/^https?:\/\/[^/]+\//, '');
          updateData.mediaProvider = 'R2';
          updateData.r2Media = {
            status: 'R2_PRIMARY',
            bucket: r2Provider.publicBucket,
            isPrivate: false,
            key: rawKey,
            thumbKey: rawKey,
            normalKey: rawKey,
            largeKey: rawKey,
            verifiedAt: new Date()
          };
          updateData.invitationHash = null;
          updateData.invitationCardUrl = null;
          updateData.frameAdjusted = true;
          updateData.frameAdjustedAt = new Date();
        } catch (fallbackErr) {
          console.error(`[updateSubmission] Fallback storage upload failed for ${existing.inquiryId}:`, fallbackErr.message);
        }
      }
    } else if (updateData.couplePhoto && updateData.couplePhoto !== existing.couplePhoto) {
      updateData.frameAdjusted = true;
      updateData.frameAdjustedAt = new Date();
      updateData.invitationHash = null;
      updateData.invitationCardUrl = null;
      if (updateData.couplePhoto.includes('.r2.dev') || updateData.couplePhoto.includes('media.ekdujekeliye.in')) {
        const rawKey = updateData.couplePhoto.replace(/^https?:\/\/[^/]+\//, '');
        updateData.mediaProvider = 'R2';
        updateData.r2Media = {
          status: 'R2_PRIMARY',
          bucket: r2Provider.publicBucket,
          isPrivate: false,
          key: rawKey,
          thumbKey: rawKey,
          normalKey: rawKey,
          largeKey: rawKey,
          verifiedAt: new Date()
        };
      }
    }

    if (updateData.photoZoom !== undefined || updateData.photoOffsetX !== undefined || updateData.photoOffsetY !== undefined || updateData.photoRotate !== undefined || updateData.couplePhoto || newPhotoUploaded) {
      // Preserve existing print status (EXPORTED vs NOT_EXPORTED) when photo framing changes;
      // record adjustment independently via frameAdjusted.
      updateData.frameAdjusted = true;
      updateData.frameAdjustedAt = new Date();
    }

    const mongoUpdate = { $set: updateData };
    if (updateData.$push) {
      mongoUpdate.$push = updateData.$push;
      delete updateData.$push;
    }

    const TargetRegModel = isOct25 ? getOct25Database().Registration : Registration;
    const updated = await TargetRegModel.findOneAndUpdate(
      { _id: existing._id },
      mongoUpdate,
      { returnDocument: 'after' }
    );

    // If TargetRegModel is Oct25, mirror changes to primary Registration if it exists there
    if (TargetRegModel !== Registration) {
      try {
        await Registration.findOneAndUpdate(
          { inquiryId: existing.inquiryId },
          mongoUpdate
        );
      } catch (mirrorErr) {
        console.warn(`[updateSubmission] Notice: primary db mirror failed for ${existing.inquiryId}:`, mirrorErr.message);
      }
    }

    invalidateRegistrationMediaCache(existing.inquiryId);
    if (updated?.inquiryId) {
      invalidateRegistrationMediaCache(updated.inquiryId);
      warmRegistrationMediaCache([updated.toObject ? updated.toObject() : updated]);
    }
    clearSubmissionsCache();

    if (newPhotoUploaded && updated) {
      Promise.resolve().then(async () => {
        try {
          const eventObj = await eventService.getEventBySlug(updated.programId);
          await invitationCardService.ensureInvitationCard(updated, eventObj);
          console.log(`[updateSubmission] Successfully regenerated invitation card for ${updated.inquiryId}`);
        } catch (e) {
          console.warn(`[updateSubmission] Invitation card regen error for ${updated.inquiryId}:`, e.message);
        }
      });
    }

    if (isEventTransferred && updated && targetEventObj) {
      transferNotificationService.processTransfer({
        registrationOrId: updated,
        targetProgramOrId: targetEventObj,
        oldInquiryId: existing.inquiryId,
        newInquiryId: updated.inquiryId,
        source: 'single_transfer'
      }).catch((err) => console.warn('[updateRegistration] Transfer notification error:', err.message));
    } else {
      const becameApproved = (existing.status !== 'approved' && updated.status === 'approved') ||
                             (existing.payment?.status !== 'captured' && updated.payment?.status === 'captured');
      if (becameApproved && updated) {
        Promise.resolve().then(async () => {
          try {
            const eventObj = await eventService.getEventBySlug(updated.programId);
            await qrPassService.ensurePass(updated, eventObj);
            await communicationSchedulerService.scheduleRegistrationLifecycle(updated, eventObj);
          } catch (e) {
            console.warn('[updateRegistration] Auto-ensure pass & lifecycle error:', e.message);
          }
        });
      }
    }

    const rawUpdated = updated?.toObject ? updated.toObject() : updated;
    const mediaState = rawUpdated ? mediaService.resolveRegistrationMediaSync(rawUpdated) : {};
    const finalSubmission = {
      ...rawUpdated,
      amount: rawUpdated?.payment?.amount,
      ...mediaState
    };

    void recordAuditLog({
      req,
      res,
      category: 'REGISTRATION',
      action: isEventTransferred ? 'REGISTRATION_TRANSFERRED' : 'REGISTRATION_UPDATED',
      entityType: 'Registration',
      entityId: finalSubmission.inquiryId || existing.inquiryId,
      eventId: finalSubmission.programId || existing.programId,
      summary: isEventTransferred
        ? `Transferred ${existing.inquiryId} -> ${finalSubmission.inquiryId} (${targetEventObj?.name || finalSubmission.programId})`
        : `Updated registration ${existing.inquiryId} (${finalSubmission.husbandName || ''} & ${finalSubmission.wifeName || ''})`,
      metadata: {
        oldInquiryId: existing.inquiryId,
        newInquiryId: finalSubmission.inquiryId,
        updatedFields: Object.keys(req.body || {}),
        newPhotoUploaded
      }
    });

    res.json({ success: true, submission: finalSubmission });
  } catch (err) {
    console.error('[Registration Controller] Error updating submission:', err);
    res.status(500).json({ error: 'Server error updating submission.' });
  }
};

/**
 * Admin Ticket Tier Upgrade Handlers
 */
export const getAdminUpgradeOptions = async (req, res) => {
  const { inquiryId } = req.params;
  try {
    const result = await paymentService.getUpgradeOptions({ inquiryId });
    return res.json({ success: true, ...result });
  } catch (err) {
    console.error('[getAdminUpgradeOptions] Error:', err);
    return res.status(err.status || 500).json({ error: err.message || 'Failed to fetch upgrade options.' });
  }
};

export const adminUpgradeRegistration = async (req, res) => {
  const { inquiryId } = req.params;
  const { targetZoneId, paymentMode, utr, adminNotes, waiveDelta, forceCapacityOverride } = req.body || {};
  try {
    const result = await paymentService.adminUpgradeTier({
      inquiryId,
      targetZoneId,
      paymentMode,
      utr,
      adminNotes,
      waiveDelta: Boolean(waiveDelta),
      forceCapacityOverride: Boolean(forceCapacityOverride && req.user?.role === 'SUPER_ADMIN'),
      adminUser: req.user
    });

    clearSubmissionsCache();
    invalidateRegistrationMediaCache(inquiryId);

    return res.json(result);
  } catch (err) {
    console.error('[adminUpgradeRegistration] Error:', err);
    return res.status(err.status || 400).json({
      error: err.message || 'Failed to upgrade registration tier.',
      code: err.code
    });
  }
};

export const syncRegistrationTierCode = async (req, res) => {
  const { inquiryId } = req.params;
  try {
    const result = await paymentService.syncTierInquiryId({ inquiryId, adminUser: req.user });
    clearSubmissionsCache();
    invalidateRegistrationMediaCache(inquiryId);
    if (result.newInquiryId) {
      invalidateRegistrationMediaCache(result.newInquiryId);
    }
    return res.json(result);
  } catch (err) {
    console.error('[syncRegistrationTierCode] Error:', err);
    return res.status(err.status || 500).json({ error: err.message || 'Failed to sync registration tier ID.' });
  }
};

