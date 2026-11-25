'use client';

import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { X, AlertTriangle, CheckCircle2, CalendarClock } from 'lucide-react';
import { mvApi } from '@/services/mvApi';
import { useAuth } from '@/features/auth/AuthContext';
import { todayYmd } from '@/lib/format';
import type { BookingStatus, MvBooking } from '@/types/mv';

interface BookingModalProps {
  open: boolean;
  onClose: () => void;
  initialBooking?: MvBooking | null;
  defaultDate?: string;
  defaultStatus?: BookingStatus;
  onSaved: (saved: MvBooking) => void;
}

function formatTime12h(hhmm: string): string {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m) return '';
  let h = Number(m[1]);
  const min = m[2];
  const suffix = h >= 12 ? 'PM' : 'AM';
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return `${h}:${min} ${suffix}`;
}

export function BookingModal({
  open,
  onClose,
  initialBooking,
  defaultDate,
  defaultStatus = 'INQUIRY',
  onSaved
}: BookingModalProps) {
  const { settings, canSeeFinancialAmounts } = useAuth();
  const isEditing = Boolean(initialBooking?._id);

  const [status, setStatus] = useState<BookingStatus>(defaultStatus);
  const [lostReason, setLostReason] = useState('');
  const [inquiryDate, setInquiryDate] = useState(todayYmd());
  const [inquirySource, setInquirySource] = useState('OFFICE_DESK');
  const [isDateFinal, setIsDateFinal] = useState(true);
  const [eventDate, setEventDate] = useState(defaultDate || todayYmd());
  const [isTimeFinal, setIsTimeFinal] = useState(false);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [timeDisplay, setTimeDisplay] = useState('Time TBA');
  const [timeChangeReason, setTimeChangeReason] = useState('');

  const [programType, setProgramType] = useState('');
  const [programTitle, setProgramTitle] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Gujarat');
  const [stateCode, setStateCode] = useState('24');
  const [venue, setVenue] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [mapUrl, setMapUrl] = useState('');
  const [expectedAudience, setExpectedAudience] = useState('');

  const [organizerName, setOrganizerName] = useState('');
  const [organizerLogoUrl, setOrganizerLogoUrl] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [organizerGstNumber, setOrganizerGstNumber] = useState('');
  const [organizerPanNumber, setOrganizerPanNumber] = useState('');
  const [billingAddress, setBillingAddress] = useState('');

  const [agreedRate, setAgreedRate] = useState('');
  const [transportationMode, setTransportationMode] = useState<'INCLUDED' | 'EXTRA_ACTUAL' | 'EXTRA_FIXED'>('EXTRA_ACTUAL');
  const [transportationAmount, setTransportationAmount] = useState('');
  const [hotelScope, setHotelScope] = useState<'ORGANIZER_SCOPE' | 'INCLUDED' | 'NA'>('ORGANIZER_SCOPE');
  const [discountAmount, setDiscountAmount] = useState('');
  const [isComplimentary, setIsComplimentary] = useState(false);
  const [preferredBankAccountId, setPreferredBankAccountId] = useState('');
  const [notes, setNotes] = useState('');

  const [conflicts, setConflicts] = useState<NonNullable<MvBooking['conflictSummary']>>({
    hasHardOverlap: false,
    hasCityWarning: false,
    conflicts: []
  });
  const [checkingConflict, setCheckingConflict] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const defaultProg = settings?.programTypes?.find((p) => p.isActive !== false)?.name || 'Parivarostav';
    if (initialBooking) {
      setStatus(initialBooking.status);
      setLostReason(initialBooking.lostReason || '');
      setInquiryDate(initialBooking.inquiryDate || todayYmd());
      setInquirySource(initialBooking.inquirySource || 'OFFICE_DESK');
      setIsDateFinal(initialBooking.isDateFinal !== false && initialBooking.eventDate !== 'TBD');
      setEventDate(initialBooking.eventDate && initialBooking.eventDate !== 'TBD' ? initialBooking.eventDate : '');
      setIsTimeFinal(Boolean(initialBooking.isTimeFinal));
      setStartTime(initialBooking.startTime || '');
      setEndTime(initialBooking.endTime || '');
      setTimeDisplay(initialBooking.timeDisplay || 'Time TBA');
      setTimeChangeReason('');
      setProgramType(initialBooking.programType || defaultProg);
      setProgramTitle(initialBooking.programTitle || '');
      setCity(initialBooking.city || '');
      setStateName(initialBooking.state || 'Gujarat');
      setStateCode(initialBooking.stateCode || '24');
      setVenue(initialBooking.venue || '');
      setVenueAddress(initialBooking.venueAddress || '');
      setMapUrl(initialBooking.mapUrl || '');
      setExpectedAudience(initialBooking.expectedAudience ? String(initialBooking.expectedAudience) : '');
      setOrganizerName(initialBooking.organizerName || '');
      setOrganizerLogoUrl(initialBooking.organizerLogoUrl || '');
      setContactPerson(initialBooking.contactPerson || '');
      setContactPhone(initialBooking.contactPhone || '');
      setAlternatePhone(initialBooking.alternatePhone || '');
      setContactEmail(initialBooking.contactEmail || '');
      setOrganizerGstNumber(initialBooking.organizerGstNumber || '');
      setOrganizerPanNumber(initialBooking.organizerPanNumber || '');
      setBillingAddress(initialBooking.billingAddress || '');
      setAgreedRate(initialBooking.agreedRate ? String(initialBooking.agreedRate) : '');
      setTransportationMode(initialBooking.transportationMode || 'EXTRA_ACTUAL');
      setTransportationAmount(initialBooking.transportationAmount ? String(initialBooking.transportationAmount) : '');
      setHotelScope(initialBooking.hotelScope || 'ORGANIZER_SCOPE');
      setDiscountAmount(initialBooking.discountAmount ? String(initialBooking.discountAmount) : '');
      setIsComplimentary(Boolean(initialBooking.isComplimentary));
      setPreferredBankAccountId(initialBooking.preferredBankAccountId || '');
      setNotes(initialBooking.notes || '');
    } else {
      setStatus(defaultStatus);
      setLostReason('');
      setInquiryDate(todayYmd());
      setInquirySource(settings?.officeInquiryPhone ? 'OFFICE_DESK' : 'OFFICE_DESK');
      setIsDateFinal(Boolean(defaultDate));
      setEventDate(defaultDate || todayYmd());
      setIsTimeFinal(false);
      setStartTime('');
      setEndTime('');
      setTimeDisplay('Time TBA');
      setTimeChangeReason('');
      setProgramType(defaultProg);
      setProgramTitle('');
      setCity('');
      setStateName('Gujarat');
      setStateCode('24');
      setVenue('');
      setVenueAddress('');
      setMapUrl('');
      setExpectedAudience('');
      setOrganizerName('');
      setOrganizerLogoUrl('');
      setContactPerson('');
      setContactPhone('');
      setAlternatePhone('');
      setContactEmail('');
      setOrganizerGstNumber('');
      setOrganizerPanNumber('');
      setBillingAddress('');
      setAgreedRate('');
      setTransportationMode('EXTRA_ACTUAL');
      setTransportationAmount('');
      setHotelScope('ORGANIZER_SCOPE');
      setDiscountAmount('');
      setIsComplimentary(false);
      setPreferredBankAccountId(settings?.bankAccounts?.find((b) => b.isDefault)?.id || '');
      setNotes('');
    }
  }, [open, initialBooking, defaultDate, defaultStatus, settings]);

  useEffect(() => {
    if (!open || !isDateFinal || !eventDate) {
      setConflicts({ hasHardOverlap: false, hasCityWarning: false, conflicts: [] });
      return;
    }

    const timer = setTimeout(async () => {
      setCheckingConflict(true);
      try {
        const res = await mvApi.checkConflicts({
          _id: initialBooking?._id,
          eventDate,
          startTime: isTimeFinal ? startTime : '',
          endTime: isTimeFinal ? endTime : '',
          timeDisplay: isTimeFinal ? timeDisplay : 'Time TBA',
          isTimeFinal,
          city
        });
        setConflicts(res.data);
      } catch {
        // Ignore silent conflict check failure
      } finally {
        setCheckingConflict(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [open, initialBooking?._id, isDateFinal, eventDate, isTimeFinal, startTime, endTime, timeDisplay, city]);

  const handleTimeAutoFill = (nextStart: string, nextEnd: string) => {
    setStartTime(nextStart);
    setEndTime(nextEnd);
    if (nextStart) {
      setIsTimeFinal(true);
      const s = formatTime12h(nextStart);
      const e = formatTime12h(nextEnd);
      setTimeDisplay(e ? `${s} to ${e}` : s);
    }
  };

  if (!open) return null;

  const scheduleChanged = isEditing && initialBooking && (
    (isDateFinal ? eventDate : 'TBD') !== initialBooking.eventDate ||
    (isTimeFinal ? timeDisplay : 'Time TBA') !== initialBooking.timeDisplay
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!programType.trim()) {
      toast.error('Please select or enter a program type.');
      return;
    }
    if (isDateFinal && !eventDate) {
      toast.error('Enter the event date or mark Date TBA.');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        status,
        lostReason: status === 'LOST_CANCELLED' ? lostReason : '',
        inquiryDate,
        inquirySource,
        isDateFinal,
        eventDate: isDateFinal ? eventDate : 'TBD',
        isTimeFinal,
        startTime: isTimeFinal ? startTime : '',
        endTime: isTimeFinal ? endTime : '',
        timeDisplay: isTimeFinal ? (timeDisplay.trim() || formatTime12h(startTime) || 'Scheduled') : 'Time TBA',
        timeChangeReason: scheduleChanged ? timeChangeReason : undefined,
        programType: programType.trim(),
        programTitle: programTitle.trim(),
        city: city.trim(),
        state: stateName.trim(),
        stateCode: stateCode.trim(),
        venue: venue.trim(),
        venueAddress: venueAddress.trim(),
        mapUrl: mapUrl.trim(),
        expectedAudience: expectedAudience ? Number(expectedAudience) : 0,
        organizerName: organizerName.trim(),
        organizerLogoUrl: organizerLogoUrl.trim(),
        contactPerson: contactPerson.trim(),
        contactPhone: contactPhone.trim(),
        alternatePhone: alternatePhone.trim(),
        contactEmail: contactEmail.trim(),
        organizerGstNumber: organizerGstNumber.trim().toUpperCase(),
        organizerPanNumber: organizerPanNumber.trim().toUpperCase(),
        billingAddress: billingAddress.trim(),
        notes: notes.trim()
      };

      if (canSeeFinancialAmounts) {
        payload.agreedRate = isComplimentary ? 0 : Number(agreedRate || 0);
        payload.transportationMode = transportationMode;
        payload.transportationAmount = Number(transportationAmount || 0);
        payload.hotelScope = hotelScope;
        payload.discountAmount = Number(discountAmount || 0);
        payload.isComplimentary = isComplimentary;
        payload.preferredBankAccountId = preferredBankAccountId;
      }

      const res = isEditing && initialBooking
        ? await mvApi.updateBooking(initialBooking._id, payload)
        : await mvApi.createBooking(payload);

      toast.success(isEditing ? `Updated ${res.data.bookingCode}` : `Created ${res.data.bookingCode}`);
      onSaved(res.data);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save booking');
    } finally {
      setSaving(false);
    }
  };

  const programChoices = settings?.programTypes?.filter((p) => p.isActive !== false) || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-[#FAF9F6]">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {isEditing ? `Edit Booking · ${initialBooking?.bookingCode}` : 'New Program Booking / Inquiry'}
            </h2>
            <p className="text-xs text-slate-500">
              Date-wise & time-slot clash checks run automatically before confirmation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-5">
          {/* Status & Schedule Section */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Booking Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BookingStatus)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="INQUIRY">Inquiry</option>
                  <option value="TENTATIVE">Tentative Hold</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="POSTPONED">Postponed</option>
                  <option value="LOST_CANCELLED">Lost / Cancelled</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Inquiry Date</label>
                <input
                  type="date"
                  value={inquiryDate}
                  onChange={(e) => setInquiryDate(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Source / Reference</label>
                <input
                  type="text"
                  value={inquirySource}
                  onChange={(e) => setInquirySource(e.target.value)}
                  placeholder="Office Desk / Referral"
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {status === 'LOST_CANCELLED' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cancellation / Fail Lead Reason</label>
                <input
                  type="text"
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  placeholder="Budget mismatch / date unavailable / postponed indefinitely..."
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">Program Date</label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!isDateFinal}
                      onChange={(e) => setIsDateFinal(!e.target.checked)}
                    />
                    Date TBA
                  </label>
                </div>
                <input
                  type="date"
                  disabled={!isDateFinal}
                  value={isDateFinal ? eventDate : ''}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Start (24h)</label>
                <input
                  type="time"
                  disabled={!isTimeFinal}
                  value={startTime}
                  onChange={(e) => handleTimeAutoFill(e.target.value, endTime)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm disabled:bg-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">End (24h)</label>
                <input
                  type="time"
                  disabled={!isTimeFinal}
                  value={endTime}
                  onChange={(e) => handleTimeAutoFill(startTime, e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm disabled:bg-slate-100"
                />
              </div>

              <div className="sm:col-span-4">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">Display Time</label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!isTimeFinal}
                      onChange={(e) => {
                        const tba = e.target.checked;
                        setIsTimeFinal(!tba);
                        if (tba) setTimeDisplay('Time TBA');
                        else if (timeDisplay === 'Time TBA') setTimeDisplay('');
                      }}
                    />
                    Time TBA
                  </label>
                </div>
                <input
                  type="text"
                  disabled={!isTimeFinal}
                  value={timeDisplay}
                  onChange={(e) => setTimeDisplay(e.target.value)}
                  placeholder="8:30 To 11:30 PM"
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </div>
            </div>

            {scheduleChanged && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                <label className="block text-xs font-semibold text-amber-900 mb-1">
                  Time / Date Adjustment Reason (logged to audit history)
                </label>
                <input
                  type="text"
                  value={timeChangeReason}
                  onChange={(e) => setTimeChangeReason(e.target.value)}
                  placeholder="e.g. Organizer requested evening shift instead of morning"
                  className="w-full min-h-[40px] rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            )}

            {/* Live Conflict Check Banner */}
            {isDateFinal && eventDate && (
              <div className="pt-1">
                {checkingConflict ? (
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5 animate-pulse" />
                    Checking calendar availability for {eventDate}...
                  </p>
                ) : conflicts.conflicts.length > 0 ? (
                  <div
                    className={`rounded-xl border p-3 space-y-1.5 ${
                      conflicts.hasHardOverlap
                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        {conflicts.hasHardOverlap
                          ? 'Schedule Overlap Detected on This Date & Time!'
                          : 'Same-Day Program Exists (Check Travel / City Transit Time)'}
                      </span>
                    </div>
                    <ul className="space-y-1 text-xs pl-6 list-disc">
                      {conflicts.conflicts.map((c) => (
                        <li key={c.bookingId}>
                          <span className="font-mono font-semibold">{c.bookingCode}</span> · {c.programTitle} ·{' '}
                          {c.city || 'City TBA'} · {c.timeDisplay} ({c.status})
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    No conflicting bookings found on {eventDate}.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Program & Venue */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Program & Venue</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Program Concept *</label>
                <select
                  value={programChoices.some((p) => p.name === programType) ? programType : '__custom'}
                  onChange={(e) => {
                    if (e.target.value !== '__custom') setProgramType(e.target.value);
                  }}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {programChoices.map((p) => (
                    <option key={p.code} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                  <option value="__custom">Custom Program Name...</option>
                </select>
                {!programChoices.some((p) => p.name === programType) && (
                  <input
                    type="text"
                    value={programType}
                    onChange={(e) => setProgramType(e.target.value)}
                    placeholder="Enter custom concept name"
                    className="mt-2 w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Program Display Title</label>
                <input
                  type="text"
                  value={programTitle}
                  onChange={(e) => setProgramTitle(e.target.value)}
                  placeholder="Optional title for poster / calendar"
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City / Town</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Surat, Rajkot, Ahmedabad"
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">GST Code</label>
                  <input
                    type="text"
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                    placeholder="24"
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Venue / Hall Name</label>
                <input
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Auditorium / Farm / Hall"
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Audience</label>
                <input
                  type="number"
                  min={0}
                  value={expectedAudience}
                  onChange={(e) => setExpectedAudience(e.target.value)}
                  placeholder="e.g. 1200"
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Venue Address</label>
                <input
                  type="text"
                  value={venueAddress}
                  onChange={(e) => setVenueAddress(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Google Maps Pin URL</label>
                <input
                  type="url"
                  value={mapUrl}
                  onChange={(e) => setMapUrl(e.target.value)}
                  placeholder="https://maps.google.com/..."
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Organizer & Billing Party */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Organizer & Contact Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Organizer / Trust / Company</label>
                <input
                  type="text"
                  value={organizerName}
                  onChange={(e) => setOrganizerName(e.target.value)}
                  placeholder="Organization name for poster & bill"
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person</label>
                <input
                  type="text"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Primary WhatsApp Phone</label>
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="10-digit WhatsApp number"
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alternate Phone / Email</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value)}
                    placeholder="Alt phone"
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="Email"
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Organizer Logo URL (for Post Designer)</label>
                <input
                  type="url"
                  value={organizerLogoUrl}
                  onChange={(e) => setOrganizerLogoUrl(e.target.value)}
                  placeholder="Drive link to organizer PNG/CDR logo"
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Party GSTIN</label>
                  <input
                    type="text"
                    value={organizerGstNumber}
                    onChange={(e) => setOrganizerGstNumber(e.target.value.toUpperCase())}
                    placeholder="Optional GSTIN"
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Party PAN</label>
                  <input
                    type="text"
                    value={organizerPanNumber}
                    onChange={(e) => setOrganizerPanNumber(e.target.value.toUpperCase())}
                    placeholder="Optional PAN"
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm uppercase"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Billing Address (for Invoice)</label>
                <input
                  type="text"
                  value={billingAddress}
                  onChange={(e) => setBillingAddress(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Commercial Terms */}
          {canSeeFinancialAmounts && (
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Commercial Package</h3>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isComplimentary}
                    onChange={(e) => setIsComplimentary(e.target.checked)}
                  />
                  Complimentary / Social Free Program
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Agreed Fee (₹)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={isComplimentary}
                    value={isComplimentary ? '0' : agreedRate}
                    onChange={(e) => setAgreedRate(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Travel / Conveyance</label>
                  <select
                    value={transportationMode}
                    onChange={(e) => setTransportationMode(e.target.value as 'INCLUDED' | 'EXTRA_ACTUAL' | 'EXTRA_FIXED')}
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="EXTRA_ACTUAL">Extra as Actual</option>
                    <option value="INCLUDED">Included in Package</option>
                    <option value="EXTRA_FIXED">Extra Fixed Amount</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Fixed Travel Amount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={transportationMode !== 'EXTRA_FIXED'}
                    value={transportationMode === 'EXTRA_FIXED' ? transportationAmount : ''}
                    onChange={(e) => setTransportationAmount(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hotel & Food Scope</label>
                  <select
                    value={hotelScope}
                    onChange={(e) => setHotelScope(e.target.value as 'ORGANIZER_SCOPE' | 'INCLUDED' | 'NA')}
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="ORGANIZER_SCOPE">Organizer Scope (2 AC Rooms / 5 Pax)</option>
                    <option value="INCLUDED">Speaker Self / Included</option>
                    <option value="NA">Not Applicable</option>
                  </select>
                </div>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Preferred Bank Account</label>
                  <select
                    value={preferredBankAccountId}
                    onChange={(e) => setPreferredBankAccountId(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Default Office Bank</option>
                    {settings?.bankAccounts?.filter((b) => b.isActive !== false).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label} ({b.bankName})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Internal Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Special staging notes, VIP guests, special requests..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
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
              className="min-h-[42px] rounded-xl bg-[#881337] px-5 py-2 text-sm font-semibold text-white hover:bg-[#9f1239] disabled:opacity-60"
            >
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Program'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
