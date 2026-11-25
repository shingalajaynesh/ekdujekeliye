'use client';

import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, PhoneCall, CheckCircle2, CalendarClock } from 'lucide-react';
import { mvApi } from '@/services/mvApi';
import { useAuth } from '@/features/auth/AuthContext';
import { BOOKING_STATUS_META, formatDateDisplay, formatINR, todayYmd } from '@/lib/format';
import { BookingModal } from '@/features/bookings/BookingModal';
import { BookingDetailDrawer } from '@/features/bookings/BookingDetailDrawer';
import { InvoiceCreateModal } from '@/features/invoices/InvoiceCreateModal';
import type { BookingStatus, MvBooking } from '@/types/mv';

const PIPELINE_TABS: Array<{ status: BookingStatus; label: string }> = [
  { status: 'INQUIRY', label: 'Active Inquiries' },
  { status: 'TENTATIVE', label: 'Tentative Holds' },
  { status: 'POSTPONED', label: 'Postponed' },
  { status: 'LOST_CANCELLED', label: 'Fail / Cancelled Leads' }
];

export default function InquiriesPage() {
  const { canCreateBookings, canSeeFinancialAmounts } = useAuth();
  const [activeTab, setActiveTab] = useState<BookingStatus>('INQUIRY');
  const [leads, setLeads] = useState<MvBooking[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<MvBooking | null>(null);
  const [drawerBookingId, setDrawerBookingId] = useState<string | null>(null);
  const [invoiceBooking, setInvoiceBooking] = useState<MvBooking | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mvApi.listBookings({ status: activeTab, limit: 150 });
      setLeads(res.data || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load inquiry pipeline');
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  const handleConfirmLead = async (e: React.MouseEvent, lead: MvBooking) => {
    e.stopPropagation();
    try {
      await mvApi.updateBooking(lead._id, { status: 'CONFIRMED' });
      toast.success(`Moved ${lead.bookingCode} to Confirmed Bookings`);
      void loadLeads();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to confirm booking');
    }
  };

  const today = todayYmd();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Inquiry Desk & Lead Follow-Up</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Manage phone inquiries, follow-up reminders, tentative holds, and send instant GU/EN/HI WhatsApp summaries.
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
            Log New Inquiry
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {PIPELINE_TABS.map((t) => (
          <button
            key={t.status}
            type="button"
            onClick={() => setActiveTab(t.status)}
            className={`min-h-[40px] rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === t.status
                ? 'border-[#881337] bg-[#881337] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Loading pipeline...</div>
      ) : leads.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center space-y-2">
          <PhoneCall className="mx-auto h-8 w-8 text-slate-300" />
          <p className="text-sm text-slate-500">No items under {BOOKING_STATUS_META[activeTab].label}.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {leads.map((lead) => {
            const followUpDue = lead.nextFollowUpDate && lead.nextFollowUpDate <= today;
            const lastNote = lead.followUps && lead.followUps.length > 0 ? lead.followUps[0] : null;
            return (
              <div
                key={lead._id}
                onClick={() => setDrawerBookingId(lead._id)}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs hover:border-rose-200 cursor-pointer flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#881337] bg-rose-50 border border-rose-200 rounded-lg px-2 py-0.5">
                      {lead.bookingCode}
                    </span>
                    {lead.nextFollowUpDate && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold border ${
                          followUpDue
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        <CalendarClock className="h-3 w-3" />
                        Call: {formatDateDisplay(lead.nextFollowUpDate)}
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {lead.organizerName || lead.contactPerson || lead.programType}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {lead.programTitle || lead.programType} · {formatDateDisplay(lead.eventDate)} · {lead.timeDisplay}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {lead.city || 'City TBA'} {lead.contactPhone ? `· ${lead.contactPhone}` : ''}
                    </p>
                  </div>

                  {canSeeFinancialAmounts && (lead.agreedRate || 0) > 0 && (
                    <p className="text-xs font-semibold text-slate-700">
                      Discussed Package: {formatINR(lead.totalPayable)}
                    </p>
                  )}

                  {lead.lostReason && activeTab === 'LOST_CANCELLED' && (
                    <p className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600">
                      Reason: {lead.lostReason}
                    </p>
                  )}

                  {lastNote && (
                    <p className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600 line-clamp-2">
                      {formatDateDisplay(lastNote.date)}: {lastNote.note}
                    </p>
                  )}
                </div>

                {canCreateBookings && activeTab !== 'LOST_CANCELLED' && (
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">Click card for wa.me & notes</span>
                    <button
                      type="button"
                      onClick={(e) => void handleConfirmLead(e, lead)}
                      className="min-h-[36px] inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <BookingModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialBooking={editingBooking}
        defaultStatus={activeTab}
        onSaved={() => void loadLeads()}
      />

      <BookingDetailDrawer
        bookingId={drawerBookingId}
        onClose={() => setDrawerBookingId(null)}
        onUpdated={() => void loadLeads()}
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
        onCreated={() => void loadLeads()}
      />
    </div>
  );
}
