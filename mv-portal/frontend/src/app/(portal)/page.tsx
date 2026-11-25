'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronLeft, ChevronRight, Plus, AlertTriangle, Calendar as CalendarIcon, Clock, MapPin } from 'lucide-react';
import { mvApi } from '@/services/mvApi';
import { useAuth } from '@/features/auth/AuthContext';
import { BOOKING_STATUS_META, currentMonthKey, formatDateDisplay, formatINR, todayYmd } from '@/lib/format';
import { BookingModal } from '@/features/bookings/BookingModal';
import { BookingDetailDrawer } from '@/features/bookings/BookingDetailDrawer';
import { InvoiceCreateModal } from '@/features/invoices/InvoiceCreateModal';
import type { MvBooking } from '@/types/mv';

interface CalendarDayBucket {
  count: number;
  activeCount: number;
  hasHardOverlap: boolean;
  hasCityWarning: boolean;
  bookings: MvBooking[];
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, 1))
  );
}

export default function CalendarPage() {
  const { canCreateBookings, canSeeFinancialAmounts } = useAuth();
  const [month, setMonth] = useState(currentMonthKey);
  const [selectedDate, setSelectedDate] = useState(todayYmd);
  const [daysMap, setDaysMap] = useState<Record<string, CalendarDayBucket>>({});
  const [tbdBookings, setTbdBookings] = useState<MvBooking[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<MvBooking | null>(null);
  const [drawerBookingId, setDrawerBookingId] = useState<string | null>(null);
  const [invoiceBooking, setInvoiceBooking] = useState<MvBooking | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mvApi.getCalendar(month);
      setDaysMap(res.data.days || {});
      setTbdBookings(res.data.tbdBookings || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load calendar');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  const calendarCells = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const firstDayWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: Array<{ ymd: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDayWeekday; i++) cells.push({ ymd: null, dayNum: null });
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ ymd: `${month}-${String(d).padStart(2, '0')}`, dayNum: d });
    }
    while (cells.length % 7 !== 0) cells.push({ ymd: null, dayNum: null });
    return cells;
  }, [month]);

  const selectedBucket = daysMap[selectedDate];
  const today = todayYmd();

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Calendar & Day-Time Slots</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Click any date to inspect time-wise slots, travel gaps, ops status, and payments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setMonth((prev) => shiftMonth(prev, -1))}
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-sm font-bold text-slate-900 min-w-[136px] text-center">
              {monthLabel(month)}
            </span>
            <button
              type="button"
              onClick={() => setMonth((prev) => shiftMonth(prev, 1))}
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setMonth(currentMonthKey());
              setSelectedDate(todayYmd());
            }}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Today
          </button>

          {canCreateBookings && (
            <button
              type="button"
              onClick={() => {
                setEditingBooking(null);
                setModalOpen(true);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#881337] px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#9f1239]"
            >
              <Plus className="h-4 w-4" />
              New Booking / Inquiry
            </button>
          )}
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Calendar Grid */}
        <div className="xl:col-span-8 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-xs">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400 pb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          {loading ? (
            <div className="py-24 text-center text-sm text-slate-500">Loading month schedule...</div>
          ) : (
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell.ymd || !cell.dayNum) {
                  return <div key={idx} className="min-h-[78px] sm:min-h-[96px] rounded-xl bg-slate-50/40" />;
                }

                const bucket = daysMap[cell.ymd];
                const isSelected = selectedDate === cell.ymd;
                const isToday = today === cell.ymd;

                return (
                  <button
                    key={cell.ymd}
                    type="button"
                    onClick={() => setSelectedDate(cell.ymd!)}
                    className={`min-h-[78px] sm:min-h-[96px] rounded-xl border p-1.5 sm:p-2 text-left flex flex-col justify-between transition-all ${
                      isSelected
                        ? 'border-[#881337] bg-rose-50/50 ring-2 ring-[#881337]/15'
                        : 'border-slate-200/90 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={`text-xs font-bold inline-flex h-6 w-6 items-center justify-center rounded-full ${
                          isToday ? 'bg-[#881337] text-white' : 'text-slate-700'
                        }`}
                      >
                        {cell.dayNum}
                      </span>

                      {bucket?.hasHardOverlap ? (
                        <span className="h-2.5 w-2.5 rounded-full bg-rose-600" title="Time overlap detected" />
                      ) : bucket?.hasCityWarning ? (
                        <span className="h-2.5 w-2.5 rounded-full bg-amber-500" title="Multiple cities on same day" />
                      ) : null}
                    </div>

                    {bucket && bucket.bookings.length > 0 && (
                      <div className="space-y-1 w-full mt-1">
                        {bucket.bookings.slice(0, 2).map((b) => {
                          const meta = BOOKING_STATUS_META[b.status];
                          return (
                            <div
                              key={b._id}
                              className={`truncate rounded-md border px-1 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                            >
                              {b.city || b.programType}
                            </div>
                          );
                        })}
                        {bucket.bookings.length > 2 && (
                          <div className="text-[10px] font-bold text-[#881337] pl-0.5">
                            +{bucket.bookings.length - 2} more
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Side: Selected Date Timeline + Date TBA Queue */}
        <div className="xl:col-span-4 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#881337]">Day Time Schedule</p>
                <h2 className="text-base font-bold text-slate-900">{formatDateDisplay(selectedDate)}</h2>
              </div>
              {canCreateBookings && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBooking(null);
                    setModalOpen(true);
                  }}
                  className="min-h-[38px] rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  + Add on Day
                </button>
              )}
            </div>

            {selectedBucket && (selectedBucket.hasHardOverlap || selectedBucket.hasCityWarning) && (
              <div
                className={`rounded-xl border p-2.5 text-xs flex items-center gap-2 ${
                  selectedBucket.hasHardOverlap
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  {selectedBucket.hasHardOverlap
                    ? 'Overlapping time slots exist on this date.'
                    : 'Multiple same-day programs — verify transit time between cities.'}
                </span>
              </div>
            )}

            {selectedBucket && selectedBucket.bookings.length > 0 ? (
              <div className="space-y-2.5">
                {selectedBucket.bookings.map((b) => {
                  const meta = BOOKING_STATUS_META[b.status];
                  return (
                    <button
                      key={b._id}
                      type="button"
                      onClick={() => setDrawerBookingId(b._id)}
                      className="w-full text-left rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-rose-50/40 hover:border-rose-200 p-3 space-y-1.5 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#881337]">{b.bookingCode}</span>
                        <span className={`text-[10px] font-bold border rounded-md px-1.5 py-0.5 ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {b.programTitle || b.programType}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {b.timeDisplay}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {b.city || 'City TBA'}
                        </span>
                      </div>
                      {canSeeFinancialAmounts && (b.totalPayable || 0) > 0 && (
                        <p className="text-[11px] text-slate-500">
                          Fee: {formatINR(b.totalPayable)} · Received: {formatINR(b.totalReceived)} · Bal:{' '}
                          <span className="font-semibold text-slate-800">{formatINR(b.pendingBalance)}</span>
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="py-10 text-center space-y-2">
                <CalendarIcon className="mx-auto h-8 w-8 text-slate-300" />
                <p className="text-xs text-slate-500">No programs or inquiries scheduled on {formatDateDisplay(selectedDate)}.</p>
              </div>
            )}
          </div>

          {/* Date TBA Backlog */}
          {tbdBookings.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Date TBA Inquiries ({tbdBookings.length})
              </h3>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {tbdBookings.map((b) => (
                  <button
                    key={b._id}
                    type="button"
                    onClick={() => setDrawerBookingId(b._id)}
                    className="w-full text-left rounded-xl border border-slate-200 px-3 py-2 hover:bg-slate-50 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {b.organizerName || b.contactPerson || b.programType}
                      </p>
                      <p className="text-slate-500 truncate">
                        {b.programType} · {b.city || 'City TBA'}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#881337] shrink-0">{b.bookingCode}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <BookingModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialBooking={editingBooking}
        defaultDate={selectedDate}
        onSaved={() => void loadCalendar()}
      />

      <BookingDetailDrawer
        bookingId={drawerBookingId}
        onClose={() => setDrawerBookingId(null)}
        onUpdated={() => void loadCalendar()}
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
        onCreated={() => void loadCalendar()}
      />
    </div>
  );
}
