import mongoose from 'mongoose';
import { MvInvoice } from '../../models/MvInvoice.js';
import { MvBooking } from '../../models/MvBooking.js';
import { MvAuditLog } from '../../models/MvAuditLog.js';
import { nextSequence } from '../../models/MvCounter.js';
import { getOrInitSettings } from '../settings/settings.controller.js';
import {
  getIndianFinancialYear,
  getShortFyCode,
  computeInvoiceTotals
} from './invoice.policy.js';

function getTodayISTDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

async function generateInvoiceNumber({ invoiceType, financialYear, settings }) {
  const shortFy = getShortFyCode(financialYear);
  const cfg = settings.invoiceConfig || {};
  if (invoiceType === 'GST') {
    const prefix = String(cfg.gstPrefix || 'MLC/GST').trim();
    const seq = await nextSequence(`invoice:GST:${shortFy}`, 0);
    return `${prefix}/${shortFy}/${String(seq).padStart(4, '0')}`;
  }
  const prefix = String(cfg.nonGstPrefix || 'MLC').trim();
  // Floor 422 continues cleanly after historical sheet 422 (260422) without duplicates
  const seq = await nextSequence(`invoice:NON_GST:${shortFy}`, shortFy === '26-27' ? 422 : 0);
  return `${prefix}/${shortFy}/${String(seq).padStart(4, '0')}`;
}

export async function listInvoices(filters = {}) {
  const query = {};
  if (filters.invoiceType && filters.invoiceType !== 'ALL') {
    query.invoiceType = filters.invoiceType;
  }
  if (filters.status && filters.status !== 'ALL') {
    query.status = filters.status;
  }
  if (filters.bookingId && mongoose.isValidObjectId(filters.bookingId)) {
    query.bookingId = filters.bookingId;
  }
  if (filters.search && String(filters.search).trim()) {
    const q = String(filters.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { invoiceNumber: { $regex: q, $options: 'i' } },
      { bookingCode: { $regex: q, $options: 'i' } },
      { 'buyer.name': { $regex: q, $options: 'i' } },
      { 'issuer.displayName': { $regex: q, $options: 'i' } }
    ];
  }

  const items = await MvInvoice.find(query)
    .sort({ invoiceDate: -1, createdAt: -1 })
    .limit(200)
    .lean();

  return items;
}

export async function getInvoiceById(id) {
  if (!mongoose.isValidObjectId(id)) return null;
  return MvInvoice.findById(id).lean();
}

