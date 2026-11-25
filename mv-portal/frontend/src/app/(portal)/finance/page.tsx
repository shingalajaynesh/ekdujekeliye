'use client';

import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ShieldAlert, IndianRupee } from 'lucide-react';
import { mvApi } from '@/services/mvApi';
import { useAuth } from '@/features/auth/AuthContext';
import { formatDateDisplay, formatINR } from '@/lib/format';
import { BookingDetailDrawer } from '@/features/bookings/BookingDetailDrawer';
import { BookingModal } from '@/features/bookings/BookingModal';
import { InvoiceCreateModal } from '@/features/invoices/InvoiceCreateModal';
import type { FinanceSummary, MvBooking } from '@/types/mv';

export default function FinanceLedgerPage() {
  const { canSeeFinanceSummary } = useAuth();
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');

  const [drawerBookingId, setDrawerBookingId] = useState<string | null>(null);
  const [editingBooking, setEditingBooking] = useState<MvBooking | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [invoiceBooking, setInvoiceBooking] = useState<MvBooking | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  const loadSummary = useCallback(async () => {
    if (!canSeeFinanceSummary) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await mvApi.getFinanceSummary({
        month: month || undefined,
        year: !month && year ? year : undefined
      });
      setSummary(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load finance ledger');
    } finally {
      setLoading(false);
    }
  }, [canSeeFinanceSummary, month, year]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  if (!canSeeFinanceSummary) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-2">
        <ShieldAlert className="mx-auto h-10 w-10 text-slate-400" />
        <h1 className="text-lg font-bold text-slate-900">Restricted Financial Ledger</h1>
        <p className="text-sm text-slate-500">Only Owner and Accounts roles can view the payment reconciliation ledger.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Cash / Bank / Angadiya Reconciliation</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Verify receipts across bank accounts, cash custody receivers, and exact Angadiya receiver dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <select
            disabled={Boolean(month)}
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
          >
            <option value="">All Years</option>
            <option value="2026">2026</option>
            <option value="2027">2027</option>
            <option value="2028">2028</option>
          </select>
          {(month || year) && (
            <button
              type="button"
              onClick={() => {
                setMonth('');
                setYear('');
              }}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {loading || !summary ? (
        <div className="py-16 text-center text-sm text-slate-500">Calculating ledger summary...</div>
      ) : (
        <>
          {/* Top KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold uppercase text-slate-500">Confirmed Payable ({summary.confirmedCount})</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatINR(summary.totalPayable)}</p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
              <p className="text-xs font-semibold uppercase text-emerald-700">Total Collected</p>
              <p className="text-2xl font-bold text-emerald-900 mt-1">{formatINR(summary.totalReceived)}</p>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 shadow-xs">
              <p className="text-xs font-semibold uppercase text-[#881337]">Pending Balance</p>
              <p className="text-2xl font-bold text-[#881337] mt-1">{formatINR(summary.totalPending)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs text-xs space-y-1">
              <p className="font-semibold uppercase text-slate-500">Mode Split</p>
              <p className="flex justify-between">
                <span>Bank ({summary.byMode.BANK.count})</span>
                <span className="font-bold">{formatINR(summary.byMode.BANK.amount)}</span>
              </p>
              <p className="flex justify-between">
                <span>Cash ({summary.byMode.CASH.count})</span>
                <span className="font-bold">{formatINR(summary.byMode.CASH.amount)}</span>
              </p>
              <p className="flex justify-between">
                <span>Angadiya ({summary.byMode.ANGADIYA.count})</span>
                <span className="font-bold">{formatINR(summary.byMode.ANGADIYA.amount)}</span>
              </p>
            </div>
          </div>

          {/* 3 Reconciliation Breakdowns */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">By Bank Account</h2>
              {summary.byBankAccount.length > 0 ? (
                summary.byBankAccount.map((row) => (
                  <div key={row.label} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                    <div>
                      <p className="font-semibold text-slate-800">{row.label}</p>
                      <p className="text-slate-400">{row.count} receipts</p>
                    </div>
                    <span className="font-bold text-slate-900">{formatINR(row.amount)}</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">No bank receipts in range.</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">By Cash Receiver</h2>
              {summary.byCashReceiver.length > 0 ? (
                summary.byCashReceiver.map((row) => (
                  <div key={row.receiver} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                    <div>
                      <p className="font-semibold text-slate-800">{row.receiver}</p>
                      <p className="text-slate-400">{row.count} receipts</p>
                    </div>
                    <span className="font-bold text-slate-900">{formatINR(row.amount)}</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">No cash receipts in range.</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">By Angadiya Receiver</h2>
              {summary.byAngadiyaReceiver.length > 0 ? (
                summary.byAngadiyaReceiver.map((row, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                    <div>
                      <p className="font-semibold text-slate-800">{row.receiver}</p>
                      <p className="text-slate-400">{row.firm} · {row.count} receipts</p>
                    </div>
                    <span className="font-bold text-slate-900">{formatINR(row.amount)}</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">No Angadiya receipts in range.</p>
              )}
            </div>
          </div>

          {/* Recent Transactions */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-[#881337]" />
              <h2 className="text-sm font-bold text-slate-900">Recent Payment Receipts</h2>
            </div>
            {summary.recentTransactions.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">No payment transactions recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-3">Receipt Date</th>
                      <th className="px-4 py-3">Booking / Organizer</th>
                      <th className="px-4 py-3">Mode & Custody</th>
                      <th className="px-4 py-3">Installment</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.recentTransactions.map((tx) => (
                      <tr
                        key={tx.id}
                        onClick={() => setDrawerBookingId(tx.bookingId)}
                        className="hover:bg-rose-50/40 cursor-pointer"
                      >
                        <td className="px-4 py-3 whitespace-nowrap">{formatDateDisplay(tx.receivedDate)}</td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs font-bold text-[#881337]">{tx.bookingCode}</span> ·{' '}
                          <span className="font-medium text-slate-800">{tx.organizerName || tx.city || '—'}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">{tx.mode}</span> · {tx.detail}
                        </td>
                        <td className="px-4 py-3 text-xs">{tx.installmentType.replace('_', ' ')}</td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">{formatINR(tx.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <BookingDetailDrawer
        bookingId={drawerBookingId}
        onClose={() => setDrawerBookingId(null)}
        onUpdated={() => void loadSummary()}
        onEditBooking={(b) => {
          setEditingBooking(b);
          setModalOpen(true);
        }}
        onCreateInvoice={(b) => {
          setInvoiceBooking(b);
          setInvoiceModalOpen(true);
        }}
      />

      <BookingModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialBooking={editingBooking}
        onSaved={() => void loadSummary()}
      />

      <InvoiceCreateModal
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        prefillBooking={invoiceBooking}
        onCreated={() => void loadSummary()}
      />
    </div>
  );
}
