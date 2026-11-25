import mongoose from 'mongoose';
import { MvBooking, BOOKING_STATUSES } from '../../models/MvBooking.js';
import { MvAuditLog } from '../../models/MvAuditLog.js';
import { nextSequence } from '../../models/MvCounter.js';
import {
  recomputeFinancials,
  detectScheduleConflicts,
  inferTimeSlotBucket,
  sanitizeBookingForRole
} from './booking.policy.js';

function getTodayISTDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

async function generateBookingCode(eventDate) {
  const yearSource = /^\d{4}/.test(String(eventDate || ''))
    ? String(eventDate).slice(2, 4)
    : getTodayISTDate().slice(2, 4);
  const seq = await nextSequence(`booking:${yearSource}`);
  return `MV-${yearSource}-${String(seq).padStart(4, '0')}`;
}

export async function listBookings(filters = {}, role = 'OWNER') {
  const query = { isDeleted: false };

  if (filters.status && filters.status !== 'ALL') {
    query.status = filters.status;
  }
  if (filters.paymentStatus && filters.paymentStatus !== 'ALL') {
    query.paymentStatus = filters.paymentStatus;
  }
  if (filters.postStatus && filters.postStatus !== 'ALL') {
    query['ops.postStatus'] = filters.postStatus;
  }
  if (filters.shooterName && filters.shooterName !== 'ALL') {
    query['ops.shooterName'] = { $regex: `^${String(filters.shooterName).trim()}$`, $options: 'i' };
  }
  if (filters.month && /^\d{4}-\d{2}$/.test(filters.month)) {
    query.eventDate = { $regex: `^${filters.month}` };
  } else if (filters.year && /^\d{4}$/.test(filters.year)) {
    query.eventDate = { $regex: `^${filters.year}` };
  }
  if (filters.search && String(filters.search).trim()) {
    const q = String(filters.search).trim();
    const safeRegex = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    query.$or = [
      { bookingCode: safeRegex },
      { city: safeRegex },
      { venue: safeRegex },
      { organizerName: safeRegex },
      { contactPerson: safeRegex },
      { contactPhone: safeRegex },
      { programType: safeRegex },
      { programTitle: safeRegex }
    ];
  }

  const page = Math.max(1, Number(filters.page || 1));
  const limit = Math.min(200, Math.max(1, Number(filters.limit || 50)));
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    MvBooking.find(query)
      .sort({ eventDate: 1, startTime: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MvBooking.countDocuments(query)
  ]);

  return {
    items: items.map(item => sanitizeBookingForRole(item, role)),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
}

export async function getBookingById(id, role = 'OWNER') {
  if (!mongoose.isValidObjectId(id)) return null;
  const doc = await MvBooking.findOne({ _id: id, isDeleted: false }).lean();
  return sanitizeBookingForRole(doc, role);
}

export async function getCalendarMonth(yearMonth, role = 'OWNER') {
  const ym = /^\d{4}-\d{2}$/.test(String(yearMonth || ''))
    ? String(yearMonth)
    : getTodayISTDate().slice(0, 7);

  const [monthBookings, tbdBookings] = await Promise.all([
    MvBooking.find({
      isDeleted: false,
      eventDate: { $regex: `^${ym}` }
    }).sort({ eventDate: 1, startTime: 1, createdAt: 1 }).lean(),
    MvBooking.find({
      isDeleted: false,
      eventDate: 'TBD',
      status: { $nin: ['LOST_CANCELLED', 'COMPLETED'] }
    }).sort({ createdAt: -1 }).limit(40).lean()
  ]);

  const byDate = {};
  for (const item of monthBookings) {
    if (!byDate[item.eventDate]) byDate[item.eventDate] = [];
    byDate[item.eventDate].push(item);
  }

  const days = {};
  for (const [dateKey, list] of Object.entries(byDate)) {
    const activeList = list.filter(b => !['LOST_CANCELLED', 'POSTPONED'].includes(b.status));
    let dayHasOverlap = false;
    let dayHasCityWarning = false;

    const enriched = list.map(b => {
      const check = detectScheduleConflicts(b, activeList);
      if (check.hasHardOverlap) dayHasOverlap = true;
      if (check.hasCityWarning) dayHasCityWarning = true;
      return {
        ...sanitizeBookingForRole(b, role),
        conflictSummary: check
      };
    });

    days[dateKey] = {
      count: list.length,
      activeCount: activeList.length,
      hasHardOverlap: dayHasOverlap,
      hasCityWarning: dayHasCityWarning,
      bookings: enriched
    };
  }

  return {
    month: ym,
    days,
    tbdBookings: tbdBookings.map(b => sanitizeBookingForRole(b, role))
  };
}

export async function checkBookingConflicts(payload) {
  const eventDate = String(payload.eventDate || '').trim();
  if (!eventDate || eventDate === 'TBD') {
    return { hasHardOverlap: false, hasCityWarning: false, conflicts: [] };
  }

  const sameDay = await MvBooking.find({
    isDeleted: false,
    eventDate
  }).lean();

  return detectScheduleConflicts(payload, sameDay);
}

export async function createBooking(payload, actor) {
  const eventDate = payload.isDateFinal === false
    ? 'TBD'
    : (String(payload.eventDate || '').trim() || 'TBD');

  const isDateFinal = eventDate !== 'TBD';
  const isTimeFinal = Boolean(payload.isTimeFinal && String(payload.timeDisplay || payload.startTime || '').trim());
  const timeDisplay = isTimeFinal
    ? String(payload.timeDisplay || payload.startTime || '').trim()
    : (String(payload.timeDisplay || '').trim() || 'Time TBA');

  const status = BOOKING_STATUSES.includes(payload.status) ? payload.status : 'INQUIRY';
  const bookingCode = await generateBookingCode(eventDate);

  const financials = recomputeFinancials({
    agreedRate: payload.agreedRate,
    transportationMode: payload.transportationMode,
    transportationAmount: payload.transportationAmount,
    discountAmount: payload.discountAmount,
    isComplimentary: payload.isComplimentary,
    payments: []
  });

  const doc = await MvBooking.create({
    bookingCode,
    status,
    lostReason: String(payload.lostReason || '').trim(),
    inquirySource: String(payload.inquirySource || 'OFFICE_DESK').trim(),
    inquiryDate: String(payload.inquiryDate || getTodayISTDate()).trim(),
    eventDate,
    isDateFinal,
    startTime: String(payload.startTime || '').trim(),
    endTime: String(payload.endTime || '').trim(),
    timeDisplay,
    isTimeFinal,
    timeSlotBucket: inferTimeSlotBucket(payload.startTime, timeDisplay, isTimeFinal),
    programType: String(payload.programType || 'Other / To Confirm').trim(),
    programTitle: String(payload.programTitle || '').trim(),
    city: String(payload.city || '').trim(),
    state: String(payload.state || 'Gujarat').trim(),
    stateCode: String(payload.stateCode || '24').trim(),
    venue: String(payload.venue || '').trim(),
    venueAddress: String(payload.venueAddress || '').trim(),
    mapUrl: String(payload.mapUrl || '').trim(),
    expectedAudience: Number(payload.expectedAudience || 0),
    organizerName: String(payload.organizerName || '').trim(),
    organizerLogoUrl: String(payload.organizerLogoUrl || '').trim(),
    contactPerson: String(payload.contactPerson || '').trim(),
    contactPhone: String(payload.contactPhone || '').trim(),
    alternatePhone: String(payload.alternatePhone || '').trim(),
    contactEmail: String(payload.contactEmail || '').trim(),
    organizerGstNumber: String(payload.organizerGstNumber || '').trim().toUpperCase(),
    organizerPanNumber: String(payload.organizerPanNumber || '').trim().toUpperCase(),
    billingAddress: String(payload.billingAddress || '').trim(),
    transportationMode: payload.transportationMode || 'INCLUDED',
    hotelScope: payload.hotelScope || 'ORGANIZER_SCOPE',
    isComplimentary: Boolean(payload.isComplimentary),
    preferredBankAccountId: String(payload.preferredBankAccountId || ''),
    ...financials,
    ops: {
      ...(payload.ops || {})
    },
    nextFollowUpDate: String(payload.nextFollowUpDate || '').trim(),
    notes: String(payload.notes || '').trim(),
    createdBy: actor.username,
    updatedBy: actor.username
  });

  await MvAuditLog.create({
    actorId: actor.id,
    actorUsername: actor.username,
    role: actor.role,
    action: 'BOOKING_CREATE',
    entityType: 'MvBooking',
    entityId: String(doc._id),
    details: { bookingCode: doc.bookingCode, eventDate: doc.eventDate, city: doc.city }
  }).catch(() => {});

  return doc.toObject();
}

export async function updateBooking(id, payload, actor) {
  if (!mongoose.isValidObjectId(id)) throw new Error('Invalid booking ID.');
  const booking = await MvBooking.findOne({ _id: id, isDeleted: false });
  if (!booking) throw new Error('Booking not found.');

  // Restricted editing for MEDIA_DESIGN role
  if (actor.role === 'MEDIA_DESIGN') {
    if (payload.ops && typeof payload.ops === 'object') {
      const allowedOps = [
        'postStatus', 'postNotes', 'invitationVideoStatus', 'invitationVideoUrl',
        'soundRiderSent', 'ledRiderSent', 'shooterName', 'backupShooterName',
        'shootStatus', 'editStatus', 'instaPostStatus', 'mediaDeliveryLink'
      ];
      for (const k of allowedOps) {
        if (payload.ops[k] !== undefined) {
          booking.ops[k] = payload.ops[k];
        }
      }
      if (payload.ops.postStatus === 'READY' && !booking.ops.postReadyAt) booking.ops.postReadyAt = new Date();
      if (payload.ops.postStatus === 'SENT' && !booking.ops.postSentAt) booking.ops.postSentAt = new Date();
      if (payload.ops.invitationVideoStatus === 'SENT' && !booking.ops.invitationSentAt) booking.ops.invitationSentAt = new Date();
      if (payload.ops.soundRiderSent === true && !booking.ops.soundRiderSentAt) booking.ops.soundRiderSentAt = new Date();
      if (payload.ops.ledRiderSent === true && !booking.ops.ledRiderSentAt) booking.ops.ledRiderSentAt = new Date();
    }
    booking.updatedBy = actor.username;
    await booking.save();
    return sanitizeBookingForRole(booking.toObject(), actor.role);
  }

  const prevDate = booking.eventDate;
  const prevTime = booking.timeDisplay;

  const directFields = [
    'status', 'lostReason', 'inquirySource', 'inquiryDate',
    'eventDate', 'isDateFinal', 'startTime', 'endTime', 'timeDisplay', 'isTimeFinal',
    'programType', 'programTitle', 'city', 'state', 'stateCode', 'venue', 'venueAddress', 'mapUrl',
    'expectedAudience', 'organizerName', 'organizerLogoUrl',
    'contactPerson', 'contactPhone', 'alternatePhone', 'contactEmail',
    'organizerGstNumber', 'organizerPanNumber', 'billingAddress',
    'agreedRate', 'transportationMode', 'transportationAmount', 'hotelScope',
    'discountAmount', 'isComplimentary', 'preferredBankAccountId', 'nextFollowUpDate', 'notes'
  ];

  for (const field of directFields) {
    if (payload[field] !== undefined) {
      booking[field] = payload[field];
    }
  }

  if (booking.isDateFinal === false || !booking.eventDate) {
    booking.eventDate = 'TBD';
    booking.isDateFinal = false;
  } else {
    booking.isDateFinal = booking.eventDate !== 'TBD';
  }

  booking.timeSlotBucket = inferTimeSlotBucket(booking.startTime, booking.timeDisplay, booking.isTimeFinal);

  if (prevDate !== booking.eventDate || prevTime !== booking.timeDisplay) {
    booking.timeHistory.push({
      previousDate: prevDate,
      previousTime: prevTime,
      newDate: booking.eventDate,
      newTime: booking.timeDisplay,
      reason: String(payload.timeChangeReason || 'Schedule adjusted').trim(),
      changedBy: actor.username,
      changedAt: new Date()
    });
  }

  if (payload.ops && typeof payload.ops === 'object') {
    for (const [k, v] of Object.entries(payload.ops)) {
      if (v !== undefined) booking.ops[k] = v;
    }
    if (payload.ops.postStatus === 'READY' && !booking.ops.postReadyAt) booking.ops.postReadyAt = new Date();
    if (payload.ops.postStatus === 'SENT' && !booking.ops.postSentAt) booking.ops.postSentAt = new Date();
    if (payload.ops.invitationVideoStatus === 'SENT' && !booking.ops.invitationSentAt) booking.ops.invitationSentAt = new Date();
    if (payload.ops.soundRiderSent === true && !booking.ops.soundRiderSentAt) booking.ops.soundRiderSentAt = new Date();
    if (payload.ops.ledRiderSent === true && !booking.ops.ledRiderSentAt) booking.ops.ledRiderSentAt = new Date();
  }

  const financials = recomputeFinancials(booking);
  Object.assign(booking, financials);
  booking.updatedBy = actor.username;

  await booking.save();

  await MvAuditLog.create({
    actorId: actor.id,
    actorUsername: actor.username,
    role: actor.role,
    action: 'BOOKING_UPDATE',
    entityType: 'MvBooking',
    entityId: String(booking._id),
    details: { bookingCode: booking.bookingCode, status: booking.status, eventDate: booking.eventDate }
  }).catch(() => {});

  return booking.toObject();
}

export async function addPaymentInstallment(bookingId, payload, actor) {
  if (!mongoose.isValidObjectId(bookingId)) throw new Error('Invalid booking ID.');
  const booking = await MvBooking.findOne({ _id: bookingId, isDeleted: false });
  if (!booking) throw new Error('Booking not found.');

  const amount = Number(payload.amount || 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Payment amount must be greater than zero.');
  }

  const mode = String(payload.mode || '').toUpperCase();
  if (!['BANK', 'CASH', 'ANGADIYA'].includes(mode)) {
    throw new Error('Payment mode must be BANK, CASH, or ANGADIYA.');
  }

  if (mode === 'BANK' && !String(payload.bankAccountId || payload.bankLabel || '').trim()) {
    throw new Error('Bank account selection is required for BANK payments.');
  }
  if (mode === 'CASH' && !String(payload.cashReceiver || '').trim()) {
    throw new Error('Cash receiver name is required for CASH payments.');
  }
  if (mode === 'ANGADIYA') {
    if (!String(payload.angadiyaReceivedBy || '').trim() || !String(payload.angadiyaReceivedDate || '').trim()) {
      throw new Error('Angadiya receiver name and received date are required for ANGADIYA payments.');
    }
  }

  const receivedDate = String(payload.receivedDate || payload.angadiyaReceivedDate || getTodayISTDate()).trim();
  const installment = {
    installmentType: payload.installmentType || 'ADVANCE',
    amount,
    receivedDate,
    mode,
    bankAccountId: String(payload.bankAccountId || ''),
    bankLabel: String(payload.bankLabel || ''),
    bankSubMode: String(payload.bankSubMode || ''),
    referenceNo: String(payload.referenceNo || '').trim(),
    cashReceiver: String(payload.cashReceiver || '').trim(),
    cashLocation: String(payload.cashLocation || '').trim(),
    angadiyaFirm: String(payload.angadiyaFirm || '').trim(),
    angadiyaReceivedBy: String(payload.angadiyaReceivedBy || '').trim(),
    angadiyaReceivedDate: String(payload.angadiyaReceivedDate || receivedDate).trim(),
    angadiyaTokenNo: String(payload.angadiyaTokenNo || '').trim(),
    angadiyaFromCity: String(payload.angadiyaFromCity || '').trim(),
    notes: String(payload.notes || '').trim(),
    recordedBy: actor.username,
    recordedAt: new Date()
  };

  booking.payments.push(installment);
  const financials = recomputeFinancials(booking);
  Object.assign(booking, financials);

  if (['INQUIRY', 'TENTATIVE'].includes(booking.status) && payload.autoConfirm !== false) {
    booking.status = 'CONFIRMED';
  }
  booking.updatedBy = actor.username;
  await booking.save();

  await MvAuditLog.create({
    actorId: actor.id,
    actorUsername: actor.username,
    role: actor.role,
    action: 'PAYMENT_ADD',
    entityType: 'MvBooking',
    entityId: String(booking._id),
    details: { bookingCode: booking.bookingCode, amount, mode }
  }).catch(() => {});

  return booking.toObject();
}

export async function removePaymentInstallment(bookingId, installmentId, actor) {
  if (!mongoose.isValidObjectId(bookingId)) throw new Error('Invalid booking ID.');
  const booking = await MvBooking.findOne({ _id: bookingId, isDeleted: false });
  if (!booking) throw new Error('Booking not found.');

  const beforeLen = booking.payments.length;
  booking.payments = booking.payments.filter(p => String(p._id) !== String(installmentId));
  if (booking.payments.length === beforeLen) throw new Error('Payment installment not found.');

  Object.assign(booking, recomputeFinancials(booking));
  booking.updatedBy = actor.username;
  await booking.save();

  await MvAuditLog.create({
    actorId: actor.id,
    actorUsername: actor.username,
    role: actor.role,
    action: 'PAYMENT_DELETE',
    entityType: 'MvBooking',
    entityId: String(booking._id),
    details: { bookingCode: booking.bookingCode, installmentId }
  }).catch(() => {});

  return booking.toObject();
}

export async function addBookingFollowUp(bookingId, payload, actor) {
  if (!mongoose.isValidObjectId(bookingId)) throw new Error('Invalid booking ID.');
  const booking = await MvBooking.findOne({ _id: bookingId, isDeleted: false });
  if (!booking) throw new Error('Booking not found.');

  const note = String(payload.note || '').trim();
  if (!note) throw new Error('Follow-up note is required.');

  booking.followUps.push({
    date: String(payload.date || getTodayISTDate()).trim(),
    note,
    nextFollowUpDate: String(payload.nextFollowUpDate || '').trim(),
    createdBy: actor.username,
    createdAt: new Date()
  });

  if (payload.nextFollowUpDate !== undefined) {
    booking.nextFollowUpDate = String(payload.nextFollowUpDate || '').trim();
  }
  booking.updatedBy = actor.username;
  await booking.save();
  return booking.toObject();
}

export async function recordMessageSent(bookingId, payload, actor) {
  if (!mongoose.isValidObjectId(bookingId)) throw new Error('Invalid booking ID.');
  const booking = await MvBooking.findOne({ _id: bookingId, isDeleted: false });
  if (!booking) throw new Error('Booking not found.');

  booking.messageLogs.push({
    stage: String(payload.stage || 'CUSTOM'),
    language: ['gu', 'en', 'hi'].includes(payload.language) ? payload.language : 'gu',
    targetPhone: String(payload.targetPhone || ''),
    sentAt: new Date(),
    sentBy: actor.username
  });

  if (payload.stage === 'TECH_RIDER_SHARE') {
    if (!booking.ops.soundRiderSent) {
      booking.ops.soundRiderSent = true;
      booking.ops.soundRiderSentAt = new Date();
    }
    if (!booking.ops.ledRiderSent) {
      booking.ops.ledRiderSent = true;
      booking.ops.ledRiderSentAt = new Date();
    }
  }
  if (payload.stage === 'POST_DESIGNER_BRIEF' && booking.ops.postStatus === 'NOT_READY') {
    booking.ops.postStatus = 'IN_PROGRESS';
  }

  await booking.save();
  return sanitizeBookingForRole(booking.toObject(), actor.role);
}

export async function softDeleteBooking(id, actor) {
  if (!mongoose.isValidObjectId(id)) throw new Error('Invalid booking ID.');
  const booking = await MvBooking.findOneAndUpdate(
    { _id: id, isDeleted: false },
    { $set: { isDeleted: true, deletedAt: new Date(), updatedBy: actor.username } },
    { new: true }
  );
  if (!booking) throw new Error('Booking not found.');

  await MvAuditLog.create({
    actorId: actor.id,
    actorUsername: actor.username,
    role: actor.role,
    action: 'BOOKING_DELETE',
    entityType: 'MvBooking',
    entityId: String(booking._id),
    details: { bookingCode: booking.bookingCode }
  }).catch(() => {});

  return { deleted: true, bookingCode: booking.bookingCode };
}

export async function getFinanceSummary(filters = {}) {
  const query = {
    isDeleted: false,
    status: { $in: ['CONFIRMED', 'COMPLETED', 'TENTATIVE'] }
  };

  if (filters.month && /^\d{4}-\d{2}$/.test(filters.month)) {
    query.eventDate = { $regex: `^${filters.month}` };
  } else if (filters.year && /^\d{4}$/.test(filters.year)) {
    query.eventDate = { $regex: `^${filters.year}` };
  }

  const bookings = await MvBooking.find(query).lean();

  const summary = {
    totalBookings: bookings.length,
    confirmedCount: 0,
    totalPayable: 0,
    totalReceived: 0,
    totalPending: 0,
    byMode: {
      BANK: { count: 0, amount: 0 },
      CASH: { count: 0, amount: 0 },
      ANGADIYA: { count: 0, amount: 0 }
    },
    byBankAccount: {},
    byCashReceiver: {},
    byAngadiyaReceiver: {},
    recentTransactions: []
  };

  const txns = [];
  for (const b of bookings) {
    if (['CONFIRMED', 'COMPLETED'].includes(b.status)) {
      summary.confirmedCount += 1;
      summary.totalPayable += Number(b.totalPayable || 0);
      summary.totalReceived += Number(b.totalReceived || 0);
      summary.totalPending += Number(b.pendingBalance || 0);
    }

    for (const p of b.payments || []) {
      const amt = Number(p.amount || 0);
      if (summary.byMode[p.mode]) {
        summary.byMode[p.mode].count += 1;
        summary.byMode[p.mode].amount += amt;
      }

      if (p.mode === 'BANK') {
        const key = p.bankLabel || p.bankAccountId || 'Unspecified Bank';
        if (!summary.byBankAccount[key]) summary.byBankAccount[key] = { label: key, count: 0, amount: 0 };
        summary.byBankAccount[key].count += 1;
        summary.byBankAccount[key].amount += amt;
      } else if (p.mode === 'CASH') {
        const key = p.cashReceiver || 'Unspecified Cash Holder';
        if (!summary.byCashReceiver[key]) summary.byCashReceiver[key] = { receiver: key, count: 0, amount: 0 };
        summary.byCashReceiver[key].count += 1;
        summary.byCashReceiver[key].amount += amt;
      } else if (p.mode === 'ANGADIYA') {
        const key = `${p.angadiyaReceivedBy || 'Unknown'} (${p.angadiyaFirm || 'Angadiya'})`;
        if (!summary.byAngadiyaReceiver[key]) {
          summary.byAngadiyaReceiver[key] = {
            receiver: p.angadiyaReceivedBy || 'Unknown',
            firm: p.angadiyaFirm || 'Angadiya',
            count: 0,
            amount: 0
          };
        }
        summary.byAngadiyaReceiver[key].count += 1;
        summary.byAngadiyaReceiver[key].amount += amt;
      }

      txns.push({
        id: String(p._id),
        bookingId: String(b._id),
        bookingCode: b.bookingCode,
        eventDate: b.eventDate,
        city: b.city,
        organizerName: b.organizerName || b.contactPerson,
        installmentType: p.installmentType,
        mode: p.mode,
        amount: amt,
        receivedDate: p.receivedDate,
        detail: p.mode === 'BANK'
          ? `${p.bankLabel || p.bankAccountId} ${p.bankSubMode ? `(${p.bankSubMode})` : ''} ${p.referenceNo || ''}`.trim()
          : p.mode === 'CASH'
            ? `Cash -> ${p.cashReceiver}`
            : `Angadiya -> ${p.angadiyaReceivedBy} (${p.angadiyaReceivedDate || p.receivedDate})`
      });
    }
  }

  txns.sort((a, b) => String(b.receivedDate).localeCompare(String(a.receivedDate)));
  summary.recentTransactions = txns.slice(0, 60);
  summary.byBankAccount = Object.values(summary.byBankAccount).sort((a, b) => b.amount - a.amount);
  summary.byCashReceiver = Object.values(summary.byCashReceiver).sort((a, b) => b.amount - a.amount);
  summary.byAngadiyaReceiver = Object.values(summary.byAngadiyaReceiver).sort((a, b) => b.amount - a.amount);

  return summary;
}