export async function createInvoice(payload, actor) {
  const settings = await getOrInitSettings();
  const invoiceType = payload.invoiceType === 'GST' ? 'GST' : 'NON_GST';
  const invoiceDate = String(payload.invoiceDate || getTodayISTDate()).trim();
  const financialYear = getIndianFinancialYear(invoiceDate);

  let booking = null;
  if (payload.bookingId && mongoose.isValidObjectId(payload.bookingId)) {
    booking = await MvBooking.findOne({ _id: payload.bookingId, isDeleted: false }).lean();
  }

  // Resolve Issuer from Settings
  const issuers = (settings.billingIssuers || []).filter(i => i.isActive !== false);
  let selectedIssuer = issuers.find(i => i.id === payload.issuerId);
  if (!selectedIssuer) {
    selectedIssuer = invoiceType === 'GST'
      ? (issuers.find(i => i.isGstEligible && i.isDefaultGst) || issuers.find(i => i.isGstEligible) || issuers[0])
      : (issuers.find(i => i.isDefaultNonGst) || issuers[0]);
  }
  if (!selectedIssuer) {
    throw new Error('Configure at least one Billing Issuer profile in Settings before creating an invoice.');
  }
  if (invoiceType === 'GST' && !selectedIssuer.gstin) {
    throw new Error(`Selected issuer "${selectedIssuer.displayName}" does not have a GSTIN configured.`);
  }

  // Resolve Bank Account
  const banks = (settings.bankAccounts || []).filter(b => b.isActive !== false);
  const selectedBank = banks.find(b => b.id === (payload.bankAccountId || selectedIssuer.defaultBankAccountId || booking?.preferredBankAccountId))
    || banks.find(b => b.isDefault)
    || banks[0]
    || {};

  const buyer = {
    name: String(payload.buyer?.name || booking?.organizerName || booking?.contactPerson || '').trim(),
    contactPerson: String(payload.buyer?.contactPerson || booking?.contactPerson || '').trim(),
    phone: String(payload.buyer?.phone || booking?.contactPhone || '').trim(),
    email: String(payload.buyer?.email || booking?.contactEmail || '').trim(),
    gstin: String(payload.buyer?.gstin || booking?.organizerGstNumber || '').trim().toUpperCase(),
    panNumber: String(payload.buyer?.panNumber || booking?.organizerPanNumber || '').trim().toUpperCase(),
    address: String(payload.buyer?.address || booking?.billingAddress || booking?.venueAddress || booking?.city || '').trim(),
    stateName: String(payload.buyer?.stateName || booking?.state || 'Gujarat').trim(),
    stateCode: String(payload.buyer?.stateCode || booking?.stateCode || '24').trim()
  };

  if (!buyer.name) {
    throw new Error('Buyer / Organization name is required.');
  }

  const defaultLineItems = booking
    ? [{
        description: `${booking.programTitle || booking.programType} (${booking.eventDate}${booking.city ? ` - ${booking.city}` : ''})`,
        qty: 1,
        unitLabel: 'Program',
        rate: Number(booking.agreedRate || 0)
      }]
    : [];

  const rawItems = Array.isArray(payload.lineItems) && payload.lineItems.length > 0
    ? payload.lineItems
    : defaultLineItems;

  if (rawItems.length === 0) {
    throw new Error('At least one invoice service line item is required.');
  }

  const gstMode = payload.gstMode || settings.invoiceConfig?.defaultGstMode || 'EXCLUSIVE';
  const gstRatePercent = Number(payload.gstRatePercent ?? settings.invoiceConfig?.gstRatePercent ?? 18);
  const advanceAdjusted = payload.advanceAdjusted !== undefined
    ? Number(payload.advanceAdjusted)
    : Number(booking?.totalReceived || 0);

  const calc = computeInvoiceTotals({
    lineItems: rawItems,
    discountAmount: payload.discountAmount ?? booking?.discountAmount ?? 0,
    invoiceType,
    gstMode,
    gstRatePercent,
    issuerStateCode: selectedIssuer.stateCode || '24',
    buyerStateCode: buyer.stateCode || '24',
    advanceAdjusted
  });

  const invoiceNumber = payload.customInvoiceNumber && String(payload.customInvoiceNumber).trim()
    ? String(payload.customInvoiceNumber).trim()
    : await generateInvoiceNumber({ invoiceType, financialYear, settings });

  const paymentModeTicks = {
    cash: Boolean(payload.paymentModeTicks?.cash),
    cheque: Boolean(payload.paymentModeTicks?.cheque),
    netBanking: payload.paymentModeTicks?.netBanking !== undefined ? Boolean(payload.paymentModeTicks.netBanking) : true,
    angadiya: Boolean(payload.paymentModeTicks?.angadiya)
  };

  const doc = await MvInvoice.create({
    invoiceNumber,
    invoiceType,
    financialYear,
    invoiceDate,
    status: calc.balanceDue <= 0 && calc.grandTotal > 0 ? 'PAID' : 'ISSUED',
    bookingId: booking?._id || null,
    bookingCode: booking?.bookingCode || '',
    issuer: {
      issuerId: selectedIssuer.id,
      displayName: selectedIssuer.displayName,
      legalName: selectedIssuer.legalName,
      panNumber: selectedIssuer.panNumber || '',
      gstin: invoiceType === 'GST' ? (selectedIssuer.gstin || '') : '',
      stateName: selectedIssuer.stateName || 'Gujarat',
      stateCode: selectedIssuer.stateCode || '24',
      address: selectedIssuer.address || '',
      email: selectedIssuer.email || settings.brandEmail || '',
      phone: selectedIssuer.phone || settings.officeInquiryPhone || '',
      bankAccount: {
        label: selectedBank.label || '',
        accountHolderName: selectedBank.accountHolderName || '',
        bankName: selectedBank.bankName || '',
        branchName: selectedBank.branchName || '',
        accountNumber: selectedBank.accountNumber || '',
        ifscCode: selectedBank.ifscCode || '',
        upiId: selectedBank.upiId || ''
      }
    },
    buyer,
    gstConfig: {
      mode: calc.effectiveGstMode,
      taxType: calc.taxType,
      sacCode: String(payload.sacCode || selectedIssuer.sacCode || settings.invoiceConfig?.defaultSacCode || '999691'),
      ratePercent: calc.effectiveRatePercent
    },
    lineItems: calc.lineItems,
    subtotal: calc.subtotal,
    discountAmount: calc.discountAmount,
    taxableAmount: calc.taxableAmount,
    cgstAmount: calc.cgstAmount,
    sgstAmount: calc.sgstAmount,
    igstAmount: calc.igstAmount,
    totalTax: calc.totalTax,
    grandTotal: calc.grandTotal,
    advanceAdjusted: calc.advanceAdjusted,
    balanceDue: calc.balanceDue,
    paymentModeTicks,
    notes: String(payload.notes || '').trim(),
    createdBy: actor.username
  });

  await MvAuditLog.create({
    actorId: actor.id,
    actorUsername: actor.username,
    role: actor.role,
    action: 'INVOICE_CREATE',
    entityType: 'MvInvoice',
    entityId: String(doc._id),
    details: { invoiceNumber: doc.invoiceNumber, invoiceType: doc.invoiceType, grandTotal: doc.grandTotal }
  }).catch(() => {});

  return doc.toObject();
}

export async function updateInvoiceStatus(id, status, actor) {
  if (!mongoose.isValidObjectId(id)) throw new Error('Invalid invoice ID.');
  if (!['ISSUED', 'PAID', 'CANCELLED'].includes(status)) throw new Error('Invalid status.');

  const updated = await MvInvoice.findByIdAndUpdate(
    id,
    { $set: { status } },
    { new: true }
  ).lean();
  if (!updated) throw new Error('Invoice not found.');

  await MvAuditLog.create({
    actorId: actor.id,
    actorUsername: actor.username,
    role: actor.role,
    action: 'INVOICE_STATUS',
    entityType: 'MvInvoice',
    entityId: String(updated._id),
    details: { invoiceNumber: updated.invoiceNumber, status }
  }).catch(() => {});

  return updated;
}
