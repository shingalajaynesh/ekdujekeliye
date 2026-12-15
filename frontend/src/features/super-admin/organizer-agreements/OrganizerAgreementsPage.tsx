'use client';

import React, { useState, useEffect } from 'react';
import { useAdmin } from '../../admin/context/AdminContext';
import {
  OrganizerAgreement,
  AgreementStats,
  CreateAgreementPayload,
  organizerAgreementApi
} from '../../../services/admin/organizerAgreementApi';
import toast from 'react-hot-toast';
import { LoadErrorBanner } from '@/components/admin/LoadErrorBanner';
import { OrganizerAgreementSignatureModal } from './OrganizerAgreementSignatureModal';
import { OrganizerAgreementFormModal } from './OrganizerAgreementFormModal';
import { OrganizerAgreementsList } from './OrganizerAgreementsList';
import { formatToEventDateString, buildAllInclusivePolicyNote } from './organizerAgreementHelpers';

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

      <OrganizerAgreementsList
        loading={loading}
        agreements={agreements}
        openCreateModal={openCreateModal}
        setSelectedAgreementForSig={setSelectedAgreementForSig}
        handleCopyLink={handleCopyLink}
        handleWhatsAppShare={handleWhatsAppShare}
        openEditModal={openEditModal}
        handleDelete={handleDelete}
      />

      <OrganizerAgreementFormModal
        showModal={showModal}
        editingId={editingId}
        setShowModal={setShowModal}
        handleFormSubmit={handleFormSubmit}
        formData={formData}
        handleProgramSelect={handleProgramSelect}
        programs={programs}
        setFormData={setFormData}
        submitting={submitting}
      />

      <OrganizerAgreementSignatureModal
        selectedAgreementForSig={selectedAgreementForSig}
        setSelectedAgreementForSig={setSelectedAgreementForSig}
      />
    </div>
  );
};
