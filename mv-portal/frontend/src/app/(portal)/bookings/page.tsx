'use client';

import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Search } from 'lucide-react';
import { mvApi } from '@/services/mvApi';
import { useAuth } from '@/features/auth/AuthContext';
import {
  BOOKING_STATUS_META,
  PAYMENT_STATUS_META,
  POST_STATUS_META,
  formatDateDisplay,
  formatINR
} from '@/lib/format';
import { BookingModal } from '@/features/bookings/BookingModal';
import { BookingDetailDrawer } from '@/features/bookings/BookingDetailDrawer';
import { InvoiceCreateModal } from '@/features/invoices/InvoiceCreateModal';
import type { MvBooking } from '@/types/mv';

export default function BookingsOpsPage() {
  const { settings, canCreateBookings, canSeeFinancialAmounts } = useAuth();
  const [bookings, setBookings] = useState<MvBooking[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [postStatus, setPostStatus] = useState('ALL');
  const [shooterName, setShooterName] = useState('ALL');
  const [month, setMonth] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<MvBooking | null>(null);
  const [drawerBookingId, setDrawerBookingId] = useState<string | null>(null);
  const [invoiceBooking, setInvoiceBooking] = useState<MvBooking | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mvApi.listBookings({
        status,
        paymentStatus,
        postStatus,
        shooterName,
        month: month || undefined,
        search: search || undefined,
        limit: 100
      });
      setBookings(res.data || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load bookings');
    } finally {
      setLoading(false);
    }
  }, [status, paymentStatus, postStatus, shooterName, month, search]);

  useEffect(() => {
    const t = setTimeout(() => void loadBookings(), 200);
    return () => clearTimeout(t);
  }, [loadBookings]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Bookings & Production Sheet</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Track confirmed programs, poster & invitation workflow, riders sent, shooter assignments, and payments.
          </p>
        </div>
        {canCreateBookings && (
          <button
            type="button"
            onClick={() => {
              setEditingBooking(null);
              setModalOpen(true);
            }}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#881337] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#9f1239]"
          >
            <Plus className="h-4 w-4" />
            New Booking
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div className="lg:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, organizer, city, phone..."
            className="w-full min-h-[40px] rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
          />
        </div>

        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="TENTATIVE">Tentative</option>
          <option value="INQUIRY">Inquiry</option>
          <option value="COMPLETED">Completed</option>
          <option value="POSTPONED">Postponed</option>
          <option value="LOST_CANCELLED">Lost / Cancelled</option>
        </select>

        <select
          value={postStatus}
          onChange={(e) => setPostStatus(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All Post Status</option>
          <option value="NOT_READY">Post Pending</option>
          <option value="IN_PROGRESS">Designing</option>
          <option value="READY">Post Ready</option>
          <option value="SENT">Post Sent</option>
        </select>

        <div className="flex gap-2">
          <select
            value={shooterName}
            onChange={(e) => setShooterName(e.target.value)}
            className="flex-1 min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">All Shooters</option>
            {settings?.shooters?.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
          {canSeeFinancialAmounts && (
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              className="flex-1 min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ALL">All Payments</option>
              <option value="UNPAID">Unpaid</option>
              <option value="ADVANCE_PAID">Advance Paid</option>
              <option value="PARTIAL">Partial</option>
              <option value="PAID">Paid</option>
              <option value="FREE">Complimentary</option>
            </select>
          )}
        </div>
      </div>

      {/* Results Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Loading bookings...</div>
        ) : bookings.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">No bookings matched your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Program & Organizer</th>
                  <th className="px-4 py-3">City / Venue</th>
                  {canSeeFinancialAmounts && <th className="px-4 py-3">Finance</th>}
                  <th className="px-4 py-3">Post / Tech / Shoot Ops</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => {
                  const st = BOOKING_STATUS_META[b.status];
                  const pay = b.paymentStatus ? PAYMENT_STATUS_META[b.paymentStatus] : null;
                  const post = b.ops?.postStatus ? POST_STATUS_META[b.ops.postStatus] : null;
                  return (
                    <tr
                      key={b._id}
                      onClick={() => setDrawerBookingId(b._id)}
                      className="hover:bg-rose-50/40 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{formatDateDisplay(b.eventDate)}</p>
                        <p className="text-xs text-slate-500">{b.timeDisplay}</p>
                        <p className="font-mono text-[11px] text-[#881337] mt-0.5">{b.bookingCode}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-semibold text-slate-900">{b.programTitle || b.programType}</p>
                        <p className="text-xs text-slate-600">{b.organizerName || b.contactPerson || '—'}</p>
                        {b.contactPhone && <p className="font-mono text-[11px] text-slate-400">{b.contactPhone}</p>}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-medium text-slate-800">{b.city || 'TBA'}</p>
                        <p className="text-xs text-slate-500 max-w-[200px] truncate">{b.venue || '—'}</p>
                      </td>
                      {canSeeFinancialAmounts && (
                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <p className="font-semibold text-slate-900">{formatINR(b.totalPayable)}</p>
                          <p className="text-[11px] text-slate-500">
                            Paid {formatINR(b.totalReceived)} · Bal {formatINR(b.pendingBalance)}
                          </p>
                          {pay && (
                            <span className={`mt-1 inline-block text-[10px] font-semibold border rounded px-1.5 py-0.5 ${pay.badgeClass}`}>
                              {pay.label}
                            </span>
                          )}
                        </td>
                      )}
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-wrap gap-1">
                          {post && (
                            <span className={`text-[10px] font-semibold border rounded px-1.5 py-0.5 ${post.badgeClass}`}>
                              {post.label}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-semibold border rounded px-1.5 py-0.5 ${
                              b.ops?.soundRiderSent
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            Sound {b.ops?.soundRiderSent ? 'OK' : 'Pending'}
                          </span>
                          <span
                            className={`text-[10px] font-semibold border rounded px-1.5 py-0.5 ${
                              b.ops?.ledRiderSent
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            LED {b.ops?.ledRiderSent ? 'OK' : 'Pending'}
                          </span>
                          {b.ops?.shooterName && (
                            <span className="text-[10px] font-semibold border rounded px-1.5 py-0.5 bg-indigo-50 text-indigo-700 border-indigo-200">
                              {b.ops.shooterName}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                        <span className={`text-[11px] font-semibold border rounded-lg px-2 py-1 ${st.badgeClass}`}>
                          {st.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <BookingModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialBooking={editingBooking}
        onSaved={() => void loadBookings()}
      />

      <BookingDetailDrawer
        bookingId={drawerBookingId}
        onClose={() => setDrawerBookingId(null)}
        onUpdated={() => void loadBookings()}
        onEditBooking={(b) => {
          setEditingBooking(b);
          setModalOpen(true);
        }}
        onCreateInvoice={(b) => {
          setInvoiceBooking(b);
          setInvoiceModalOpen(true);
        }}
      />

      <InvoiceCreateModal
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        prefillBooking={invoiceBooking}
        onCreated={() => void loadBookings()}
      />
    </div>
  );
}
