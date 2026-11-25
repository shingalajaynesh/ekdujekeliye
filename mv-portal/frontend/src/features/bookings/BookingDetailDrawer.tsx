'use client';

import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  X,
  Edit3,
  Trash2,
  Download,
  Send,
  Copy,
  Plus,
  AlertTriangle,
  IndianRupee,
  FileSpreadsheet,
  MessageSquare,
  CheckCircle2,
  ClipboardCheck
} from 'lucide-react';
import { mvApi, downloadProtectedPdf } from '@/services/mvApi';
import { useAuth } from '@/features/auth/AuthContext';
import {
  BOOKING_STATUS_META,
  PAYMENT_STATUS_META,
  POST_STATUS_META,
  formatDateDisplay,
  formatDateTimeShort,
  formatINR,
  todayYmd
} from '@/lib/format';
import type { BookingOps, InstallmentType, MvBooking, MvInvoice, PaymentMode } from '@/types/mv';

interface BookingDetailDrawerProps {
  bookingId: string | null;
  onClose: () => void;
  onUpdated: () => void;
  onEditBooking: (booking: MvBooking) => void;
  onCreateInvoice: (booking: MvBooking) => void;
}

type DrawerTab = 'ops' | 'payments' | 'messaging' | 'docs';

const MESSAGE_STAGE_OPTIONS = [
  { id: 'INQUIRY_SUMMARY', label: '1. Inquiry Discussion Summary' },
  { id: 'CONFIRM_WITH_PAYMENT', label: '2. Confirm (With Payment Details)' },
  { id: 'CONFIRM_WITHOUT_PAYMENT', label: '3. Confirm (Date & Event Only)' },
  { id: 'POST_DESIGNER_BRIEF', label: '4. Post Designer Brief (Internal)' },
  { id: 'TECH_RIDER_SHARE', label: '5. Sound & LED Rider Share Note' },
  { id: 'POST_EVENT_GREETING', label: '6. Post-Event Thank You' }
] as const;

