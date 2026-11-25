'use client';

import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Search, Download, ShieldAlert } from 'lucide-react';
import { mvApi, downloadProtectedPdf } from '@/services/mvApi';
import { useAuth } from '@/features/auth/AuthContext';
import { formatDateDisplay, formatINR } from '@/lib/format';
import { InvoiceCreateModal } from '@/features/invoices/InvoiceCreateModal';
import type { MvInvoice } from '@/types/mv';

export default function InvoicesPage() {
  const { canViewInvoices, canCreateInvoices } = useAuth();
  const [invoices, setInvoices] = useState<MvInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [invoiceType, setInvoiceType] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const loadInvoices = useCallback(async () => {
    if (!canViewInvoices) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await mvApi.listInvoices({
        invoiceType,
        status,
        search: search || undefined
      });
      setInvoices(res.data || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load invoices');
    } finally {
      setLoading(false);
    }
  }, [canViewInvoices, invoiceType, status, search]);

  useEffect(() => {
    const t = setTimeout(() => void loadInvoices(), 200);
    return () => clearTimeout(t);
  }, [loadInvoices]);

  const handleStatusChange = async (id: string, nextStatus: 'ISSUED' | 'PAID' | 'CANCELLED') => {
    try {
      await mvApi.updateInvoiceStatus(id, nextStatus);
      toast.success(`Invoice marked ${nextStatus}`);
      void loadInvoices();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update invoice status');
    }
  };

  if (!canViewInvoices) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-2">
        <ShieldAlert className="mx-auto h-10 w-10 text-slate-400" />
        <h1 className="text-lg font-bold text-slate-900">Restricted Billing Section</h1>
        <p className="text-sm text-slate-500">Invoices are accessible to Owner, Accounts, and Booking Ops roles.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">GST Tax Invoices & Non-GST Bills</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Generate GST Exclusive/Inclusive Tax Invoices or Non-GST bills across configured issuer profiles.
          </p>
        </div>

        {canCreateInvoices && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#881337] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#9f1239]"
          >
            <Plus className="h-4 w-4" />
            Create Bill / Tax Invoice
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="sm:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice no., booking code, party, issuer..."
            className="w-full min-h-[40px] rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
          />
        </div>

        <select
          value={invoiceType}
          onChange={(e) => setInvoiceType(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All Types (GST + Non-GST)</option>
          <option value="GST">GST Tax Invoice Only</option>
          <option value="NON_GST">Non-GST Bills Only</option>
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="ISSUED">Issued</option>
          <option value="PAID">Paid</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Loading invoices...</div>
        ) : invoices.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">No invoices generated yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Invoice No. & Date</th>
                  <th className="px-4 py-3">Type & Issuer</th>
                  <th className="px-4 py-3">Bill To (Buyer)</th>
                  <th className="px-4 py-3">Tax Breakdown</th>
                  <th className="px-4 py-3">Grand Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-mono font-bold text-[#881337]">{inv.invoiceNumber}</p>
                      <p className="text-xs text-slate-500">{formatDateDisplay(inv.invoiceDate)}</p>
                      {inv.bookingCode && <p className="font-mono text-[11px] text-slate-400">{inv.bookingCode}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                          inv.invoiceType === 'GST'
                            ? 'bg-rose-50 text-[#881337] border-rose-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {inv.invoiceType === 'GST' ? `GST (${inv.gstConfig.mode})` : 'NON-GST'}
                      </span>
                      <p className="font-medium text-slate-800 mt-1">{inv.issuer.displayName}</p>
                      {inv.issuer.gstin && <p className="font-mono text-[11px] text-slate-500">{inv.issuer.gstin}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{inv.buyer.name}</p>
                      <p className="text-xs text-slate-500">{inv.buyer.stateName || 'Gujarat'}</p>
                      {inv.buyer.gstin && <p className="font-mono text-[11px] text-slate-400">GSTIN: {inv.buyer.gstin}</p>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <p>Taxable: {formatINR(inv.taxableAmount)}</p>
                      {inv.invoiceType === 'GST' ? (
                        inv.gstConfig.taxType === 'IGST' ? (
                          <p className="text-slate-500">IGST: {formatINR(inv.igstAmount)}</p>
                        ) : (
                          <p className="text-slate-500">
                            CGST {formatINR(inv.cgstAmount)} + SGST {formatINR(inv.sgstAmount)}
                          </p>
                        )
                      ) : (
                        <p className="text-slate-400">Exempt / Non-GST</p>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-bold text-slate-900">{formatINR(inv.grandTotal)}</p>
                      {inv.advanceAdjusted > 0 && (
                        <p className="text-[11px] text-slate-500">Bal: {formatINR(inv.balanceDue)}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {canCreateInvoices ? (
                        <select
                          value={inv.status}
                          onChange={(e) => void handleStatusChange(inv._id, e.target.value as 'ISSUED' | 'PAID' | 'CANCELLED')}
                          className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                        >
                          <option value="ISSUED">ISSUED</option>
                          <option value="PAID">PAID</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                      ) : (
                        <span className="text-xs font-semibold">{inv.status}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          void downloadProtectedPdf(
                            `/api/invoices/${encodeURIComponent(inv._id)}/pdf`,
                            `${inv.invoiceNumber.replace(/\//g, '_')}.pdf`
                          )
                        }
                        className="min-h-[36px] inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <InvoiceCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => void loadInvoices()}
      />
    </div>
  );
}
