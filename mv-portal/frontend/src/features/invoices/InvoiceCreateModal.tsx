'use client';

import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { X, Plus, Trash2, Download } from 'lucide-react';
import { mvApi, downloadProtectedPdf } from '@/services/mvApi';
import { useAuth } from '@/features/auth/AuthContext';
import { formatINR, todayYmd } from '@/lib/format';
import type { MvBooking, MvInvoice } from '@/types/mv';

interface InvoiceCreateModalProps {
  open: boolean;
  onClose: () => void;
  prefillBooking?: MvBooking | null;
  onCreated: (invoice: MvInvoice) => void;
}

interface DraftLine {
  description: string;
  qty: string;
  unitLabel: string;
  rate: string;
}

export function InvoiceCreateModal({ open, onClose, prefillBooking, onCreated }: InvoiceCreateModalProps) {
  const { settings } = useAuth();
  const issuers = useMemo(() => (settings?.billingIssuers || []).filter((i) => i.isActive !== false), [settings]);
  const banks = useMemo(() => (settings?.bankAccounts || []).filter((b) => b.isActive !== false), [settings]);

  const [invoiceType, setInvoiceType] = useState<'GST' | 'NON_GST'>('GST');
  const [invoiceDate, setInvoiceDate] = useState(todayYmd());
  const [issuerId, setIssuerId] = useState('');
  const [bankAccountId, setBankAccountId] = useState('');
  const [gstMode, setGstMode] = useState<'EXCLUSIVE' | 'INCLUSIVE'>('EXCLUSIVE');
  const [gstRatePercent, setGstRatePercent] = useState('18');
  const [sacCode, setSacCode] = useState('999691');

  const [buyerName, setBuyerName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerGstin, setBuyerGstin] = useState('');
  const [buyerPan, setBuyerPan] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [buyerStateName, setBuyerStateName] = useState('Gujarat');
  const [buyerStateCode, setBuyerStateCode] = useState('24');

  const [lines, setLines] = useState<DraftLine[]>([{ description: '', qty: '1', unitLabel: 'Program', rate: '' }]);
  const [discountAmount, setDiscountAmount] = useState('0');
  const [advanceAdjusted, setAdvanceAdjusted] = useState('0');
  const [ticks, setTicks] = useState({ cash: false, cheque: false, netBanking: true, angadiya: false });
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const defGstIssuer = issuers.find((i) => i.isGstEligible && i.isDefaultGst) || issuers.find((i) => i.isGstEligible) || issuers[0];
    const defIssuer = invoiceType === 'GST' ? defGstIssuer : (issuers.find((i) => i.isDefaultNonGst) || issuers[0]);

    setIssuerId(defIssuer?.id || '');
    setBankAccountId(defIssuer?.defaultBankAccountId || prefillBooking?.preferredBankAccountId || banks[0]?.id || '');
    setGstMode(settings?.invoiceConfig?.defaultGstMode || 'EXCLUSIVE');
    setGstRatePercent(String(settings?.invoiceConfig?.gstRatePercent ?? 18));
    setSacCode(defIssuer?.sacCode || settings?.invoiceConfig?.defaultSacCode || '999691');

    if (prefillBooking) {
      setBuyerName(prefillBooking.organizerName || prefillBooking.contactPerson || '');
      setContactPerson(prefillBooking.contactPerson || '');
      setBuyerPhone(prefillBooking.contactPhone || '');
      setBuyerEmail(prefillBooking.contactEmail || '');
      setBuyerGstin(prefillBooking.organizerGstNumber || '');
      setBuyerPan(prefillBooking.organizerPanNumber || '');
      setBuyerAddress(prefillBooking.billingAddress || prefillBooking.venueAddress || prefillBooking.city || '');
      setBuyerStateName(prefillBooking.state || 'Gujarat');
      setBuyerStateCode(prefillBooking.stateCode || '24');
      setLines([
        {
          description: `${prefillBooking.programTitle || prefillBooking.programType} (${prefillBooking.eventDate}${prefillBooking.city ? ` - ${prefillBooking.city}` : ''})`,
          qty: '1',
          unitLabel: 'Program',
          rate: String(prefillBooking.agreedRate || 0)
        }
      ]);
      setDiscountAmount(String(prefillBooking.discountAmount || 0));
      setAdvanceAdjusted(String(prefillBooking.totalReceived || 0));
    } else {
      setBuyerName('');
      setContactPerson('');
      setBuyerPhone('');
      setBuyerEmail('');
      setBuyerGstin('');
      setBuyerPan('');
      setBuyerAddress('');
      setBuyerStateName('Gujarat');
      setBuyerStateCode('24');
      setLines([{ description: 'Motivational / Cultural Seminar Session', qty: '1', unitLabel: 'Program', rate: '' }]);
      setDiscountAmount('0');
      setAdvanceAdjusted('0');
    }
  }, [open, prefillBooking, issuers, banks, settings, invoiceType]);

  // Adjust issuer/bank when user switches GST <-> NON_GST tab inside open modal
  const handleSwitchType = (nextType: 'GST' | 'NON_GST') => {
    setInvoiceType(nextType);
    const chosen =
      nextType === 'GST'
        ? (issuers.find((i) => i.isGstEligible && i.isDefaultGst) || issuers.find((i) => i.isGstEligible) || issuers[0])
        : (issuers.find((i) => i.isDefaultNonGst) || issuers[0]);
    if (chosen) {
      setIssuerId(chosen.id);
      if (chosen.defaultBankAccountId) setBankAccountId(chosen.defaultBankAccountId);
    }
  };

  const selectedIssuer = issuers.find((i) => i.id === issuerId) || issuers[0];

  const previewTotals = useMemo(() => {
    const subtotal = lines.reduce((sum, l) => sum + Math.max(0, Number(l.qty || 1)) * Math.max(0, Number(l.rate || 0)), 0);
    const disc = Math.max(0, Number(discountAmount || 0));
    const net = Math.max(0, subtotal - disc);
    const rate = invoiceType === 'GST' ? Math.max(0, Number(gstRatePercent || 18)) : 0;

    let taxable = net;
    let totalTax = 0;
    let grandTotal = net;
    if (invoiceType === 'GST' && rate > 0) {
      if (gstMode === 'EXCLUSIVE') {
        taxable = net;
        totalTax = Math.round((net * rate) / 100);
        grandTotal = taxable + totalTax;
      } else {
        taxable = Math.round((net * 100) / (100 + rate));
        totalTax = net - taxable;
        grandTotal = net;
      }
    }
    const intraState = (buyerStateCode || '24') === (selectedIssuer?.stateCode || '24');
    const cgst = intraState ? Math.round(totalTax / 2) : 0;
    const sgst = intraState ? totalTax - cgst : 0;
    const igst = intraState ? 0 : totalTax;
    const balance = Math.max(0, grandTotal - Math.max(0, Number(advanceAdjusted || 0)));
    return { subtotal, taxable, cgst, sgst, igst, totalTax, grandTotal, balance, intraState };
  }, [lines, discountAmount, invoiceType, gstRatePercent, gstMode, buyerStateCode, selectedIssuer?.stateCode, advanceAdjusted]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerName.trim()) {
      toast.error('Organizer / Buyer Name is required.');
      return;
    }
    const parsedItems = lines
      .map((l) => ({
        description: l.description.trim(),
        qty: Number(l.qty || 1),
        unitLabel: l.unitLabel.trim() || 'Program',
        rate: Number(l.rate || 0)
      }))
      .filter((l) => l.description && l.rate >= 0);

    if (parsedItems.length === 0) {
      toast.error('Enter at least one service line item.');
      return;
    }

    setSaving(true);
    try {
      const res = await mvApi.createInvoice({
        invoiceType,
        invoiceDate,
        bookingId: prefillBooking?._id || undefined,
        issuerId,
        bankAccountId,
        gstMode,
        gstRatePercent: Number(gstRatePercent || 18),
        sacCode: sacCode.trim() || '999691',
        discountAmount: Number(discountAmount || 0),
        advanceAdjusted: Number(advanceAdjusted || 0),
        paymentModeTicks: ticks,
        notes: notes.trim(),
        buyer: {
          name: buyerName.trim(),
          contactPerson: contactPerson.trim(),
          phone: buyerPhone.trim(),
          email: buyerEmail.trim(),
          gstin: buyerGstin.trim().toUpperCase(),
          panNumber: buyerPan.trim().toUpperCase(),
          address: buyerAddress.trim(),
          stateName: buyerStateName.trim(),
          stateCode: buyerStateCode.trim()
        },
        lineItems: parsedItems
      });

      toast.success(`Issued ${res.data.invoiceNumber}`);
      onCreated(res.data);
      await downloadProtectedPdf(
        `/api/invoices/${encodeURIComponent(res.data._id)}/pdf`,
        `${res.data.invoiceNumber.replace(/\//g, '_')}.pdf`
      ).catch(() => {});
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create invoice');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-[#FAF9F6]">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">Create GST Tax Invoice or Non-GST Bill</h2>
            <p className="text-xs text-slate-500">
              {prefillBooking ? `Linked to ${prefillBooking.bookingCode}` : 'Standalone or booking-linked billing'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-5">
          {/* Type & Issuer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice Type</label>
              <div className="grid grid-cols-2 gap-2">
                {(['GST', 'NON_GST'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleSwitchType(t)}
                    className={`min-h-[42px] rounded-xl border text-xs font-bold transition-colors ${
                      invoiceType === t
                        ? 'border-[#881337] bg-[#881337] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {t === 'GST' ? 'GST Tax Invoice' : 'Non-GST Bill'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice Date</label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Billing Issuer</label>
              <select
                value={issuerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setIssuerId(id);
                  const found = issuers.find((i) => i.id === id);
                  if (found?.defaultBankAccountId) setBankAccountId(found.defaultBankAccountId);
                }}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {issuers
                  .filter((i) => (invoiceType === 'GST' ? i.isGstEligible : true))
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.displayName} {i.gstin ? `(${i.gstin})` : i.panNumber ? `(PAN: ${i.panNumber})` : ''}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Account Printed on Bill</label>
              <select
                value={bankAccountId}
                onChange={(e) => setBankAccountId(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label} · {b.bankName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {invoiceType === 'GST' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-rose-200 bg-rose-50/40 p-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">GST Calculation Mode</label>
                <select
                  value={gstMode}
                  onChange={(e) => setGstMode(e.target.value as 'EXCLUSIVE' | 'INCLUSIVE')}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="EXCLUSIVE">Exclusive (+18% GST extra)</option>
                  <option value="INCLUSIVE">Inclusive (GST included in rate)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">GST Rate (%)</label>
                <input
                  type="number"
                  min={0}
                  max={28}
                  value={gstRatePercent}
                  onChange={(e) => setGstRatePercent(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">SAC Code</label>
                <input
                  type="text"
                  value={sacCode}
                  onChange={(e) => setSacCode(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          {/* Buyer Details */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Bill To (Organizer / Client)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Client / Organization Name *</label>
                <input
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person & Phone</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="Contact"
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                  <input
                    type="tel"
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="Phone"
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Buyer GSTIN</label>
                  <input
                    type="text"
                    value={buyerGstin}
                    onChange={(e) => setBuyerGstin(e.target.value.toUpperCase())}
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Buyer PAN</label>
                  <input
                    type="text"
                    value={buyerPan}
                    onChange={(e) => setBuyerPan(e.target.value.toUpperCase())}
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm uppercase"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Place of Supply State</label>
                  <input
                    type="text"
                    value={buyerStateName}
                    onChange={(e) => setBuyerStateName(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">State Code</label>
                  <input
                    type="text"
                    value={buyerStateCode}
                    onChange={(e) => setBuyerStateCode(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Billing Address</label>
                <input
                  type="text"
                  value={buyerAddress}
                  onChange={(e) => setBuyerAddress(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Service Particulars</h3>
              <button
                type="button"
                onClick={() => setLines([...lines, { description: '', qty: '1', unitLabel: 'Program', rate: '' }])}
                className="text-xs font-semibold text-[#881337] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Line
              </button>
            </div>

            <div className="space-y-2">
              {lines.map((l, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    required
                    value={l.description}
                    onChange={(e) => {
                      const copy = [...lines];
                      copy[idx] = { ...copy[idx], description: e.target.value };
                      setLines(copy);
                    }}
                    placeholder="Description of program / service"
                    className="col-span-12 sm:col-span-6 min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    value={l.qty}
                    onChange={(e) => {
                      const copy = [...lines];
                      copy[idx] = { ...copy[idx], qty: e.target.value };
                      setLines(copy);
                    }}
                    placeholder="Qty"
                    className="col-span-3 sm:col-span-2 min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-xs sm:text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    required
                    value={l.rate}
                    onChange={(e) => {
                      const copy = [...lines];
                      copy[idx] = { ...copy[idx], rate: e.target.value };
                      setLines(copy);
                    }}
                    placeholder="Rate ₹"
                    className="col-span-7 sm:col-span-3 min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-xs sm:text-sm"
                  />
                  <button
                    type="button"
                    disabled={lines.length <= 1}
                    onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    className="col-span-2 sm:col-span-1 min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Discount (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Advance Adjusted (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={advanceAdjusted}
                  onChange={(e) => setAdvanceAdjusted(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium text-slate-700">
              <span>Payment Ticks:</span>
              {(['cash', 'cheque', 'netBanking', 'angadiya'] as const).map((k) => (
                <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ticks[k]}
                    onChange={(e) => setTicks({ ...ticks, [k]: e.target.checked })}
                  />
                  {k === 'netBanking' ? 'Net Banking / UPI' : k.charAt(0).toUpperCase() + k.slice(1)}
                </label>
              ))}
            </div>
          </div>

          {/* Live Calculation Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-600">Taxable / Net Value</span>
              <span className="font-semibold">{formatINR(previewTotals.taxable)}</span>
            </div>
            {invoiceType === 'GST' && (
              previewTotals.intraState ? (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>CGST ({Number(gstRatePercent || 18) / 2}%)</span>
                    <span>{formatINR(previewTotals.cgst)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>SGST ({Number(gstRatePercent || 18) / 2}%)</span>
                    <span>{formatINR(previewTotals.sgst)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-slate-600">
                  <span>IGST ({gstRatePercent || 18}% · Inter-State)</span>
                  <span>{formatINR(previewTotals.igst)}</span>
                </div>
              )
            )}
            <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-200">
              <span>Grand Total</span>
              <span>{formatINR(previewTotals.grandTotal)}</span>
            </div>
            <div className="flex justify-between text-[#881337] font-semibold">
              <span>Balance Payable (after advance)</span>
              <span>{formatINR(previewTotals.balance)}</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice Remark / Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional payment or event note printed on bill"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#881337] px-5 py-2 text-sm font-semibold text-white hover:bg-[#9f1239] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {saving ? 'Generating PDF...' : 'Generate Bill & Download PDF'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
