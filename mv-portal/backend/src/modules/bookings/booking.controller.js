import {
  listBookings,
  getBookingById,
  getCalendarMonth,
  checkBookingConflicts,
  createBooking,
  updateBooking,
  addPaymentInstallment,
  removePaymentInstallment,
  addBookingFollowUp,
  recordMessageSent,
  softDeleteBooking,
  getFinanceSummary
} from './booking.service.js';

export async function list(req, res) {
  try {
    const result = await listBookings(req.query, req.mvUser.role);
    return res.json({ success: true, data: result.items, meta: result.meta });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, code: 'BOOKINGS_LIST_ERROR' });
  }
}

export async function calendar(req, res) {
  try {
    const data = await getCalendarMonth(req.query.month, req.mvUser.role);
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, code: 'CALENDAR_ERROR' });
  }
}

export async function conflicts(req, res) {
  try {
    const data = await checkBookingConflicts(req.body || {});
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message, code: 'CONFLICT_CHECK_ERROR' });
  }
}

export async function getOne(req, res) {
  try {
    const item = await getBookingById(req.params.id, req.mvUser.role);
    if (!item) return res.status(404).json({ success: false, error: 'Booking not found.', code: 'NOT_FOUND' });
    return res.json({ success: true, data: item });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, code: 'BOOKING_FETCH_ERROR' });
  }
}

export async function create(req, res) {
  try {
    const created = await createBooking(req.body || {}, req.mvUser);
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message, code: 'BOOKING_CREATE_ERROR' });
  }
}

export async function update(req, res) {
  try {
    const updated = await updateBooking(req.params.id, req.body || {}, req.mvUser);
    return res.json({ success: true, data: updated });
  } catch (err) {
    const status = err.message === 'Booking not found.' ? 404 : 400;
    return res.status(status).json({ success: false, error: err.message, code: 'BOOKING_UPDATE_ERROR' });
  }
}

export async function addPayment(req, res) {
  try {
    const updated = await addPaymentInstallment(req.params.id, req.body || {}, req.mvUser);
    return res.status(201).json({ success: true, data: updated });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message, code: 'PAYMENT_ADD_ERROR' });
  }
}

export async function deletePayment(req, res) {
  try {
    const updated = await removePaymentInstallment(req.params.id, req.params.paymentId, req.mvUser);
    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message, code: 'PAYMENT_DELETE_ERROR' });
  }
}

export async function addFollowUp(req, res) {
  try {
    const updated = await addBookingFollowUp(req.params.id, req.body || {}, req.mvUser);
    return res.status(201).json({ success: true, data: updated });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message, code: 'FOLLOWUP_ADD_ERROR' });
  }
}

export async function logMessage(req, res) {
  try {
    const updated = await recordMessageSent(req.params.id, req.body || {}, req.mvUser);
    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message, code: 'MESSAGE_LOG_ERROR' });
  }
}

export async function remove(req, res) {
  try {
    const result = await softDeleteBooking(req.params.id, req.mvUser);
    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message, code: 'BOOKING_DELETE_ERROR' });
  }
}

export async function financeSummary(req, res) {
  try {
    const data = await getFinanceSummary(req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, code: 'FINANCE_SUMMARY_ERROR' });
  }
}
