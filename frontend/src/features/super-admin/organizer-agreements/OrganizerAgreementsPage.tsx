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
        if (res.stats) setStats(res.stats);
      }
    } catch (err: unknown) {
      console.error(err);
      toast.error('Failed to load organizer agreements.');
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
        eventDate: found.date || '',
        eventTime: found.time || '8:30 PM',
        eventVenue: found.venue || '',
        eventCity: found.city || ''
      }));
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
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
      eventDate: item.eventDate,
      eventTime: item.eventTime,
      eventVenue: item.eventVenue,
      eventCity: item.eventCity,
      manishVaghasiyaFee: item.manishVaghasiyaFee,
      transportationCharges: item.transportationCharges,
      transportationNotes: item.transportationNotes,
      kitChargesPerCouple: item.kitChargesPerCouple,
      confirmedCouples: item.confirmedCouples,
      advancePayment: item.advancePayment,
      remainingPayment: item.remainingPayment,
      hotelRoomsCount: item.hotelRoomsCount,
      hotelBookingDuration: item.hotelBookingDuration,
      teamMembersCount: item.teamMembersCount,
      soundRiderEnabled: item.soundRiderEnabled,
      ledRiderEnabled: item.ledRiderEnabled,
      mandatoryAcClause: item.mandatoryAcClause,
      specialTerms: item.specialTerms || '',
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
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-purple-100 text-purple-700 border border-purple-200">
              Contract & Rider Management
            </span>
            <span className="text-xs text-slate-400 font-mono">17 Clauses + AV Riders</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Organizer Booking Agreements
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            ઇવેન્ટ આયોજક પોલિસી, સાઉન્ડ & AC રાઇડર, અને ડિજિટલ સહી કરાર ટ્રેકિંગ.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-bold shadow-md shadow-purple-500/20 transition-all active:scale-[0.98] self-start sm:self-auto"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
          </svg>
          + Create New Agreement
        </button>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
            Total Agreements
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900">
            {stats.total}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Generated contracts</div>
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

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-purple-200/80 bg-purple-50/20 shadow-xs">
          <div className="text-xs font-bold text-purple-700 uppercase tracking-wider mb-1">
            Agreed Fee Value
          </div>
          <div className="text-2xl sm:text-3xl font-black text-purple-700">
            ₹{stats.totalAgreedFee.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-purple-600 mt-1">Executed contract total</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center gap-2">
          <div className="relative flex-1">
            <svg className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by organizer, program, city, or reference code..."
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 transition-all"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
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
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Agreements Table / Cards */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
          <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-slate-500 text-xs sm:text-sm font-medium">Loading agreements...</p>
        </div>
      ) : agreements.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 space-y-3">
          <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-base font-bold text-slate-800">No Organizer Agreements Found</h3>
          <p className="text-slate-500 text-xs max-w-md mx-auto">
            Create an agreement link for upcoming events or adjust search filter.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-xs"
          >
            + Create First Agreement
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {agreements.map((item) => (
            <div
              key={item._id}
              className="bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 p-4 sm:p-5 shadow-xs transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              {/* Main Info */}
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200">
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
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-slate-100 text-slate-600 border border-slate-200">
                      Draft
                    </span>
                  )}

                  <span className="text-xs text-slate-400">
                    Created {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN') : ''}
                  </span>
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                    {item.programName} — <span className="text-purple-700">{item.eventCity}</span>
                  </h3>
                  <p className="text-xs text-slate-600 font-medium">
                    Organizer: <strong className="text-slate-800">{item.organizerName}</strong>
                    {item.organizerRepresentative && ` (${item.organizerRepresentative})`}
                    {item.organizerPhone && ` • ${item.organizerPhone}`}
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                  <span>Date: {item.eventDate} ({item.eventTime})</span>
                  <span>Venue: {item.eventVenue}</span>
                  <span className="font-semibold text-rose-700">
                    Fee: ₹{Number(item.manishVaghasiyaFee || 0).toLocaleString('en-IN')}
                  </span>
                  <span>
                    Adv: <strong className="text-emerald-600">₹{Number(item.advancePayment || 0).toLocaleString('en-IN')}</strong>
                  </span>
                  <span>
                    Bal: <strong className="text-rose-600">₹{Number(item.remainingPayment || 0).toLocaleString('en-IN')}</strong>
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
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors flex items-center gap-1"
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
                  className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg text-xs font-bold transition-colors flex items-center gap-1"
                >
                  Open Form ↗
                </a>

                <button
                  type="button"
                  onClick={() => openEditModal(item)}
                  className="px-2.5 py-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg text-xs font-semibold"
                  title="Edit parameters"
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(item._id, item.organizerName)}
                  className="px-2.5 py-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg text-xs font-semibold"
                  title="Delete"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 md:p-8 max-h-[90vh] overflow-y-auto space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-purple-600">
                  {editingId ? 'Edit Contract' : 'Create New Agreement'}
                </span>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {editingId ? 'Update Organizer Agreement' : 'Generate Event Organizer Agreement'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-700 text-lg p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-5 text-xs sm:text-sm">
              {/* Optional: Pick from existing system Events */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Prefill From Existing Event (Optional)
                </label>
                <select
                  value={formData.eventId || ''}
                  onChange={(e) => handleProgramSelect(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs focus:ring-2 focus:ring-purple-500"
                >
                  <option value="">-- Choose an Event to Auto-Fill (or enter manually) --</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.city} ({p.date})
                    </option>
                  ))}
                </select>
              </div>

              {/* Event Name & City */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Program / Event Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.programName}
                    onChange={(e) => setFormData({ ...formData, programName: e.target.value })}
                    placeholder="e.g. Ek Duje Ke Liye"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Event City *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.eventCity}
                    onChange={(e) => setFormData({ ...formData, eventCity: e.target.value })}
                    placeholder="e.g. Surat, Ahmedabad, Rajkot"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
              </div>

              {/* Event Date & Time & Venue */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Event Date *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.eventDate}
                    onChange={(e) => setFormData({ ...formData, eventDate: e.target.value })}
                    placeholder="e.g. 24 JAN 2026"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Event Time
                  </label>
                  <input
                    type="text"
                    value={formData.eventTime}
                    onChange={(e) => setFormData({ ...formData, eventTime: e.target.value })}
                    placeholder="e.g. 8:30 PM"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Venue Details *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.eventVenue}
                    onChange={(e) => setFormData({ ...formData, eventVenue: e.target.value })}
                    placeholder="e.g. Sardar Patel Smruti Bhavan"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
              </div>

              {/* Organizer Information */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Organizer Particulars
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Organization / Trust / Company Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.organizerName}
                      onChange={(e) => setFormData({ ...formData, organizerName: e.target.value })}
                      placeholder="e.g. Rotary Club / Royal Events"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Representative / Contact Person
                    </label>
                    <input
                      type="text"
                      value={formData.organizerRepresentative}
                      onChange={(e) => setFormData({ ...formData, organizerRepresentative: e.target.value })}
                      placeholder="e.g. Nileshbhai Patel"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Contact Phone (for WhatsApp)
                    </label>
                    <input
                      type="tel"
                      value={formData.organizerPhone}
                      onChange={(e) => setFormData({ ...formData, organizerPhone: e.target.value })}
                      placeholder="e.g. 98250XXXXX"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Contact Email
                    </label>
                    <input
                      type="email"
                      value={formData.organizerEmail}
                      onChange={(e) => setFormData({ ...formData, organizerEmail: e.target.value })}
                      placeholder="organizer@example.com"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* Financial Terms */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Commercial & Financial Terms
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Manish Vaghasiya Fee (₹)
                    </label>
                    <input
                      type="number"
                      value={formData.manishVaghasiyaFee}
                      onChange={(e) => {
                        const fee = Number(e.target.value) || 0;
                        setFormData({
                          ...formData,
                          manishVaghasiyaFee: fee,
                          remainingPayment: Math.max(0, fee - (formData.advancePayment || 0))
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Advance Received (₹)
                    </label>
                    <input
                      type="number"
                      value={formData.advancePayment}
                      onChange={(e) => {
                        const adv = Number(e.target.value) || 0;
                        setFormData({
                          ...formData,
                          advancePayment: adv,
                          remainingPayment: Math.max(0, (formData.manishVaghasiyaFee || 0) - adv)
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-bold text-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Remaining Payment Due (₹)
                    </label>
                    <input
                      type="number"
                      value={formData.remainingPayment}
                      onChange={(e) => setFormData({ ...formData, remainingPayment: Number(e.target.value) || 0 })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-bold text-rose-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Kit Charge Per Couple (₹)
                    </label>
                    <input
                      type="number"
                      value={formData.kitChargesPerCouple}
                      onChange={(e) => setFormData({ ...formData, kitChargesPerCouple: Number(e.target.value) || 0 })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Confirmed / Target Couple Count
                    </label>
                    <input
                      type="number"
                      value={formData.confirmedCouples}
                      onChange={(e) => setFormData({ ...formData, confirmedCouples: Number(e.target.value) || 0 })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* Technical Riders & Strict AC Checkboxes */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                <div className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-1">
                  Technical Rider & Safety Policies
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.soundRiderEnabled}
                    onChange={(e) => setFormData({ ...formData, soundRiderEnabled: e.target.checked })}
                    className="w-4 h-4 rounded-sm text-purple-600"
                  />
                  <span className="text-xs text-slate-700 font-semibold">
                    Include Sound Technical Rider (Cordless Mics, FOH PA, Stage Monitors, Audio Playback)
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.ledRiderEnabled}
                    onChange={(e) => setFormData({ ...formData, ledRiderEnabled: e.target.checked })}
                    className="w-4 h-4 rounded-sm text-purple-600"
                  />
                  <span className="text-xs text-slate-700 font-semibold">
                    Include LED, Video & Photography Rider (Live switching, audience emotional reaction capture)
                  </span>
                </label>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.mandatoryAcClause}
                    onChange={(e) => setFormData({ ...formData, mandatoryAcClause: e.target.checked })}
                    className="w-4 h-4 rounded-sm text-rose-600 mt-0.5"
                  />
                  <span className="text-xs text-rose-900 font-bold">
                    Strict Hall AC & Vocal Protection Clause: If poor sound / failed AC causes vocal strain or throat damage to Manish Vaghasiya, speaker has authority to stop session & claim extra damages.
                  </span>
                </label>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingId ? 'Update Agreement' : 'Generate Agreement Link'}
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
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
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