function buildWaLink(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  if (!normalized) return `https://wa.me/?text=${encodeURIComponent(message)}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function BookingDetailDrawer({
  bookingId,
  onClose,
  onUpdated,
  onEditBooking,
  onCreateInvoice
}: BookingDetailDrawerProps) {
  const {
    settings,
    canCreateBookings,
    canDeleteBookings,
    canSeeFinancialAmounts,
    canAddPayments,
    canDeletePayments,
    canViewInvoices,
    canCreateInvoices
  } = useAuth();

  const [tab, setTab] = useState<DrawerTab>('ops');
  const [booking, setBooking] = useState<MvBooking | null>(null);
  const [linkedInvoices, setLinkedInvoices] = useState<MvInvoice[]>([]);
  const [loading, setLoading] = useState(false);

  // Ops local editable state
  const [opsDraft, setOpsDraft] = useState<BookingOps | null>(null);
  const [savingOps, setSavingOps] = useState(false);

  // Follow-up state
  const [followUpNote, setFollowUpNote] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');

  // Payment form state
  const [installmentType, setInstallmentType] = useState<InstallmentType>('ADVANCE');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [receivedDate, setReceivedDate] = useState(todayYmd());
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('BANK');
  const [bankAccountId, setBankAccountId] = useState('');
  const [bankSubMode, setBankSubMode] = useState('NEFT/RTGS/IMPS');
  const [referenceNo, setReferenceNo] = useState('');
  const [cashReceiver, setCashReceiver] = useState('');
  const [cashLocation, setCashLocation] = useState('');
  const [angadiyaFirm, setAngadiyaFirm] = useState('');
  const [angadiyaReceivedBy, setAngadiyaReceivedBy] = useState('');
  const [angadiyaReceivedDate, setAngadiyaReceivedDate] = useState(todayYmd());
  const [angadiyaTokenNo, setAngadiyaTokenNo] = useState('');
  const [angadiyaFromCity, setAngadiyaFromCity] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [autoConfirm, setAutoConfirm] = useState(true);
  const [savingPayment, setSavingPayment] = useState(false);

  // Messaging state
  const [msgStage, setMsgStage] = useState<string>('INQUIRY_SUMMARY');
  const [msgLang, setMsgLang] = useState<'gu' | 'en' | 'hi'>('gu');
  const [msgBankId, setMsgBankId] = useState('');
  const [includePhotoLink, setIncludePhotoLink] = useState(true);
  const [msgText, setMsgText] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [officePhone, setOfficePhone] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Greeting PDF controls
  const [greetingType, setGreetingType] = useState<'WELCOME' | 'APPRECIATION'>('WELCOME');
  const [greetingLang, setGreetingLang] = useState<'bilingual' | 'gu' | 'en' | 'hi'>('bilingual');

  const loadBooking = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    try {
      const [bRes, invRes] = await Promise.all([
        mvApi.getBooking(bookingId),
        canViewInvoices ? mvApi.listInvoices({ bookingId }) : Promise.resolve({ success: true, data: [] as MvInvoice[] })
      ]);
      setBooking(bRes.data);
      setOpsDraft(bRes.data.ops);
      setLinkedInvoices(invRes.data);
      setMsgBankId(bRes.data.preferredBankAccountId || settings?.bankAccounts?.find((b) => b.isDefault)?.id || '');
      setBankAccountId(bRes.data.preferredBankAccountId || settings?.bankAccounts?.find((b) => b.isDefault)?.id || '');
      if (bRes.data.status === 'CONFIRMED') {
        setMsgStage(bRes.data.totalPayable && bRes.data.totalPayable > 0 ? 'CONFIRM_WITH_PAYMENT' : 'CONFIRM_WITHOUT_PAYMENT');
      } else if (bRes.data.status === 'COMPLETED') {
        setMsgStage('POST_EVENT_GREETING');
      } else {
        setMsgStage('INQUIRY_SUMMARY');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load booking');
      onClose();
    } finally {
      setLoading(false);
    }
  }, [bookingId, canViewInvoices, onClose, settings?.bankAccounts]);

  useEffect(() => {
    if (bookingId) {
      setTab('ops');
      void loadBooking();
    }
  }, [bookingId, loadBooking]);

  const loadMessagePreview = useCallback(async () => {
    if (!bookingId || !booking) return;
    setLoadingPreview(true);
    try {
      const res = await mvApi.previewMessage(bookingId, {
        stage: msgStage,
        language: msgLang,
        bankAccountId: msgBankId,
        includePhotoLink
      });
      setMsgText(res.data.text);
      setClientPhone(res.data.clientPhone);
      setOfficePhone(res.data.officePhone);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to generate message preview');
    } finally {
      setLoadingPreview(false);
    }
  }, [bookingId, booking, msgStage, msgLang, msgBankId, includePhotoLink]);

  useEffect(() => {
    if (tab === 'messaging' && bookingId && booking) {
      void loadMessagePreview();
    }
  }, [tab, loadMessagePreview, bookingId, booking]);

  if (!bookingId) return null;

  const handleSaveOps = async () => {
    if (!booking || !opsDraft) return;
    setSavingOps(true);
    try {
      const res = await mvApi.updateBooking(booking._id, { ops: opsDraft });
      setBooking(res.data);
      setOpsDraft(res.data.ops);
      toast.success('Operations workflow updated');
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update ops');
    } finally {
      setSavingOps(false);
    }
  };

  const handleAddFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !followUpNote.trim()) return;
    try {
      const res = await mvApi.addFollowUp(booking._id, {
        date: todayYmd(),
        note: followUpNote.trim(),
        nextFollowUpDate: nextFollowUpDate || undefined
      });
      setBooking(res.data);
      setFollowUpNote('');
      setNextFollowUpDate('');
      toast.success('Follow-up logged');
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to add follow-up');
    }
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    const amt = Number(paymentAmount);
    if (!amt || amt <= 0) {
      toast.error('Enter a valid positive payment amount.');
      return;
    }
    if (paymentMode === 'CASH' && !cashReceiver.trim()) {
      toast.error('Enter who received the cash payment.');
      return;
    }
    if (paymentMode === 'ANGADIYA' && (!angadiyaReceivedBy.trim() || !angadiyaReceivedDate)) {
      toast.error('Enter who received the Angadiya and the received date.');
      return;
    }

    setSavingPayment(true);
    try {
      const selectedBank = settings?.bankAccounts?.find((b) => b.id === bankAccountId);
      const res = await mvApi.addPayment(booking._id, {
        installmentType,
        amount: amt,
        receivedDate,
        mode: paymentMode,
        bankAccountId: paymentMode === 'BANK' ? bankAccountId : '',
        bankLabel: paymentMode === 'BANK' ? (selectedBank?.label || '') : '',
        bankSubMode: paymentMode === 'BANK' ? bankSubMode : '',
        referenceNo: paymentMode === 'BANK' ? referenceNo : '',
        cashReceiver: paymentMode === 'CASH' ? cashReceiver.trim() : '',
        cashLocation: paymentMode === 'CASH' ? cashLocation.trim() : '',
        angadiyaFirm: paymentMode === 'ANGADIYA' ? angadiyaFirm.trim() : '',
        angadiyaReceivedBy: paymentMode === 'ANGADIYA' ? angadiyaReceivedBy.trim() : '',
        angadiyaReceivedDate: paymentMode === 'ANGADIYA' ? angadiyaReceivedDate : '',
        angadiyaTokenNo: paymentMode === 'ANGADIYA' ? angadiyaTokenNo.trim() : '',
        angadiyaFromCity: paymentMode === 'ANGADIYA' ? angadiyaFromCity.trim() : '',
        notes: paymentNotes.trim(),
        autoConfirm
      });
      setBooking(res.data);
      setPaymentAmount('');
      setReferenceNo('');
      setAngadiyaTokenNo('');
      setPaymentNotes('');
      toast.success(`Recorded ${formatINR(amt)} (${paymentMode})`);
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to record payment');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleDeletePayment = async (paymentId: string) => {
    if (!booking || !window.confirm('Delete this payment receipt from the ledger?')) return;
    try {
      const res = await mvApi.deletePayment(booking._id, paymentId);
      setBooking(res.data);
      toast.success('Payment entry removed');
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete payment');
    }
  };

  const handleDeleteBooking = async () => {
    if (!booking || !window.confirm(`Archive booking ${booking.bookingCode}?`)) return;
    try {
      await mvApi.deleteBooking(booking._id);
      toast.success(`Archived ${booking.bookingCode}`);
      onUpdated();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete booking');
    }
  };

  const handleOpenWhatsApp = async (target: 'client' | 'office') => {
    if (!booking || !msgText.trim()) return;
    const phone = target === 'office' ? officePhone : clientPhone;
    if (!phone) {
      toast.error(`No ${target === 'office' ? 'office desk' : 'client'} phone number available.`);
      return;
    }
    window.open(buildWaLink(phone, msgText), '_blank', 'noopener,noreferrer');
    try {
      const res = await mvApi.logMessage(booking._id, {
        stage: msgStage,
        language: msgLang,
        targetPhone: phone
      });
      setBooking(res.data);
    } catch {
      // Non-blocking audit log
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(msgText);
      toast.success('WhatsApp message copied to clipboard');
    } catch {
      toast.error('Copy failed');
    }
  };

  const handleDownloadGreeting = async () => {
    if (!booking) return;
    try {
      await downloadProtectedPdf(
        `/api/documents/greetings/${encodeURIComponent(booking._id)}?type=${greetingType}&lang=${greetingLang}`,
        `${booking.bookingCode}_${greetingType}_${greetingLang}.pdf`
      );
      toast.success('Greeting PDF downloaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to download greeting PDF');
    }
  };

  const statusMeta = booking ? BOOKING_STATUS_META[booking.status] : null;
  const payMeta = booking?.paymentStatus ? PAYMENT_STATUS_META[booking.paymentStatus] : null;
  const postMeta = booking?.ops?.postStatus ? POST_STATUS_META[booking.ops.postStatus] : null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/45 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-[#FAF9F6] flex items-start justify-between gap-3">
          {booking ? (
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#881337] bg-rose-50 border border-rose-200 rounded-lg px-2 py-0.5">
                  {booking.bookingCode}
                </span>
                {statusMeta && (
                  <span className={`text-xs font-semibold border rounded-lg px-2 py-0.5 ${statusMeta.badgeClass}`}>
                    {statusMeta.label}
                  </span>
                )}
                {canSeeFinancialAmounts && payMeta && (
                  <span className={`text-xs font-semibold border rounded-lg px-2 py-0.5 ${payMeta.badgeClass}`}>
                    {payMeta.label}
                  </span>
                )}
                {postMeta && (
                  <span className={`text-xs font-semibold border rounded-lg px-2 py-0.5 ${postMeta.badgeClass}`}>
                    {postMeta.label}
                  </span>
                )}
              </div>
              <h2 className="text-lg font-bold text-slate-900 truncate">
                {booking.programTitle || booking.programType}
              </h2>
              <p className="text-xs text-slate-600">
                {formatDateDisplay(booking.eventDate)} · {booking.timeDisplay} · {booking.city || 'City TBA'}
                {booking.organizerName ? ` · ${booking.organizerName}` : ''}
              </p>
            </div>
          ) : (
            <div className="h-12" />
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            {booking && canCreateBookings && (
              <button
                type="button"
                onClick={() => onEditBooking(booking)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </button>
            )}
            {booking && canDeleteBookings && (
              <button
                type="button"
                onClick={() => void handleDeleteBooking()}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                title="Archive booking"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70"
              aria-label="Close drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex overflow-x-auto border-b border-slate-200 bg-white px-4 gap-1 shrink-0">
          {[
            { id: 'ops' as const, label: 'Overview & Ops', icon: ClipboardCheck, show: true },
            { id: 'payments' as const, label: 'Bank / Cash / Angadiya', icon: IndianRupee, show: canSeeFinancialAmounts },
            { id: 'messaging' as const, label: 'wa.me (GU/EN/HI)', icon: MessageSquare, show: true },
            { id: 'docs' as const, label: 'Invoices & Greetings', icon: FileSpreadsheet, show: true }
          ]
            .filter((t) => t.show)
            .map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                    active
                      ? 'border-[#881337] text-[#881337]'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading || !booking ? (
            <div className="py-16 text-center text-sm text-slate-500">Loading booking details...</div>
          ) : (
            <>
              {tab === 'ops' && opsDraft && (
                <div className="space-y-5">
                  {booking.conflictSummary && booking.conflictSummary.conflicts.length > 0 && (
                    <div
                      className={`rounded-xl border p-3 text-xs space-y-1 ${
                        booking.conflictSummary.hasHardOverlap
                          ? 'bg-rose-50 border-rose-200 text-rose-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4" />
                        Calendar Overlap / Multi-Program Day Notice
                      </div>
                      {booking.conflictSummary.conflicts.map((c) => (
                        <p key={c.bookingId}>
                          {c.bookingCode} · {c.programTitle} · {c.city} ({c.timeDisplay})
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Contact & Venue Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
                    <div>
                      <p className="text-slate-400 font-semibold uppercase">Contact & Phone</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {booking.contactPerson || booking.organizerName || '—'}
                      </p>
                      <p className="font-mono text-slate-700">{booking.contactPhone || 'No phone'}</p>
                      {booking.alternatePhone && <p className="font-mono text-slate-500">Alt: {booking.alternatePhone}</p>}
                    </div>
                    <div>
                      <p className="text-slate-400 font-semibold uppercase">Venue & Hospitality</p>
                      <p className="font-semibold text-slate-900 mt-0.5">{booking.venue || booking.city || 'TBA'}</p>
                      <p className="text-slate-600">{booking.venueAddress || 'Address not logged'}</p>
                      <p className="text-slate-500 mt-0.5">
                        Travel: {booking.transportationMode} · Hotel: {booking.hotelScope}
                      </p>
                    </div>
                  </div>

                  {/* Production & Ops Checklist */}
                  <div className="rounded-xl border border-slate-200 p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Design, Tech Rider & Shooting Operations
                      </h3>
                      <button
                        type="button"
                        disabled={savingOps}
                        onClick={() => void handleSaveOps()}
                        className="min-h-[38px] rounded-xl bg-[#881337] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#9f1239] disabled:opacity-60"
                      >
                        {savingOps ? 'Saving...' : 'Save Ops Checklist'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Post / Poster Status</label>
                        <select
                          value={opsDraft.postStatus}
                          onChange={(e) => setOpsDraft({ ...opsDraft, postStatus: e.target.value as BookingOps['postStatus'] })}
                          className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="NOT_READY">Not Ready / Pending</option>
                          <option value="IN_PROGRESS">Designing in Progress</option>
                          <option value="READY">Post Ready</option>
                          <option value="SENT">Post Sent to Client</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Invitation Video</label>
                        <select
                          value={opsDraft.invitationVideoStatus}
                          onChange={(e) =>
                            setOpsDraft({
                              ...opsDraft,
                              invitationVideoStatus: e.target.value as BookingOps['invitationVideoStatus']
                            })
                          }
                          className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="NOT_REQUIRED">Not Required</option>
                          <option value="PENDING_SHOOT">Pending Shoot</option>
                          <option value="SHOOTING">Shooting</option>
                          <option value="READY">Video Ready</option>
                          <option value="SENT">Video Sent</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Shooter</label>
                        <select
                          value={opsDraft.shooterName || ''}
                          onChange={(e) => setOpsDraft({ ...opsDraft, shooterName: e.target.value })}
                          className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="">Unassigned</option>
                          {settings?.shooters?.filter((s) => s.isActive !== false).map((s) => (
                            <option key={s.id} value={s.name}>
                              {s.name} ({s.specialty})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Backup Shooter</label>
                        <input
                          type="text"
                          value={opsDraft.backupShooterName || ''}
                          onChange={(e) => setOpsDraft({ ...opsDraft, backupShooterName: e.target.value })}
                          placeholder="Optional assistant"
                          className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Shoot Status</label>
                        <select
                          value={opsDraft.shootStatus}
                          onChange={(e) => setOpsDraft({ ...opsDraft, shootStatus: e.target.value as BookingOps['shootStatus'] })}
                          className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="PENDING">Pending</option>
                          <option value="SCHEDULED">Scheduled</option>
                          <option value="DONE">Shoot Done</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Video Edit / Instagram Status</label>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={opsDraft.editStatus}
                            onChange={(e) => setOpsDraft({ ...opsDraft, editStatus: e.target.value as BookingOps['editStatus'] })}
                            className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs"
                          >
                            <option value="PENDING">Edit: Pending</option>
                            <option value="IN_PROGRESS">Edit: Doing</option>
                            <option value="DONE">Edit: Done</option>
                          </select>
                          <select
                            value={opsDraft.instaPostStatus}
                            onChange={(e) =>
                              setOpsDraft({ ...opsDraft, instaPostStatus: e.target.value as BookingOps['instaPostStatus'] })
                            }
                            className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs"
                          >
                            <option value="PENDING">Insta: Pending</option>
                            <option value="POSTED">Insta: Posted</option>
                          </select>
                        </div>
                      </div>

                      <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 bg-slate-50/70">
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={opsDraft.soundRiderSent}
                              onChange={(e) => setOpsDraft({ ...opsDraft, soundRiderSent: e.target.checked })}
                            />
                            Sound Rider PDF Sent
                          </label>
                          <button
                            type="button"
                            onClick={() => void downloadProtectedPdf('/api/documents/riders/sound.pdf', 'SOUND_REQ_Manish_Vaghasiya.pdf')}
                            className="text-xs font-semibold text-[#881337] hover:underline inline-flex items-center gap-1"
                          >
                            <Download className="h-3.5 w-3.5" />
                            PDF
                          </button>
                        </div>

                        <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 bg-slate-50/70">
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={opsDraft.ledRiderSent}
                              onChange={(e) =>
                                setOpsDraft({ ...opsDraft, ledRiderSent: e.target.checked })
                              }
                            />
                            LED & Video Rider PDF Sent
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              void downloadProtectedPdf('/api/documents/riders/led.pdf', 'LED_VIDEO_PHOTO_REQ_Manish_Vaghasiya.pdf')
                            }
                            className="text-xs font-semibold text-[#881337] hover:underline inline-flex items-center gap-1"
                          >
                            <Download className="h-3.5 w-3.5" />
                            PDF
                          </button>
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Post Designer Instructions</label>
                        <input
                          type="text"
                          value={opsDraft.postNotes || ''}
                          onChange={(e) => setOpsDraft({ ...opsDraft, postNotes: e.target.value })}
                          placeholder="Organizer names, guest names, logo placement notes..."
                          className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Invitation Video URL</label>
                        <input
                          type="url"
                          value={opsDraft.invitationVideoUrl || ''}
                          onChange={(e) => setOpsDraft({ ...opsDraft, invitationVideoUrl: e.target.value })}
                          placeholder="Drive / Reel link"
                          className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">EDKL Agreement / Drive Delivery Link</label>
                        <input
                          type="text"
                          value={opsDraft.mediaDeliveryLink || ''}
                          onChange={(e) => setOpsDraft({ ...opsDraft, mediaDeliveryLink: e.target.value })}
                          placeholder="Delivered photos/videos link"
                          className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Follow-up Calls Log */}
                  <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Inquiry Follow-Up Log</h3>
                    {canCreateBookings && (
                      <form onSubmit={handleAddFollowUp} className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={followUpNote}
                          onChange={(e) => setFollowUpNote(e.target.value)}
                          placeholder="Spoke with organizer regarding date / hall / advance..."
                          className="flex-1 min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                        <input
                          type="date"
                          value={nextFollowUpDate}
                          onChange={(e) => setNextFollowUpDate(e.target.value)}
                          className="min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                          title="Next follow-up reminder"
                        />
                        <button
                          type="submit"
                          className="min-h-[40px] inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Log
                        </button>
                      </form>
                    )}

                    {booking.followUps && booking.followUps.length > 0 ? (
                      <div className="space-y-2">
                        {booking.followUps.map((f) => (
                          <div key={f._id} className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs">
                            <div className="flex justify-between text-slate-500">
                              <span className="font-semibold text-slate-700">{formatDateDisplay(f.date)}</span>
                              <span>{f.createdBy}</span>
                            </div>
                            <p className="text-slate-800 mt-0.5">{f.note}</p>
                            {f.nextFollowUpDate && (
                              <p className="text-[#881337] font-medium mt-0.5">
                                Next Call: {formatDateDisplay(f.nextFollowUpDate)}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No follow-up logs recorded yet.</p>
                    )}
                  </div>

                  {/* Schedule Change History */}
                  {booking.timeHistory && booking.timeHistory.length > 0 && (
                    <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Date / Time Adjustment History
                      </h3>
                      <div className="space-y-2">
                        {booking.timeHistory.map((h, idx) => (
                          <div key={idx} className="rounded-xl bg-amber-50/60 border border-amber-200 px-3 py-2 text-xs">
                            <p className="font-medium text-slate-800">
                              {h.previousDate} ({h.previousTime}) → {h.newDate} ({h.newTime})
                            </p>
                            {h.reason && <p className="text-slate-600 mt-0.5">Reason: {h.reason}</p>}
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              By {h.changedBy} · {formatDateTimeShort(h.changedAt)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {tab === 'payments' && canSeeFinancialAmounts && (
                <div className="space-y-5">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold text-slate-500 uppercase">Total Payable</p>
                      <p className="text-lg font-bold text-slate-900 mt-0.5">{formatINR(booking.totalPayable)}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                      <p className="text-[11px] font-semibold text-emerald-700 uppercase">Received</p>
                      <p className="text-lg font-bold text-emerald-800 mt-0.5">{formatINR(booking.totalReceived)}</p>
                    </div>
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                      <p className="text-[11px] font-semibold text-rose-700 uppercase">Pending</p>
                      <p className="text-lg font-bold text-[#881337] mt-0.5">{formatINR(booking.pendingBalance)}</p>
                    </div>
                  </div>

                  {canAddPayments && (
                    <form onSubmit={handleAddPayment} className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Record Installment (Bank / Cash / Angadiya)
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Installment Type</label>
                          <select
                            value={installmentType}
                            onChange={(e) => setInstallmentType(e.target.value as InstallmentType)}
                            className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                          >
                            <option value="ADVANCE">Advance</option>
                            <option value="MID_PAYMENT">Mid Payment</option>
                            <option value="FINAL_BALANCE">Final Balance</option>
                            <option value="TRAVEL">Travel Reimbursement</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹) *</label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={paymentAmount}
                            onChange={(e) => setPaymentAmount(e.target.value)}
                            placeholder="50000"
                            className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Receipt Date *</label>
                          <input
                            type="date"
                            required
                            value={receivedDate}
                            onChange={(e) => setReceivedDate(e.target.value)}
                            className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {(['BANK', 'CASH', 'ANGADIYA'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPaymentMode(m)}
                            className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-colors ${
                              paymentMode === m
                                ? 'border-[#881337] bg-[#881337] text-white'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {m === 'BANK' ? 'Bank Transfer / UPI' : m === 'CASH' ? 'Cash Handover' : 'Angadiya'}
                          </button>
                        ))}
                      </div>

                      {paymentMode === 'BANK' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Which Bank Account?</label>
                            <select
                              value={bankAccountId}
                              onChange={(e) => setBankAccountId(e.target.value)}
                              className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                            >
                              {settings?.bankAccounts?.filter((b) => b.isActive !== false).map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.label} · {b.bankName}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Transfer Method</label>
                            <select
                              value={bankSubMode}
                              onChange={(e) => setBankSubMode(e.target.value)}
                              className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                            >
                              <option value="NEFT/RTGS/IMPS">NEFT / RTGS / IMPS</option>
                              <option value="UPI">UPI</option>
                              <option value="Cheque">Cheque</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">UTR / Cheque No.</label>
                            <input
                              type="text"
                              value={referenceNo}
                              onChange={(e) => setReferenceNo(e.target.value)}
                              placeholder="Optional reference"
                              className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                            />
                          </div>
                        </div>
                      )}

                      {paymentMode === 'CASH' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-emerald-50/60 p-3 rounded-xl border border-emerald-200">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Cash Received By *</label>
                            <input
                              list="mv-cash-receivers"
                              type="text"
                              required
                              value={cashReceiver}
                              onChange={(e) => setCashReceiver(e.target.value)}
                              placeholder="Select or type person name"
                              className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                            />
                            <datalist id="mv-cash-receivers">
                              {settings?.cashReceivers?.map((name) => (
                                <option key={name} value={name} />
                              ))}
                            </datalist>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Location / Office Note</label>
                            <input
                              type="text"
                              value={cashLocation}
                              onChange={(e) => setCashLocation(e.target.value)}
                              placeholder="e.g. Surat Office / Program Venue"
                              className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                            />
                          </div>
                        </div>
                      )}

                      {paymentMode === 'ANGADIYA' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-amber-50/70 p-3 rounded-xl border border-amber-200">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Angadiya Firm</label>
                            <input
                              list="mv-angadiya-firms"
                              type="text"
                              value={angadiyaFirm}
                              onChange={(e) => setAngadiyaFirm(e.target.value)}
                              placeholder="Firm name"
                              className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                            />
                            <datalist id="mv-angadiya-firms">
                              {settings?.angadiyaPartners?.filter((a) => a.isActive !== false).map((a) => (
                                <option key={a.id} value={a.firmName} />
                              ))}
                            </datalist>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Who Received Angadiya? *</label>
                            <input
                              list="mv-cash-receivers"
                              type="text"
                              required
                              value={angadiyaReceivedBy}
                              onChange={(e) => setAngadiyaReceivedBy(e.target.value)}
                              placeholder="Person who collected Angadiya"
                              className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Exact Angadiya Received Date *</label>
                            <input
                              type="date"
                              required
                              value={angadiyaReceivedDate}
                              onChange={(e) => setAngadiyaReceivedDate(e.target.value)}
                              className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">Token / Chitti No.</label>
                              <input
                                type="text"
                                value={angadiyaTokenNo}
                                onChange={(e) => setAngadiyaTokenNo(e.target.value)}
                                className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">From City</label>
                              <input
                                type="text"
                                value={angadiyaFromCity}
                                onChange={(e) => setAngadiyaFromCity(e.target.value)}
                                className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm"
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                        <input
                          type="text"
                          value={paymentNotes}
                          onChange={(e) => setPaymentNotes(e.target.value)}
                          placeholder="Optional payment remark..."
                          className="flex-1 min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                        {(booking.status === 'INQUIRY' || booking.status === 'TENTATIVE') && (
                          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              checked={autoConfirm}
                              onChange={(e) => setAutoConfirm(e.target.checked)}
                            />
                            Auto-Confirm Booking
                          </label>
                        )}
                        <button
                          type="submit"
                          disabled={savingPayment}
                          className="min-h-[40px] rounded-xl bg-[#881337] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9f1239] disabled:opacity-60 shrink-0"
                        >
                          {savingPayment ? 'Recording...' : '+ Add Payment'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Ledger List */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Recorded Installments ({booking.payments?.length || 0})
                    </h3>
                    {booking.payments && booking.payments.length > 0 ? (
                      booking.payments.map((p) => (
                        <div
                          key={p._id}
                          className="rounded-xl border border-slate-200 bg-white p-3 flex items-start justify-between gap-3"
                        >
                          <div className="space-y-0.5 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-slate-900">{formatINR(p.amount)}</span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                                {p.installmentType.replace('_', ' ')}
                              </span>
                              <span className="rounded-md bg-rose-50 text-[#881337] px-2 py-0.5 font-semibold">
                                {p.mode}
                              </span>
                            </div>
                            <p className="text-slate-600">
                              Date: {formatDateDisplay(p.receivedDate)}
                              {p.mode === 'BANK' && ` · ${p.bankLabel || 'Bank'} (${p.bankSubMode || 'Transfer'})${p.referenceNo ? ` · Ref: ${p.referenceNo}` : ''}`}
                              {p.mode === 'CASH' && ` · Cash Receiver: ${p.cashReceiver}${p.cashLocation ? ` (${p.cashLocation})` : ''}`}
                              {p.mode === 'ANGADIYA' &&
                                ` · ${p.angadiyaFirm || 'Angadiya'} · Collected by ${p.angadiyaReceivedBy} on ${formatDateDisplay(p.angadiyaReceivedDate)}${p.angadiyaTokenNo ? ` · Token: ${p.angadiyaTokenNo}` : ''}`}
                            </p>
                            {p.notes && <p className="text-slate-500">{p.notes}</p>}
                          </div>
                          {canDeletePayments && (
                            <button
                              type="button"
                              onClick={() => void handleDeletePayment(p._id)}
                              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                              title="Remove installment"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-500">No payments recorded yet.</p>
                    )}
                  </div>
                </div>
              )}

              {tab === 'messaging' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/50">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Workflow Message Stage</label>
                        <select
                          value={msgStage}
                          onChange={(e) => setMsgStage(e.target.value)}
                          className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
                        >
                          {MESSAGE_STAGE_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Language</label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: 'gu' as const, label: 'ગુજરાતી' },
                            { id: 'en' as const, label: 'English' },
                            { id: 'hi' as const, label: 'हिन्दी' }
                          ].map((l) => (
                            <button
                              key={l.id}
                              type="button"
                              onClick={() => setMsgLang(l.id)}
                              className={`min-h-[40px] rounded-xl border text-xs font-semibold ${
                                msgLang === l.id
                                  ? 'border-[#881337] bg-[#881337] text-white'
                                  : 'border-slate-200 bg-white text-slate-700'
                              }`}
                            >
                              {l.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {msgStage === 'CONFIRM_WITH_PAYMENT' && (
                        <div className="flex-1 min-w-[200px]">
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Account to Include</label>
                          <select
                            value={msgBankId}
                            onChange={(e) => setMsgBankId(e.target.value)}
                            className="w-full min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          >
                            {settings?.bankAccounts?.filter((b) => b.isActive !== false).map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.label} · {b.bankName}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includePhotoLink}
                          onChange={(e) => setIncludePhotoLink(e.target.checked)}
                        />
                        Include Speaker Photo Drive Link
                      </label>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-700">
                        Zero-API Direct WhatsApp Draft (Editable before launch)
                      </label>
                      {loadingPreview && <span className="text-xs text-slate-400">Refreshing...</span>}
                    </div>
                    <textarea
                      rows={11}
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 p-3 text-xs sm:text-sm font-sans leading-relaxed"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleOpenWhatsApp('client')}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Send className="h-4 w-4" />
                      Open Client WhatsApp ({clientPhone || 'No Phone'})
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleOpenWhatsApp('office')}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#881337] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9f1239]"
                    >
                      <Send className="h-4 w-4" />
                      Send to Office Desk ({officePhone || 'Not Set'})
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleCopyMessage()}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy Text
                    </button>
                    <button
                      type="button"
                      onClick={() => void downloadProtectedPdf('/api/documents/riders/sound.pdf', 'SOUND_REQ_Manish_Vaghasiya.pdf')}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Sound Rider PDF
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void downloadProtectedPdf('/api/documents/riders/led.pdf', 'LED_VIDEO_PHOTO_REQ_Manish_Vaghasiya.pdf')
                      }
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      LED Rider PDF
                    </button>
                  </div>

                  {booking.messageLogs && booking.messageLogs.length > 0 && (
                    <div className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Recent WhatsApp Redirects</p>
                      {booking.messageLogs.slice(0, 5).map((log) => (
                        <div key={log._id} className="flex items-center justify-between text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            {log.stage} ({log.language.toUpperCase()}) → {log.targetPhone}
                          </span>
                          <span className="text-[11px] text-slate-400">{formatDateTimeShort(log.sentAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'docs' && (
                <div className="space-y-5">
                  {/* Greeting PDF Card */}
                  <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Official Greeting PDF Generator</h3>
                      <p className="text-xs text-slate-600">
                        Generates branded A4 Welcome / Confirmation or Post-Event Appreciation PDF in Gujarati, English, Hindi, or Bilingual.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <select
                        value={greetingType}
                        onChange={(e) => setGreetingType(e.target.value as 'WELCOME' | 'APPRECIATION')}
                        className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                      >
                        <option value="WELCOME">Confirmation / Welcome Letter</option>
                        <option value="APPRECIATION">Post-Event Appreciation Letter</option>
                      </select>
                      <select
                        value={greetingLang}
                        onChange={(e) => setGreetingLang(e.target.value as 'bilingual' | 'gu' | 'en' | 'hi')}
                        className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                      >
                        <option value="bilingual">Bilingual (Gujarati + English)</option>
                        <option value="gu">ગુજરાતી Only</option>
                        <option value="en">English Only</option>
                        <option value="hi">हिन्दी Only</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleDownloadGreeting()}
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#881337] px-3 py-2 text-xs font-semibold text-white hover:bg-[#9f1239]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download Greeting PDF
                      </button>
                    </div>
                  </div>

                  {/* Linked GST / Non-GST Invoices */}
                  <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">GST & Non-GST Bills</h3>
                        <p className="text-xs text-slate-500">Create Tax Invoices or Non-GST Bills under configured issuers.</p>
                      </div>
                      {canCreateInvoices && (
                        <button
                          type="button"
                          onClick={() => onCreateInvoice(booking)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          New Bill
                        </button>
                      )}
                    </div>

                    {linkedInvoices.length > 0 ? (
                      <div className="space-y-2">
                        {linkedInvoices.map((inv) => (
                          <div
                            key={inv._id}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="text-xs space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-slate-900">{inv.invoiceNumber}</span>
                                <span className="rounded-md bg-white border border-slate-200 px-1.5 py-0.5 font-semibold text-[11px]">
                                  {inv.invoiceType}
                                </span>
                                <span className="rounded-md bg-emerald-50 text-emerald-700 px-1.5 py-0.5 font-semibold text-[11px]">
                                  {inv.status}
                                </span>
                              </div>
                              <p className="text-slate-600">
                                {inv.issuer.displayName} · {formatDateDisplay(inv.invoiceDate)} · Grand Total{' '}
                                <span className="font-semibold text-slate-900">{formatINR(inv.grandTotal)}</span>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void downloadProtectedPdf(
                                  `/api/invoices/${encodeURIComponent(inv._id)}/pdf`,
                                  `${inv.invoiceNumber.replace(/\//g, '_')}.pdf`
                                )
                              }
                              className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              <Download className="h-3.5 w-3.5" />
                              PDF
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No invoices generated for this booking yet.</p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
