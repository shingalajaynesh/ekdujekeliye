'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAdmin } from '../../admin/context/AdminContext';
import {
  OrganizerAgreement,
  AgreementStats,
  CreateAgreementPayload,
  organizerAgreementApi
} from '../../../services/admin/organizerAgreementApi';
import toast from 'react-hot-toast';
import { LoadErrorBanner } from '@/components/admin/LoadErrorBanner';

/* -------------------------------------------------------------------------- */
/* DATE MODULE UTILITIES & CONVERTERS                                         */
/* -------------------------------------------------------------------------- */
const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const formatToEventDateString = (isoOrText: string): string => {
  if (!isoOrText) return '';
  const trimmed = isoOrText.trim();
  if (trimmed.includes('T')) {
    const datePart = trimmed.split('T')[0];
    return formatToEventDateString(datePart);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-');
    const mIdx = parseInt(m, 10) - 1;
    return `${d.padStart(2, '0')} ${MONTH_NAMES[mIdx] || m} ${y}`;
  }
  const slashMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (slashMatch) {
    const d = slashMatch[1].padStart(2, '0');
    const mIdx = parseInt(slashMatch[2], 10) - 1;
    return `${d} ${MONTH_NAMES[mIdx] || slashMatch[2]} ${slashMatch[3]}`;
  }
  const parts = trimmed.split(/\s+/);
  if (parts.length === 3) {
    const d = parts[0].padStart(2, '0');
    const mStr = parts[1].toUpperCase();
    const y = parts[2];
    if (MONTH_NAMES.includes(mStr)) {
      return `${d} ${mStr} ${y}`;
    }
  }
  return trimmed;
};

const toIsoDateInput = (str: string): string => {
  if (!str) return '';
  const trimmed = str.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parts = trimmed.split(/\s+/);
  if (parts.length === 3) {
    const day = parts[0].padStart(2, '0');
    const mIdx = MONTH_NAMES.indexOf(parts[1].toUpperCase());
    if (mIdx !== -1) {
      const month = String(mIdx + 1).padStart(2, '0');
      const year = parts[2];
      return `${year}-${month}-${day}`;
    }
  }
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return '';
};

const getEventDatePreview = (dateStr: string): string => {
  const iso = toIsoDateInput(dateStr);
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

/* -------------------------------------------------------------------------- */
/* ALL-INCLUSIVE COMMERCIAL POLICY NOTE GENERATOR                             */
/* -------------------------------------------------------------------------- */
const buildAllInclusivePolicyNote = (amount: number): string => {
  const formatted = Number(amount || 0).toLocaleString('en-IN');
  return `આ નક્કી થયેલી કુલ રકમ (₹${formatted}) માં શ્રી મનીષ વઘાસિયા ફી, તમામ ટ્રાવેલિંગ ખર્ચ તથા કપલ કિટનો સંપૂર્ણ ખર્ચ સમાવિષ્ટ (Included) છે. હોટલ રૂમ (2 રૂમ 5 વ્યક્તિ માટે) અને ભોજનની વ્યવસ્થા આયોજકે પોતાના ખર્ચે અલગથી કરવાની રહેશે (હોટેલનો સમાવેશ નથી).\n\nThis agreed total package (₹${formatted}) includes Speaker Honorarium, Round-Trip Travel Logistics, and all Couple Kit materials. Hotel accommodation (2 verified rooms for 5 team members) and meals remain strictly the organizer's separate responsibility and expense (hotel lodging is NOT included).`;
};

/* -------------------------------------------------------------------------- */
/* INTERACTIVE LUXURY DATE MODULE COMPONENT                                   */
/* -------------------------------------------------------------------------- */
interface EventDateModuleProps {
  value: string;
  onChange: (val: string) => void;
}

const EventDateModule: React.FC<EventDateModuleProps> = ({ value, onChange }) => {
  const hiddenDateRef = useRef<HTMLInputElement>(null);
  const [isoValue, setIsoValue] = useState(() => toIsoDateInput(value));

  useEffect(() => {
    setIsoValue(toIsoDateInput(value));
  }, [value]);

  const handleIsoSelect = (isoStr: string) => {
    setIsoValue(isoStr);
    if (isoStr) {
      const formatted = formatToEventDateString(isoStr);
      onChange(formatted);
    }
  };

  const handleManualTextChange = (text: string) => {
    onChange(text);
    const iso = toIsoDateInput(text);
    if (iso) setIsoValue(iso);
  };

  const triggerCalendar = () => {
    const el = hiddenDateRef.current;
    if (!el) return;
    try {
      if (typeof el.showPicker === 'function') {
        el.showPicker();
      } else {
        el.focus();
      }
    } catch {
      el.focus();
    }
  };

  const dayPreview = getEventDatePreview(value);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="block text-xs font-bold text-stone-700">
          Event Date *
        </label>
        {dayPreview && (
          <span className="text-[10px] sm:text-[11px] font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/80">
            {dayPreview}
          </span>
        )}
      </div>

      <div className="relative flex items-center">
        <input
          type="text"
          required
          value={value}
          onChange={(e) => handleManualTextChange(e.target.value)}
          placeholder="e.g. 27 OCT 2026"
          className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 text-xs sm:text-sm font-bold tracking-wide uppercase focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all placeholder:font-normal placeholder:normal-case placeholder:text-stone-400"
        />

        {/* Calendar Picker Trigger Icon */}
        <button
          type="button"
          onClick={triggerCalendar}
          className="absolute right-1.5 p-1.5 text-stone-400 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition-colors"
          title="Open Calendar Picker"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </button>

        {/* Hidden HTML5 Native Date Picker */}
        <input
          ref={hiddenDateRef}
          type="date"
          value={isoValue}
          onChange={(e) => handleIsoSelect(e.target.value)}
          className="sr-only"
          tabIndex={-1}
        />
      </div>

      <div className="flex items-center gap-1.5 mt-1 text-[10px] text-stone-500 font-medium">
        <span>Format:</span>
        <span className="font-mono font-bold text-stone-700 bg-stone-100 px-1 py-0.2 rounded border border-stone-200">
          DD MMM YYYY
        </span>
        <span>(e.g. 27 OCT 2026)</span>
      </div>
    </div>
  );
};

