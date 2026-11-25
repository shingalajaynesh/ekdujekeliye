export function normalizePhoneForWa(rawPhone) {
  if (!rawPhone) return '';
  const str = String(rawPhone).trim();
  const digits = str.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function parseTimeToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const m24 = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    const h = Number(m24[1]);
    const min = Number(m24[2]);
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) return h * 60 + min;
  }
  const m12 = hhmm.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (m12) {
    let h = Number(m12[1]);
    const min = Number(m12[2] || 0);
    const mer = m12[3].toUpperCase();
    if (mer === 'PM' && h < 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) return h * 60 + min;
  }
  return null;
}

export function inferTimeSlotBucket(startTime, timeDisplay, isTimeFinal) {
  if (!isTimeFinal) return 'TBA';
  const mins = parseTimeToMinutes(startTime) ?? parseTimeToMinutes(timeDisplay);
  if (mins === null) {
    const lower = String(timeDisplay || '').toLowerCase();
    if (lower.includes('morning') || lower.includes('am')) return 'MORNING';
    if (lower.includes('afternoon')) return 'AFTERNOON';
    if (lower.includes('evening') || lower.includes('night') || lower.includes('pm')) return 'EVENING';
    return 'TBA';
  }
  if (mins < 12 * 60) return 'MORNING';
  if (mins < 17 * 60) return 'AFTERNOON';
  return 'EVENING';
}

export function recomputeFinancials(booking) {
  const agreedRate = Math.max(0, Number(booking.agreedRate || 0));
  const transportAmount = booking.transportationMode === 'EXTRA_FIXED'
    ? Math.max(0, Number(booking.transportationAmount || 0))
    : 0;
  const discountAmount = Math.max(0, Number(booking.discountAmount || 0));
  const isComplimentary = Boolean(booking.isComplimentary);

  const totalPayable = isComplimentary
    ? 0
    : Math.max(0, agreedRate + transportAmount - discountAmount);

  const payments = Array.isArray(booking.payments) ? booking.payments : [];
  const totalReceived = payments.reduce((sum, p) => sum + Math.max(0, Number(p.amount || 0)), 0);
  const pendingBalance = Math.max(0, totalPayable - totalReceived);

  let paymentStatus = 'UNPAID';
  if (isComplimentary) {
    paymentStatus = 'FREE';
  } else if (totalPayable > 0 && totalReceived >= totalPayable) {
    paymentStatus = 'PAID';
  } else if (totalReceived > 0) {
    const hasOnlyAdvance = payments.every(p => p.installmentType === 'ADVANCE') && payments.length === 1;
    paymentStatus = hasOnlyAdvance ? 'ADVANCE_PAID' : 'PARTIAL';
  }

  return {
    agreedRate,
    transportationAmount: transportAmount,
    discountAmount,
    totalPayable,
    totalReceived,
    pendingBalance,
    paymentStatus
  };
}

export function detectScheduleConflicts(candidate, sameDayBookings = []) {
  const eventDate = String(candidate.eventDate || '').trim();
  if (!eventDate || eventDate === 'TBD') {
    return { hasHardOverlap: false, hasCityWarning: false, conflicts: [] };
  }

  const candStart = parseTimeToMinutes(candidate.startTime) ?? parseTimeToMinutes(candidate.timeDisplay);
  const candEndRaw = parseTimeToMinutes(candidate.endTime);
  const candEnd = candEndRaw !== null && candStart !== null && candEndRaw > candStart
    ? candEndRaw
    : (candStart !== null ? candStart + 180 : null);
  const candCity = String(candidate.city || '').trim().toLowerCase();

  const conflicts = [];
  let hasHardOverlap = false;
  let hasCityWarning = false;

  for (const existing of sameDayBookings) {
    if (['LOST_CANCELLED', 'POSTPONED'].includes(existing.status)) continue;
    if (candidate._id && String(existing._id) === String(candidate._id)) continue;

    const exStart = parseTimeToMinutes(existing.startTime) ?? parseTimeToMinutes(existing.timeDisplay);
    const exEndRaw = parseTimeToMinutes(existing.endTime);
    const exEnd = exEndRaw !== null && exStart !== null && exEndRaw > exStart
      ? exEndRaw
      : (exStart !== null ? exStart + 180 : null);
    const exCity = String(existing.city || '').trim().toLowerCase();

    let overlap = false;
    if (candStart !== null && exStart !== null && candEnd !== null && exEnd !== null) {
      overlap = candStart < exEnd && exStart < candEnd;
    } else if (!candidate.isTimeFinal || !existing.isTimeFinal) {
      overlap = false; // Flagged as same-day slot notice instead
    }

    const diffCity = Boolean(candCity && exCity && candCity !== exCity);
    if (overlap) hasHardOverlap = true;
    if (diffCity) hasCityWarning = true;

    conflicts.push({
      bookingId: String(existing._id),
      bookingCode: existing.bookingCode,
      programTitle: existing.programTitle || existing.programType,
      city: existing.city || '',
      timeDisplay: existing.timeDisplay || 'Time TBA',
      status: existing.status,
      type: overlap ? 'TIME_OVERLAP' : diffCity ? 'CITY_TRAVEL_WARNING' : 'SAME_DAY_SLOT'
    });
  }

  return { hasHardOverlap, hasCityWarning, conflicts };
}

export function sanitizeBookingForRole(booking, role) {
  if (!booking) return booking;
  if (role !== 'MEDIA_DESIGN') return booking;

  const clone = { ...booking };
  delete clone.agreedRate;
  delete clone.transportationMode;
  delete clone.transportationAmount;
  delete clone.discountAmount;
  delete clone.totalPayable;
  delete clone.totalReceived;
  delete clone.pendingBalance;
  delete clone.paymentStatus;
  delete clone.preferredBankAccountId;
  delete clone.payments;
  delete clone.organizerGstNumber;
  delete clone.organizerPanNumber;
  delete clone.billingAddress;
  return clone;
}
