import { parseDateToISO } from '../../utils/dateFormat.js';

export function knownAmount(value) {
  return (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
}
export function safeLink(value) {
  if (typeof value !== 'string' || !value || /[\\\u0000-\u0020]/.test(value)) return '';
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
}
export function pastEvent(event, registration, now = new Date()) {
  if (['completed', 'archived', 'cancelled'].includes(event?.status)) return true;
  const date = parseDateToISO(event?.date || registration.programDate || '');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return /^\d{4}-\d{2}-\d{2}$/.test(date || '') && date < today;
}
export function paymentView(payment = {}, registration = {}, event = {}, source = 'ledger') {
  const amount = knownAmount(payment.amount);
  const status = payment.provider === 'free' ? 'free' : payment.status || 'unrecorded';
  const rawTimestamp = payment.capturedAt || payment.paidAt || payment.createdAt || null;
  const timestamp = rawTimestamp && Number.isFinite(new Date(rawTimestamp).getTime()) ? rawTimestamp : null;
  const id = payment.paymentId || payment.razorpayPaymentId || payment.orderId || `registration:${registration.inquiryId}`;
  return { id, inquiryId: registration.inquiryId, programId: event.id || registration.programId,
    programName: event.name || registration.programName || 'Event', city: event.city || registration.city || '',
    zoneName: registration.zoneName || '', amount, currency: payment.currency || 'INR', status,
    isPaid: status === 'captured', source, provider: payment.provider || '',
    orderId: payment.orderId || null, paymentId: payment.paymentId || payment.razorpayPaymentId || null,
    paymentMethod: payment.method || '', utr: payment.utr || payment.bankReference || payment.rawResponse?.acquirer_data?.rrn || payment.rawResponse?.utr || null,
    timestamp, dateFormatted: timestamp ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(timestamp)) : '',
    receiptUrl: status === 'captured' && amount !== null ? `/dashboard?section=payments&receipt=${encodeURIComponent(id)}` : '',
    passUrl: `/pass/${encodeURIComponent(registration.inquiryId)}` };
}
export const sections = ['home', 'passes', 'activities', 'memories', 'history', 'payments', 'profile', 'support'];
export const portalDefaults = { homeTitle: 'A little closer, every day.', homeIntro: 'Your shared experiences, meaningful moments and everything you need for your next event.', sectionOrder: sections, hiddenSections: [] };
export function portalSettings(raw) {
  return { homeTitle: raw?.homeTitle || portalDefaults.homeTitle, homeIntro: raw?.homeIntro || portalDefaults.homeIntro,
    sectionOrder: Array.isArray(raw?.sectionOrder) && raw.sectionOrder.length === sections.length && new Set(raw.sectionOrder).size === sections.length && raw.sectionOrder.every(s => sections.includes(s)) ? raw.sectionOrder : sections,
    hiddenSections: (Array.isArray(raw?.hiddenSections) ? raw.hiddenSections : []).filter(s => ['activities', 'memories', 'history'].includes(s)) };
}

