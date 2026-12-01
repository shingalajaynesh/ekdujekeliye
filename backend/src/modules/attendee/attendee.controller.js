import { findRegistrationsForUser } from '../auth/auth.service.js';
import { Pass } from '../../models/Pass.js';
import { Payment } from '../../models/Payment.js';
import { Setting } from '../../models/Setting.js';
import { eventService } from '../events/event.service.js';
import { qrPassService } from '../passes/qrPass.service.js';
import { getOct25Database } from '../../db/megaEventDb.js';
import { mediaService } from '../media/media.service.js';
import { formatToDDMMYYYY, formatDDMonthYYYY, parseDateToISO } from '../../utils/dateFormat.js';
import { sessionIdentity } from '../activity/activity.policy.js';
import { knownAmount, safeLink, pastEvent, paymentView, portalSettings } from './attendee.policy.js';
import { OFFICIAL_HELPLINE, normalizePublicHelpline } from '../../config/helpline.js';


async function registrationView(reg) {
  const event = await eventService.getEventBySlug(reg.programId) || {};
  const isApprovedOrPaid = reg.status === 'approved' || reg.payment?.status === 'captured';
  let pass = await Pass.findOne({ eventId: { $in: [event.id, reg.programId].filter(Boolean) }, $or: [{ inquiryId: reg.inquiryId }, { registrationId: reg._id }] }).lean();
  if (!pass && isApprovedOrPaid && !['cancelled', 'archived'].includes(event.status)) {
    try { pass = await qrPassService.ensurePass(reg, event); } catch { /* Keep the registration visible if pass issuance needs retry. */ }
  }
  const isPast = pastEvent(event, reg);
  const rawDate = event.date || reg.programDate || '';
  const venue = event.venue || reg.venue || '';
  const city = event.city || reg.city || '';
  const media = await mediaService.resolveRegistrationMedia(reg, null, event);
  const identities = [...new Set([reg.inquiryId, reg.previousInquiryId, ...(reg.transferHistory || []).map(h => h.oldInquiryId)].filter(v => typeof v === 'string' && v))];
  const readLedger = Model => Model.find({ inquiryId: { $in: identities } })
    .select('paymentId orderId inquiryId eventId amount currency status method provider capturedAt createdAt rawResponse.acquirer_data.rrn rawResponse.utr')
    .sort({ createdAt: -1 }).limit(101).lean();
  const [primaryLedger, dedicatedLedger] = await Promise.all([readLedger(Payment), readLedger(getOct25Database().Payment)]);
  const ledger = [...new Map([...primaryLedger, ...dedicatedLedger].map(p => [p.paymentId, p])).values()];
  const transactions = [];
  for (const payment of ledger.slice(0, 100)) {
    const paymentEvent = payment.eventId === event.id ? event : await eventService.getEventBySlug(payment.eventId);
    transactions.push(paymentView(payment, reg, paymentEvent || { id: payment.eventId, name: 'Previous event' }));
  }
  if (!ledger.length && reg.payment && (reg.payment.status || reg.payment.provider)) transactions.push(paymentView(reg.payment, reg, event, 'registration'));
  const attended = Boolean(pass?.firstScannedAt || reg.attendanceStatus === 'present' || reg.attendance === 'present');
  const item = {
    inquiryId: reg.inquiryId, passId: pass?.passId || null, qrToken: pass?.qrToken || null,
    status: event.status === 'cancelled' ? 'CANCELLED' : pass?.status || (isApprovedOrPaid ? 'AWAITING_PASS' : String(reg.status || 'pending').toUpperCase()),
    eventStatus: event.status || '', isPast, attendanceStatus: attended ? 'ATTENDED' : isPast ? 'NOT_RECORDED' : 'AWAITING_ENTRY',
    firstScannedAt: pass?.firstScannedAt || null,
    coupleName: [reg.husbandName, reg.wifeName].filter(Boolean).join(' & ') + (reg.surname ? ` ${reg.surname}` : ''),
    husbandName: reg.husbandName || '', wifeName: reg.wifeName || '', surname: reg.surname || '',
    couplePhoto: media?.normalUrl === '/sample_couple.png' ? '' : safeLink(media?.normalUrl || media?.couplePhoto || ''),
    anniversaryDate: reg.anniversaryDate || '', city, gate: pass?.gate || event.gate || '',
    programId: event.id || reg.programId || '', programName: event.name || reg.programName || 'Event',
    programDate: formatToDDMMYYYY(rawDate) || '', programDateISO: parseDateToISO(rawDate) || '',
    programDateFormatted: formatDDMonthYYYY(rawDate) || 'Date to be announced', programTime: event.time || reg.programTime || '',
    venue, venueAddress: event.venueAddress || '',
    mapsUrl: safeLink(event.mapUrl) || (venue ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([venue, city].filter(Boolean).join(', '))}` : ''),
    zoneName: reg.zoneName || '', zonePrice: knownAmount(reg.zonePrice), paymentStatus: reg.payment?.status || 'unrecorded',
    isApprovedOrPaid, registeredAt: formatToDDMMYYYY(reg.createdAt) || '',
    passUrl: `/pass/${encodeURIComponent(reg.inquiryId)}`, inquiryUrl: `/payment/${encodeURIComponent(reg.inquiryId)}`,
    galleryUrl: `/gallery/${encodeURIComponent(reg.inquiryId)}`,
    feedbackUrl: reg.customerToken ? `/feedback/${encodeURIComponent(reg.customerToken)}` : '',
    eventPhotoLink: safeLink(event.photoLink) || null, hasEventPhotoLink: Boolean(safeLink(event.photoLink)),
    photoUploadStatus: reg.photoUploadStatus || (reg.couplePhoto ? 'UPLOADED' : 'PENDING'),
    photoUploadUrl: `/upload-photo/${encodeURIComponent(reg.inquiryId)}`,
    amountPaid: reg.payment?.status === 'captured' ? knownAmount(reg.payment.amount) : null
  };
  return { item, transactions, transactionsTruncated: ledger.length > 100 };
}

export async function getAttendeeDashboard(req, res) {
  try {
    const identity = sessionIdentity(req.user);
    const registrations = await findRegistrationsForUser(identity);

    // Strict 4-Way Security Guard: Dashboard is strictly reserved for registered couples (Husband, Wife, Primary Contact, or Registered Email)
    if (registrations.length === 0) {
      return res.status(403).json({
        success: false,
        isOuterNumber: true,
        phone: identity.phone,
        email: identity.email,
        error: 'DASHBOARD_ACCESS_RESTRICTED',
        message: 'The attendee dashboard is reserved for registered couple accounts. Please log in with the husband or wife registered mobile number or email.'
      });
    }

    const page = Math.max(1, Math.min(10000, Math.floor(Number(req.query.page) || 1)));
    const selected = registrations.slice((page - 1) * 30, page * 30);
    const processed = [];
    // Bound provider/database work per request on the shared low-memory backend.
    for (let i = 0; i < selected.length; i += 4) processed.push(...await Promise.all(selected.slice(i, i + 4).map(registrationView)));
    const activePasses = processed.map(p => p.item).filter(p => !p.isPast).sort((a, b) => (a.programDateISO || '9999').localeCompare(b.programDateISO || '9999'));
    const pastEvents = processed.map(p => p.item).filter(p => p.isPast).sort((a, b) => (b.programDateISO || '').localeCompare(a.programDateISO || ''));
    const transactions = [...new Map(processed.flatMap(p => p.transactions).map(t => [t.id, t])).values()];
    const settings = await Setting.findOne({ key: 'global' }).select('brandName supportPhone supportWhatsapp supportEmail couplePortal').lean();
    res.set('Cache-Control', 'private, no-store');
    return res.json({ success: true, user: { name: req.user.name || processed[0]?.item.coupleName || 'Your couple account', phone: identity.phone, email: identity.email, role: req.user.role },
      summary: { totalRegistrations: registrations.length, activeTickets: activePasses.filter(t => t.status === 'ACTIVE').length,
        pastEventsCount: pastEvents.length, attendedCount: processed.filter(p => p.item.attendanceStatus === 'ATTENDED').length,
        totalSpend: transactions.filter(t => t.isPaid && t.currency === 'INR').reduce((sum, t) => sum + (t.amount ?? 0), 0), totalTransactions: transactions.length },
      support: { brandName: settings?.brandName || 'Ek Duje Ke Liye', phone: normalizePublicHelpline(settings?.supportPhone, OFFICIAL_HELPLINE.display), whatsapp: normalizePublicHelpline(settings?.supportWhatsapp, OFFICIAL_HELPLINE.display), email: settings?.supportEmail || '' },
      portal: portalSettings(settings?.couplePortal), activePasses, pastEvents, transactions, page, hasMore: registrations.length > page * 30,
      transactionsTruncated: processed.some(p => p.transactionsTruncated) });
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({ success: false, error: status === 500 ? 'Unable to load your account. Please retry.' : error.message });
  }
}