export const OrganizerAgreementsPage: React.FC = () => {
  const { programs } = useAdmin();
  const [agreements, setAgreements] = useState<OrganizerAgreement[]>([]);
  const [stats, setStats] = useState<AgreementStats>({
    total: 0,
    agreed: 0,
    pending: 0,
    draft: 0,
    totalAgreedFee: 0
  });
  const [loading, setLoading] = useState(true);
  // A failed load stays visible, so an empty list is never shown as real.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Signature View Modal State
  const [selectedAgreementForSig, setSelectedAgreementForSig] = useState<OrganizerAgreement | null>(null);

  // Form State
  const [formData, setFormData] = useState<CreateAgreementPayload>({
    programName: 'Ek Duje Ke Liye',
    eventId: '',
    organizerName: '',
    organizerRepresentative: '',
    organizerPhone: '',
    organizerEmail: '',
    eventDate: '',
    eventTime: '8:30 PM',
    eventVenue: '',
    eventCity: '',
    manishVaghasiyaFee: 0,
    transportationCharges: 0,
    transportationNotes: 'Organizer Responsibility / As Agreed',
    kitChargesPerCouple: 0,
    confirmedCouples: 0,
    advancePayment: 0,
    remainingPayment: 0,
    hotelRoomsCount: 2,
    hotelBookingDuration: '1 Full Day (24 Hours) Compulsory',
    teamMembersCount: 5,
    soundRiderEnabled: true,
    ledRiderEnabled: true,
    mandatoryAcClause: true,
    specialTerms: '',
    status: 'SENT'
  });

  const fetchAgreements = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await organizerAgreementApi.getAdminAgreements({
        search,
        status: statusFilter
      });
      if (res?.success) {
        setAgreements(res.agreements || []);
        setLoadError(null);
        if (res.stats) setStats(res.stats);
      }
    } catch (err: unknown) {
      console.error(err);
      toast.error('Failed to load organizer agreements.');
      setLoadError(err instanceof Error && err.message ? err.message : 'Could not load.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchAgreements();
  }, [fetchAgreements]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchAgreements();
  };

  const handleProgramSelect = (progId: string) => {
    if (!progId) {
      setFormData((prev) => ({ ...prev, eventId: '' }));
      return;
    }
    const found = programs.find((p) => p.id === progId);
    if (found) {
      setFormData((prev) => ({
        ...prev,
        eventId: found.id,
        programName: found.name || 'Ek Duje Ke Liye',
        eventDate: formatToEventDateString(found.date || ''),
        eventTime: found.time || '8:30 PM',
        eventVenue: found.venue || '',
        eventCity: found.city || ''
      }));
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
    const defaultPackage = 325000;
    const defaultAdvance = 50000;
    setFormData({
      programName: 'Ek Duje Ke Liye',
      eventId: '',
      organizerName: '',
      organizerRepresentative: '',
      organizerPhone: '',
      organizerEmail: '',
      eventDate: '',
      eventTime: '8:30 PM',
      eventVenue: '',
      eventCity: '',
      manishVaghasiyaFee: defaultPackage,
      transportationCharges: 0,
      transportationNotes: 'Included in Total Package (ટ્રાવેલિંગ તથા કિટ ખર્ચ સમાવિષ્ટ — હોટેલ અલગ આયોજક સ્કોપ)',
      kitChargesPerCouple: 0,
      confirmedCouples: 0,
      advancePayment: defaultAdvance,
      remainingPayment: Math.max(0, defaultPackage - defaultAdvance),
      hotelRoomsCount: 2,
      hotelBookingDuration: '1 Full Day (24 Hours) Compulsory',
      teamMembersCount: 5,
      soundRiderEnabled: true,
      ledRiderEnabled: true,
      mandatoryAcClause: true,
      specialTerms: buildAllInclusivePolicyNote(defaultPackage),
      status: 'SENT'
    });
    setShowModal(true);
  };

  const openEditModal = (item: OrganizerAgreement) => {
    setEditingId(item._id);
    setFormData({
      programName: item.programName,
      eventId: item.eventId || '',
      organizerName: item.organizerName,
      organizerRepresentative: item.organizerRepresentative || '',
      organizerPhone: item.organizerPhone || '',
      organizerEmail: item.organizerEmail || '',
      eventDate: formatToEventDateString(item.eventDate),
      eventTime: item.eventTime,
      eventVenue: item.eventVenue,
      eventCity: item.eventCity,
      manishVaghasiyaFee: item.manishVaghasiyaFee,
      transportationCharges: 0,
      transportationNotes: item.transportationNotes || 'Included in Total Package (ટ્રાવેલિંગ તથા કિટ ખર્ચ સમાવિષ્ટ — હોટેલ અલગ આયોજક સ્કોપ)',
      kitChargesPerCouple: 0,
      confirmedCouples: item.confirmedCouples || 0,
      advancePayment: item.advancePayment || 0,
      remainingPayment: item.remainingPayment || 0,
      hotelRoomsCount: item.hotelRoomsCount || 2,
      hotelBookingDuration: item.hotelBookingDuration || '1 Full Day (24 Hours) Compulsory',
      teamMembersCount: item.teamMembersCount || 5,
      soundRiderEnabled: item.soundRiderEnabled !== false,
      ledRiderEnabled: item.ledRiderEnabled !== false,
      mandatoryAcClause: item.mandatoryAcClause !== false,
      specialTerms: item.specialTerms || buildAllInclusivePolicyNote(item.manishVaghasiyaFee),
      status: item.status === 'DRAFT' ? 'DRAFT' : 'SENT'
    });
    setShowModal(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.programName || !formData.organizerName || !formData.eventDate || !formData.eventVenue || !formData.eventCity) {
      toast.error('Please fill in all mandatory fields.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await organizerAgreementApi.updateAgreement(editingId, formData);
        toast.success('Agreement updated successfully!');
      } else {
        await organizerAgreementApi.createAgreement(formData);
        toast.success('New Agreement created successfully!');
      }
      setShowModal(false);
      fetchAgreements();
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'Failed to save agreement.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete agreement for "${name}"?`)) return;
    try {
      await organizerAgreementApi.deleteAgreement(id);
      toast.success('Agreement deleted.');
      fetchAgreements();
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'Failed to delete agreement.';
      toast.error(msg);
    }
  };

  const handleCopyLink = (code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = `${origin}/organizer-agreement/${code}`;
    navigator.clipboard.writeText(link);
    toast.success('Agreement link copied to clipboard!');
  };

  const handleWhatsAppShare = (item: OrganizerAgreement) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = `${origin}/organizer-agreement/${item.agreementCode}`;
    const cleanPhone = (item.organizerPhone || '').replace(/\D/g, '');
    const phoneTarget = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    const message = encodeURIComponent(
      `નમસ્તે ${item.organizerRepresentative || item.organizerName},\n\n` +
      `"Ek Duje Ke Liye" (${item.eventCity} - ${item.eventDate}) કાર્યક્રમ માટેની સત્તાવાર ઇવેન્ટ બુકિંગ પોલિસી, સાઉન્ડ-LED ટેકનિકલ રાઇડર અને કરાર લિંક:\n\n` +
      `Link: ${link}\n\n` +
      `કૃપા કરીને તમામ નિયમો વાંચી તમારી ડિજિટલ સહી સાથે સ્વીકૃતિ આપવા વિનંતી.\n\n` +
      `MANAS LIFE COACH | MANISH VAGHASIYA`
    );

    const waUrl = phoneTarget ? `https://wa.me/${phoneTarget}?text=${message}` : `https://wa.me/?text=${message}`;
    window.open(waUrl, '_blank');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {loadError && (
        <LoadErrorBanner
          title="Could not load organizer agreements"
          gujaratiTitle="એગ્રીમેન્ટ્સ લોડ થયા નથી"
          message={loadError}
          hasStaleData={agreements.length > 0}
          onRetry={() => fetchAgreements()}
          retrying={loading}
        />
      )}
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-rose-50 text-rose-800 border border-rose-200/80">
              Contract & Rider Management
            </span>
            <span className="text-xs text-stone-400 font-mono">17 Clauses + AV Riders</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight mt-1">
            Organizer Booking Agreements
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            ઇવેન્ટ આયોજક પોલિસી, સાઉન્ડ & AC રાઇડર, અને ડિજિટલ સહી કરાર ટ્રેકિંગ.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-rose-800 hover:bg-rose-900 text-white rounded-xl text-sm font-bold shadow-xs transition-colors active:scale-[0.98] self-start sm:self-auto"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
          </svg>
          + Create New Agreement
        </button>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200/80 shadow-xs">
          <div className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-1">
            Total Agreements
          </div>
          <div className="text-2xl sm:text-3xl font-black text-stone-900">
            {stats.total}
          </div>
          <div className="text-[11px] text-stone-400 mt-1">Generated contracts</div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-200/80 bg-emerald-50/20 shadow-xs">
          <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Signed & Verified
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-700">
            {stats.agreed}
          </div>
          <div className="text-[11px] text-emerald-600 mt-1">Digitally executed</div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-amber-200/80 bg-amber-50/20 shadow-xs">
          <div className="text-xs font-bold text-amber-700 uppercase tracking-wider mb-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Pending Signature
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-700">
            {stats.pending}
          </div>
          <div className="text-[11px] text-amber-600 mt-1">Sent or viewed</div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-rose-200/80 bg-rose-50/20 shadow-xs">
          <div className="text-xs font-bold text-rose-800 uppercase tracking-wider mb-1">
            Agreed Fee Value
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-900">
            ₹{stats.totalAgreedFee.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-rose-700 mt-1">Executed contract total</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center gap-2">
          <div className="relative flex-1">
            <svg className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by organizer, program, city, or reference code..."
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 bg-stone-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-700/20 focus:border-rose-700 transition-all"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs transition-colors"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {['ALL', 'AGREED', 'VIEWED', 'SENT', 'DRAFT'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-rose-800 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Agreements Table / Cards */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-stone-200">
          <div className="w-8 h-8 border-3 border-rose-800 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-stone-500 text-xs sm:text-sm font-medium">Loading agreements...</p>
        </div>
      ) : agreements.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-stone-200 space-y-3">
          <div className="w-12 h-12 bg-rose-50 text-rose-800 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-base font-bold text-stone-800">No Organizer Agreements Found</h3>
          <p className="text-stone-500 text-xs max-w-md mx-auto">
            Create an agreement link for upcoming events or adjust search filter.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold rounded-xl shadow-xs"
          >
            + Create First Agreement
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {agreements.map((item) => (
            <div
              key={item._id}
              className="bg-white rounded-2xl border border-stone-200/90 hover:border-rose-300 p-4 sm:p-5 shadow-xs transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              {/* Main Info */}
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold bg-stone-100 text-stone-700 px-2 py-0.5 rounded-md border border-stone-200">
                    {item.agreementCode}
                  </span>

                  {item.status === 'AGREED' ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                      Signed & Agreed
                    </span>
                  ) : item.status === 'VIEWED' ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-blue-100 text-blue-800 border border-blue-200 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                      Viewed ({item.viewCount}x)
                    </span>
                  ) : item.status === 'SENT' ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                      Sent (Unopened)
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-stone-100 text-stone-600 border border-stone-200">
                      Draft
                    </span>
                  )}

                  <span className="text-xs text-stone-400">
                    Created {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN') : ''}
                  </span>
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-bold text-stone-900 truncate">
                    {item.programName} — <span className="text-rose-800">{item.eventCity}</span>
                  </h3>
                  <p className="text-xs text-stone-600 font-medium">
                    Organizer: <strong className="text-stone-800">{item.organizerName}</strong>
                    {item.organizerRepresentative && ` (${item.organizerRepresentative})`}
                    {item.organizerPhone && ` • ${item.organizerPhone}`}
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs text-stone-500 flex-wrap">
                  <span>Date: {item.eventDate} ({item.eventTime})</span>
                  <span>Venue: {item.eventVenue}</span>
                  <span className="font-semibold text-rose-800">
                    Fee: ₹{Number(item.manishVaghasiyaFee || 0).toLocaleString('en-IN')}
                  </span>
                  <span>
                    Adv: <strong className="text-emerald-700">₹{Number(item.advancePayment || 0).toLocaleString('en-IN')}</strong>
                  </span>
                  <span>
                    Bal: <strong className="text-rose-700">₹{Number(item.remainingPayment || 0).toLocaleString('en-IN')}</strong>
                  </span>
                </div>

                {/* If Agreed: Signatory details */}
                {item.status === 'AGREED' && (
                  <div className="mt-2 p-2.5 bg-emerald-50 border border-emerald-200/80 rounded-xl text-xs flex items-center justify-between gap-2">
                    <div className="text-emerald-900">
                      Signed by: <strong>{item.agreedSignatoryName}</strong> ({item.agreedSignatoryDesignation})
                      {item.agreedAt && ` on ${new Date(item.agreedAt).toLocaleString('en-IN')}`}
                    </div>
                    {item.agreedSignatorySignature && (
                      <button
                        type="button"
                        onClick={() => setSelectedAgreementForSig(item)}
                        className="text-emerald-700 font-bold hover:underline flex-shrink-0"
                      >
                        View Signature
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap self-end lg:self-center border-t lg:border-t-0 pt-3 lg:pt-0 w-full lg:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => handleCopyLink(item.agreementCode)}
                  className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold transition-colors flex items-center gap-1"
                  title="Copy shareable link"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Copy Link
                </button>

                <button
                  type="button"
                  onClick={() => handleWhatsAppShare(item)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1 shadow-xs"
                  title="Share directly via WhatsApp"
                >
                  WhatsApp
                </button>

                <a
                  href={`/organizer-agreement/${item.agreementCode}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 rounded-lg text-xs font-bold transition-colors flex items-center gap-1"
                >
                  Open Form ↗
                </a>

                <button
                  type="button"
                  onClick={() => openEditModal(item)}
                  className="px-2.5 py-1.5 text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-lg text-xs font-semibold"
                  title="Edit parameters"
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(item._id, item.organizerName)}
                  className="px-2.5 py-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg text-xs font-semibold"
                  title="Delete"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE / EDIT MODAL (LUXURY OFFICIAL WEBSITE THEME) */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border border-stone-200/90 shadow-2xl max-w-2xl w-full p-5 sm:p-8 max-h-[92vh] overflow-y-auto space-y-6">
            <div className="flex items-center justify-between pb-3.5 border-b border-rose-100/80">
              <div className="space-y-0.5">
                <span className="text-[11px] font-black uppercase tracking-wider text-rose-800 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-700" />
                  {editingId ? 'Edit Official Contract' : 'Official Agreement Generator'}
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
                  {editingId ? 'Update Event Organizer Agreement' : 'Generate Event Organizer Agreement'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 hover:text-stone-800 flex items-center justify-center transition-colors"
                aria-label="Close modal"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-5 text-xs sm:text-sm">
              {/* Optional: Pick from existing system Events */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Prefill From Existing Event (Optional)
                </label>
                <select
                  value={formData.eventId || ''}
                  onChange={(e) => handleProgramSelect(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 text-xs sm:text-sm font-semibold focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all"
                >
                  <option value="">-- Choose an Event to Auto-Fill (or enter manually) --</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.city} ({formatToEventDateString(p.date || '')})
                    </option>
                  ))}
                </select>
              </div>

              {/* Event Name & City */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Program / Event Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.programName}
                    onChange={(e) => setFormData({ ...formData, programName: e.target.value })}
                    placeholder="e.g. Ek Duje Ke Liye"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 font-semibold focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Event City *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.eventCity}
                    onChange={(e) => setFormData({ ...formData, eventCity: e.target.value })}
                    placeholder="e.g. Rajkot, Surat, Ahmedabad"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 font-semibold focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all"
                  />
                </div>
              </div>

              {/* Event Date (Interactive Date Module) & Time & Venue */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-1">
                  <EventDateModule
                    value={formData.eventDate}
                    onChange={(dateStr) => setFormData({ ...formData, eventDate: dateStr })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Event Time
                  </label>
                  <input
                    type="text"
                    value={formData.eventTime}
                    onChange={(e) => setFormData({ ...formData, eventTime: e.target.value })}
                    placeholder="e.g. 8:30 PM"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 font-semibold focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Venue Details *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.eventVenue}
                    onChange={(e) => setFormData({ ...formData, eventVenue: e.target.value })}
                    placeholder="e.g. Hemu Gadhavi Hall (Auditorium)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 font-semibold focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all"
                  />
                </div>
              </div>

              {/* Organizer Particulars */}
              <div className="p-4 sm:p-5 bg-white border border-stone-200/90 rounded-2xl shadow-2xs space-y-3">
                <div className="text-xs font-black text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                  <span>Organizer Particulars</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Organization / Trust / Company Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.organizerName}
                      onChange={(e) => setFormData({ ...formData, organizerName: e.target.value })}
                      placeholder="e.g. sapphire event & Shree Sound"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-900 font-medium focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Representative / Contact Person
                    </label>
                    <input
                      type="text"
                      value={formData.organizerRepresentative}
                      onChange={(e) => setFormData({ ...formData, organizerRepresentative: e.target.value })}
                      placeholder="e.g. Akshaybhai"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-900 font-medium focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Contact Phone (for WhatsApp)
                    </label>
                    <input
                      type="tel"
                      value={formData.organizerPhone}
                      onChange={(e) => setFormData({ ...formData, organizerPhone: e.target.value })}
                      placeholder="e.g. 9157192939"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-900 font-medium focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Contact Email
                    </label>
                    <input
                      type="email"
                      value={formData.organizerEmail}
                      onChange={(e) => setFormData({ ...formData, organizerEmail: e.target.value })}
                      placeholder="organizer@example.com"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-900 font-medium focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                  </div>
                </div>
              </div>

              {/* Commercial & Financial Terms (All-Inclusive Standard) */}
              <div className="p-4 sm:p-5 bg-stone-50 border border-stone-200 rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200/80 pb-3">
                  <div>
                    <div className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-800" />
                      <span>Commercial & Financial Terms</span>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      All-Inclusive contract package: Speaker honorarium, round-trip travel logistics, and couple kits bundled.
                    </p>
                  </div>
                  <span className="text-[10px] sm:text-[11px] font-bold text-rose-800 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-200/80 self-start sm:self-auto">
                    All-Inclusive Standard
                  </span>
                </div>

                {/* Quick Package Presets */}
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                    Quick Package Presets
                  </label>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        const fee = 325000;
                        setFormData((prev) => ({
                          ...prev,
                          manishVaghasiyaFee: fee,
                          remainingPayment: Math.max(0, fee - (prev.advancePayment || 0)),
                          specialTerms: buildAllInclusivePolicyNote(fee)
                        }));
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        formData.manishVaghasiyaFee === 325000
                          ? 'bg-rose-800 border-rose-800 text-white shadow-xs'
                          : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      ₹3,25,000 (All-Inclusive)
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const fee = 300000;
                        setFormData((prev) => ({
                          ...prev,
                          manishVaghasiyaFee: fee,
                          remainingPayment: Math.max(0, fee - (prev.advancePayment || 0)),
                          specialTerms: buildAllInclusivePolicyNote(fee)
                        }));
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        formData.manishVaghasiyaFee === 300000
                          ? 'bg-rose-800 border-rose-800 text-white shadow-xs'
                          : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      ₹3,00,000 Package
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const fee = 350000;
                        setFormData((prev) => ({
                          ...prev,
                          manishVaghasiyaFee: fee,
                          remainingPayment: Math.max(0, fee - (prev.advancePayment || 0)),
                          specialTerms: buildAllInclusivePolicyNote(fee)
                        }));
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        formData.manishVaghasiyaFee === 350000
                          ? 'bg-rose-800 border-rose-800 text-white shadow-xs'
                          : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      ₹3,50,000 Package
                    </button>
                  </div>
                </div>

                {/* Financial Terms Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Manish Vaghasiya Fee (₹) *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.manishVaghasiyaFee === 0 ? '' : formData.manishVaghasiyaFee}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, '');
                        const fee = raw === '' ? 0 : parseInt(raw, 10);
                        setFormData((prev) => ({
                          ...prev,
                          manishVaghasiyaFee: fee,
                          remainingPayment: Math.max(0, fee - (prev.advancePayment || 0)),
                          specialTerms: buildAllInclusivePolicyNote(fee)
                        }));
                      }}
                      placeholder="e.g. 325000"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 font-extrabold text-sm focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      Speaker Fee + Travel + Kits Total
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Advance Received (₹)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.advancePayment === 0 ? '' : formData.advancePayment}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, '');
                        const adv = raw === '' ? 0 : parseInt(raw, 10);
                        setFormData((prev) => ({
                          ...prev,
                          advancePayment: adv,
                          remainingPayment: Math.max(0, (prev.manishVaghasiyaFee || 0) - adv)
                        }));
                      }}
                      placeholder="0"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-emerald-800 font-extrabold text-sm focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      Booking confirmation deposit
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Remaining Payment Due (₹)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.remainingPayment === 0 ? '' : formData.remainingPayment}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, '');
                        const rem = raw === '' ? 0 : parseInt(raw, 10);
                        setFormData((prev) => ({ ...prev, remainingPayment: rem }));
                      }}
                      placeholder="0"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-rose-800 font-extrabold text-sm focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      Payable before taking stage
                    </span>
                  </div>
                </div>

                {/* Informational Couple Count & Hotel Policy */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Confirmed / Target Couple Count
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.confirmedCouples === 0 ? '' : formData.confirmedCouples}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, '');
                        setFormData((prev) => ({ ...prev, confirmedCouples: raw === '' ? 0 : parseInt(raw, 10) }));
                      }}
                      placeholder="0 (or e.g. 250 couples)"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-900 text-xs font-semibold"
                    />
                    <span className="text-[10px] text-stone-500 block mt-0.5">
                      All couple kits bundled in package (zero per-couple surcharge)
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Hotel Accommodation Scope
                    </label>
                    <div className="px-3.5 py-2 rounded-xl border border-stone-200 bg-stone-100 text-stone-900 text-xs font-bold flex items-center justify-between">
                      <span>2 Verified Rooms for 5 Persons</span>
                      <span className="text-[10px] bg-stone-200 text-stone-800 px-2 py-0.5 rounded uppercase font-extrabold">Organizer Scope</span>
                    </div>
                    <span className="text-[10px] text-stone-500 block mt-0.5">
                      Lodging & meals arranged separately by organizer
                    </span>
                  </div>
                </div>

                {/* Contract Policy & Legal Memorandum */}
                <div className="p-3.5 sm:p-4 bg-stone-100 border border-stone-300 rounded-xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-900 uppercase tracking-wide flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-800" />
                      Contract Policy & Legal Memorandum
                    </span>
                    <span className="text-[10px] font-bold bg-stone-200 text-stone-800 px-2 py-0.5 rounded">
                      Included in Agreement
                    </span>
                  </div>

                  <textarea
                    rows={3}
                    value={formData.specialTerms}
                    onChange={(e) => setFormData((prev) => ({ ...prev, specialTerms: e.target.value }))}
                    className="w-full text-xs text-stone-800 leading-relaxed font-normal bg-white p-3 rounded-lg border border-stone-200 focus:outline-hidden focus:border-rose-700"
                  />
                </div>
              </div>

              {/* Technical Riders & Strict AC Checkboxes */}
              <div className="p-4 sm:p-5 bg-stone-50 border border-stone-200 rounded-2xl space-y-3">
                <div className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-800" />
                  <span>Technical Rider & Safety Policies</span>
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer p-2.5 bg-white border border-stone-200 rounded-xl hover:border-rose-300 transition-colors">
                  <input
                    type="checkbox"
                    checked={formData.soundRiderEnabled}
                    onChange={(e) => setFormData({ ...formData, soundRiderEnabled: e.target.checked })}
                    className="w-4 h-4 rounded-sm text-rose-800 accent-rose-800"
                  />
                  <span className="text-xs text-stone-800 font-semibold">
                    Include Sound Technical Rider (Cordless Mics, FOH PA, Stage Monitors, Audio Playback)
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer p-2.5 bg-white border border-stone-200 rounded-xl hover:border-rose-300 transition-colors">
                  <input
                    type="checkbox"
                    checked={formData.ledRiderEnabled}
                    onChange={(e) => setFormData({ ...formData, ledRiderEnabled: e.target.checked })}
                    className="w-4 h-4 rounded-sm text-rose-800 accent-rose-800"
                  />
                  <span className="text-xs text-stone-800 font-semibold">
                    Include LED, Video & Photography Rider (Live switching, audience emotional reaction capture)
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer p-3 bg-rose-50/80 border border-rose-300 rounded-xl hover:border-rose-400 transition-colors">
                  <input
                    type="checkbox"
                    checked={formData.mandatoryAcClause}
                    onChange={(e) => setFormData({ ...formData, mandatoryAcClause: e.target.checked })}
                    className="w-4 h-4 rounded-sm text-rose-800 accent-rose-800 mt-0.5 flex-shrink-0"
                  />
                  <div className="space-y-0.5">
                    <span className="text-xs text-rose-950 font-bold block">
                      Strict Hall AC & Vocal Protection Clause
                    </span>
                    <span className="text-[11px] text-rose-900 leading-relaxed block">
                      If poor audio acoustics or failed auditorium AC causes vocal strain or throat damage to Manish Vaghasiya, speaker has full statutory authority to stop session & claim additional damages.
                    </span>
                  </div>
                </label>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 text-xs font-bold text-stone-600 hover:text-stone-900 rounded-xl hover:bg-stone-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-rose-800 hover:bg-rose-900 text-white rounded-xl text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Generating Agreement...' : editingId ? 'Update Agreement' : 'Generate Agreement Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW DIGITAL SIGNATURE MODAL */}
      {selectedAgreementForSig && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                Captured Digital Signature
              </h3>
              <button
                type="button"
                onClick={() => setSelectedAgreementForSig(null)}
                className="w-7 h-7 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 hover:text-stone-800 flex items-center justify-center transition-colors"
                aria-label="Close"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600">
              <div>
                Signatory: <strong className="text-slate-900">{selectedAgreementForSig.agreedSignatoryName}</strong>
              </div>
              <div>
                Designation: <strong className="text-slate-900">{selectedAgreementForSig.agreedSignatoryDesignation}</strong>
              </div>
              <div>
                Signed At: <strong className="text-slate-900">
                  {selectedAgreementForSig.agreedAt ? new Date(selectedAgreementForSig.agreedAt).toLocaleString('en-IN') : 'N/A'}
                </strong>
              </div>
              {selectedAgreementForSig.agreedIpAddress && (
                <div className="font-mono text-[11px] text-slate-400">
                  IP: {selectedAgreementForSig.agreedIpAddress}
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedAgreementForSig.agreedSignatorySignature}
                alt="Signature"
                className="max-h-28 w-auto object-contain"
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedAgreementForSig(null)}
              className="w-full py-2 bg-slate-900 text-white rounded-xl text-xs font-bold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
