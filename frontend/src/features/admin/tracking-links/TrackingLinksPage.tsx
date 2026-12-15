'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '../context/AdminContext';
import {
  LinkIcon,
  PlusIcon,
  RefreshCwIcon,
  CopyIcon,
  UsersIcon,
  DollarSignIcon,
  SearchIcon,
  CheckCircleIcon
} from '../../../components/Icons';
import { trackingLinkApi } from '../../../services/admin/trackingLinkApi';
import { TrackingLink, TrackingLinkStats, TrackingRegistrationItem } from '../../../types/tracking';
import { Program } from '../../../types/event';
import { LoadErrorBanner } from '@/components/admin/LoadErrorBanner';
import { TrackingLinkEditModal } from './TrackingLinkEditModal';
import { TrackingLinkRegistrationsModal } from './TrackingLinkRegistrationsModal';
import { TrackingLinkCreateModal } from './TrackingLinkCreateModal';
import { TrackingLinksTable } from './TrackingLinksTable';

export type LinkTier = { id: string; name: string; price: number };

const findProgram = (programs: Program[], programId?: string) =>
  programs.find((p) => p.id === programId || p.slug === programId);

/** Paid tiers a partner link can sell, read from the event (cheapest first). Private and free tiers are excluded. */
const linkTiersFor = (program?: Program): LinkTier[] =>
  (program?.zones || [])
    .filter((z) => Number(z.price) > 0 && z.isPublic !== false)
    .map((z) => ({ id: z.id, name: z.name, price: Number(z.price) }))
    .sort((a, b) => a.price - b.price);

export function TrackingLinksPage() {
  const { selectedProgramId: globalProgramId, programs } = useAdmin();
  const [selectedProgramId, setSelectedProgramId] = useState<string>(globalProgramId || 'all');

  const [links, setLinks] = useState<TrackingLink[]>([]);
  const [stats, setStats] = useState<TrackingLinkStats>({
    totalLinks: 0,
    totalRegistrations: 0,
    totalRevenue: 0
  });
  const [loading, setLoading] = useState(true);
  // A failed load stays visible, so an empty list is never shown as real.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state (Create)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAllowedTiers, setNewAllowedTiers] = useState<string[]>([]);
  const [newNotes, setNewNotes] = useState('');

  // Modals state (Edit)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<TrackingLink | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [editAllowedTiers, setEditAllowedTiers] = useState<string[]>([]);
  const [editNotes, setEditNotes] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // View registrations modal
  const [selectedLinkForRegistrations, setSelectedLinkForRegistrations] = useState<TrackingLink | null>(null);
  const [registrations, setRegistrations] = useState<TrackingRegistrationItem[]>([]);
  const [loadingRegistrations, setLoadingRegistrations] = useState(false);
  const [regSearchQuery, setRegSearchQuery] = useState('');

  useEffect(() => {
    if (globalProgramId) {
      setSelectedProgramId(globalProgramId);
    }
  }, [globalProgramId]);

  const createTiers = useMemo(() => linkTiersFor(findProgram(programs, selectedProgramId)), [programs, selectedProgramId]);
  const editTiers = useMemo(() => linkTiersFor(findProgram(programs, editingLink?.programId)), [programs, editingLink]);
  const tierLabel = (programId: string, tierId: string) => {
    const zone = findProgram(programs, programId)?.zones?.find((z) => z.id === tierId);
    return zone ? `${zone.name} (₹${Number(zone.price || 0).toLocaleString('en-IN')})` : tierId;
  };

  const openCreateModal = () => {
    if (!selectedProgramId || selectedProgramId === 'all') {
      toast.error('Choose the event first, then create its tracking link.');
      return;
    }
    if (createTiers.length === 0) {
      toast.error('This event has no paid public tiers yet. Add them in Event Slots first.');
      return;
    }
    setNewAllowedTiers([createTiers[0].id]);
    setIsCreateModalOpen(true);
  };

  const fetchLinks = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    try {
      const prog = selectedProgramId || 'all';
      const res = await trackingLinkApi.getLinks(prog);
      if (res.success) {
        setLinks(res.links || []);
        setLoadError(null);
        setStats(res.stats || { totalLinks: 0, totalRegistrations: 0, totalRevenue: 0 });
      }
    } catch (err: any) {
      if (!isSilent) {
        toast.error(err.message || 'ટ્રેકિંગ લિંક્સ લોડ કરવામાં ભૂલ આવી');
        setLoadError(err instanceof Error && err.message ? err.message : 'Could not load.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedProgramId]);

  useEffect(() => {
    fetchLinks(false);
  }, [fetchLinks]);

  // Create new tracking link
  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error('કૃપા કરીને પાર્ટનરનું નામ દાખલ કરો');
      return;
    }
    const cleanCode = newCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode || cleanCode.length < 2) {
      toast.error('ટ્રેકિંગ કોડ ઓછામાં ઓછો 2 અક્ષરનો હોવો જોઈએ');
      return;
    }

    setIsCreating(true);
    try {
      if (newAllowedTiers.length === 0) {
        toast.error('ઓછામાં ઓછી એક બેઠક શ્રેણી પસંદ કરો');
        return;
      }
      const tiersToSave = newAllowedTiers;
      const res = await trackingLinkApi.createLink({
        name: newName.trim(),
        code: cleanCode,
        phone: newPhone.trim(),
        targetZoneId: tiersToSave[0],
        allowedTiers: tiersToSave,
        programId: selectedProgramId,
        notes: newNotes.trim()
      });

      if (res.success) {
        toast.success(`ટ્રેકિંગ લિંક "${cleanCode}" સફળતાપૂર્વક બની ગઈ!`);
        setIsCreateModalOpen(false);
        setNewName('');
        setNewCode('');
        setNewPhone('');
        setNewNotes('');
        setNewAllowedTiers([]);
        fetchLinks(true);
      }
    } catch (err: any) {
      toast.error(err.message || 'લિંક બનાવવામાં નિષ્ફળતા આવી');
    } finally {
      setIsCreating(false);
    }
  };

  // Open Edit Modal
  const handleOpenEditModal = (link: TrackingLink) => {
    setEditingLink(link);
    setEditName(link.name || '');
    setEditPhone(link.phone || '');
    setEditStatus(link.status || 'ACTIVE');
    setEditAllowedTiers(
      link.allowedTiers && link.allowedTiers.length > 0
        ? link.allowedTiers
        : [link.targetZoneId].filter(Boolean)
    );
    setEditNotes(link.notes || '');
    setIsEditModalOpen(true);
  };

  // Save Edit Link
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLink) return;
    if (!editName.trim()) {
      toast.error('કૃપા કરીને પાર્ટનરનું નામ દાખલ કરો');
      return;
    }
    if (editAllowedTiers.length === 0) {
      toast.error('ઓછામાં ઓછી એક બેઠક શ્રેણી પસંદ કરો');
      return;
    }
    setIsSavingEdit(true);
    try {
      const res = await trackingLinkApi.updateLink(editingLink._id, {
        name: editName.trim(),
        phone: editPhone.trim(),
        status: editStatus,
        allowedTiers: editAllowedTiers,
        targetZoneId: editAllowedTiers[0],
        notes: editNotes.trim()
      });
      if (res.success) {
        toast.success(`ટ્રેકિંગ લિંક "${editingLink.code}" સફળતાપૂર્વક અપડેટ થઈ ગઈ!`);
        setIsEditModalOpen(false);
        setEditingLink(null);
        fetchLinks(true);
      }
    } catch (err: any) {
      toast.error(err.message || 'અપડેટ કરવામાં ભૂલ આવી');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Toggle active/inactive
  const handleToggleStatus = async (link: TrackingLink) => {
    const nextStatus = link.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await trackingLinkApi.updateLink(link._id, { status: nextStatus });
      if (res.success) {
        toast.success(`લિંક ${nextStatus === 'ACTIVE' ? 'સક્રિય' : 'નિષ્ક્રિય'} કરવામાં આવી`);
        setLinks(prev => prev.map(l => (l._id === link._id ? { ...l, status: nextStatus } : l)));
      }
    } catch (err: any) {
      toast.error(err.message || 'સ્ટેટસ બદલવામાં ભૂલ આવી');
    }
  };

  // Delete tracking link
  const handleDeleteLink = async (link: TrackingLink) => {
    if (!window.confirm(`શું તમે ખરેખર ટ્રેકિંગ લિંક "${link.name} (${link.code})" ડિલીટ કરવા માંગો છો?`)) {
      return;
    }
    try {
      const res = await trackingLinkApi.deleteLink(link._id);
      if (res.success) {
        toast.success(`લિંક "${link.code}" સફળતાપૂર્વક ડિલીટ થઈ`);
        setLinks(prev => prev.filter(l => l._id !== link._id));
      }
    } catch (err: any) {
      toast.error(err.message || 'ડિલીટ કરવામાં ભૂલ આવી');
    }
  };

  // Open Registrations Modal
  const handleViewRegistrations = async (link: TrackingLink) => {
    setSelectedLinkForRegistrations(link);
    setLoadingRegistrations(true);
    try {
      const res = await trackingLinkApi.getLinkRegistrations(link._id);
      if (res.success) {
        setRegistrations(res.registrations || []);
      }
    } catch (err: any) {
      toast.error(err.message || 'રજીસ્ટ્રેશન વિગતો લોડ થઈ શકી નથી');
    } finally {
      setLoadingRegistrations(false);
    }
  };

  // Helper links
  const getRegistrationUrl = (link: TrackingLink) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    const eventPath = `${origin}/event/${encodeURIComponent(link.programId)}?ref=${encodeURIComponent(link.code)}`;
    if (link.allowedTiers && link.allowedTiers.length > 1) return eventPath;
    const singleTier = link.allowedTiers?.[0] || link.targetZoneId;
    return singleTier ? `${eventPath}&tier=${encodeURIComponent(singleTier)}` : eventPath;
  };

  const getPublicTrackUrl = (code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    return `${origin}/track/${encodeURIComponent(code)}`;
  };

  const copyToClipboard = (text: string, label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      toast.success(`${label} કૉપિ થઈ ગઈ!`, {
        icon: <CopyIcon className="w-4 h-4 text-emerald-600" />
      });
    }
  };

  const shareOnWhatsApp = (link: TrackingLink) => {
    const regUrl = getRegistrationUrl(link);
    let tierText = '';
    if (link.allowedTiers && link.allowedTiers.length > 1) {
      const tierNames = link.allowedTiers.map(id => tierLabel(link.programId, id)).join(', ');
      tierText = `\nઉપલબ્ધ બેઠક શ્રેણીઓ: ${tierNames}`;
    } else if (link.targetZoneName) {
      tierText = `\n${link.targetZoneName} પાસ (₹${Number(link.targetPrice || 0).toLocaleString('en-IN')})`;
    }
    const event = findProgram(programs, link.programId);
    const eventLabel = [event?.name || link.programName, [event?.date, event?.city].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
    const text = `નમસ્તે! હું ${link.name}.\n\n${eventLabel} માટે મારી ખાસ પાર્ટનર લિંક:\n${regUrl}\n${tierText}\n\nઆ લિંક દ્વારા તમારું ઓનલાઇન રજીસ્ટ્રેશન કન્ફર્મ કરો. (ઓનલાઇન પેમેન્ટ ફક્ત Razorpay દ્વારા માન્ય છે)`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
  };

  // Filter links
  const filteredLinks = useMemo(() => {
    if (!searchQuery.trim()) return links;
    const q = searchQuery.toLowerCase().trim();
    return links.filter(
      l =>
        l.name.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q) ||
        (l.phone && l.phone.includes(q))
    );
  }, [links, searchQuery]);

  // Filter registrations inside modal
  const filteredModalRegistrations = useMemo(() => {
    if (!regSearchQuery.trim()) return registrations;
    const q = regSearchQuery.toLowerCase().trim();
    return registrations.filter(
      r =>
        r.coupleName.toLowerCase().includes(q) ||
        r.inquiryId.toLowerCase().includes(q) ||
        (r.phone && r.phone.includes(q))
    );
  }, [registrations, regSearchQuery]);

  return (
    <div className="space-y-6 pb-12 w-full min-w-0">
      {loadError && (
        <LoadErrorBanner
          title="Could not load tracking links"
          gujaratiTitle="ટ્રેકિંગ લિંક્સ લોડ થઈ નથી"
          message={loadError}
          hasStaleData={links.length > 0}
          onRetry={() => fetchLinks()}
          retrying={loading}
        />
      )}
      {/* Top Header Card - Clean Brand Design System */}
      <div className="bg-white border border-slate-200/90 shadow-xs rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 bg-rose-50 border border-rose-200 rounded-full text-[10px] font-black uppercase tracking-wider text-rose-800">
              Campaign Tracking Links
            </span>
            <span className="text-xs text-slate-400 font-medium">| પાર્ટનર ટ્રેકિંગ લિંક્સ</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 border border-emerald-300 text-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Razorpay Online Only
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
            Campaign Tracking Links &bull; પાર્ટનર ટ્રેકિંગ ડેશબોર્ડ
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed font-medium">
            સુપર એડમિન દ્વારા પાર્ટનર્સ માટે ખાસ ટ્રેકિંગ લિંક્સ. આ લિંક્સ પરથી ફક્ત <strong>Razorpay ઓનલાઇન પેમેન્ટ</strong> સ્વીકારવામાં આવે છે (Cash સંપૂર્ણપણે બ્લોક રહેશે) અને પાર્ટનર માટે પબ્લિક સ્કોરબોર્ડ લિંક (<code className="text-rose-700 bg-rose-50 px-1 py-0.5 rounded font-mono text-[11px]">/track/[code]</code>) ઉપલબ્ધ છે.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => fetchLinks(true)}
            disabled={loading || refreshing}
            className="px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 min-h-[42px]"
            title="રીફ્રેશ કરો"
          >
            <RefreshCwIcon className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-rose-600' : 'text-slate-500'}`} />
            <span>{refreshing ? 'Syncing...' : 'Sync'}</span>
          </button>

          <button
            onClick={openCreateModal}
            className="px-4 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer min-h-[42px]"
          >
            <PlusIcon className="w-4 h-4 stroke-[3]" />
            <span>+ Add Tracking Link (નવી લિંક બનાવો)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards - Clean White Style matching Team 100 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Tracking Links
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
              <LinkIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 font-mono">
              {stats.totalLinks}
            </span>
            <span className="text-xs text-slate-400 font-medium">સક્રિય પાર્ટનર લિંક્સ</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Confirmed Couples (Online)
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <UsersIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-700 font-mono">
              {stats.totalRegistrations}
            </span>
            <span className="text-xs text-emerald-600 font-medium">યુગલો (Razorpay Online)</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Online Revenue (Razorpay)
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <DollarSignIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black tracking-tight text-amber-700 font-mono">
              ₹{stats.totalRevenue.toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-amber-600 font-medium">કુલ Razorpay કલેક્શન</span>
          </div>
        </div>
      </div>

      {/* Search & Summary Bar */}
      <div className="bg-white border border-slate-200/90 shadow-xs rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-96">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by partner name, code, phone..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:bg-white focus:border-rose-400 transition"
          />
        </div>

        <div className="text-xs font-bold text-slate-500">
          Showing <span className="text-slate-900 font-extrabold">{filteredLinks.length}</span> of {links.length} tracking links
        </div>
      </div>

      <TrackingLinksTable
        loading={loading}
        filteredLinks={filteredLinks}
        searchQuery={searchQuery}
        openCreateModal={openCreateModal}
        getRegistrationUrl={getRegistrationUrl}
        getPublicTrackUrl={getPublicTrackUrl}
        tierLabel={tierLabel}
        copyToClipboard={copyToClipboard}
        shareOnWhatsApp={shareOnWhatsApp}
        handleToggleStatus={handleToggleStatus}
        handleOpenEditModal={handleOpenEditModal}
        handleViewRegistrations={handleViewRegistrations}
        handleDeleteLink={handleDeleteLink}
      />

      <TrackingLinkCreateModal
        isCreateModalOpen={isCreateModalOpen}
        setIsCreateModalOpen={setIsCreateModalOpen}
        handleCreateLink={handleCreateLink}
        newName={newName}
        setNewName={setNewName}
        newCode={newCode}
        setNewCode={setNewCode}
        newPhone={newPhone}
        setNewPhone={setNewPhone}
        newAllowedTiers={newAllowedTiers}
        createTiers={createTiers}
        setNewAllowedTiers={setNewAllowedTiers}
        newNotes={newNotes}
        setNewNotes={setNewNotes}
        isCreating={isCreating}
      />

      <TrackingLinkRegistrationsModal
        selectedLinkForRegistrations={selectedLinkForRegistrations}
        registrations={registrations}
        setSelectedLinkForRegistrations={setSelectedLinkForRegistrations}
        regSearchQuery={regSearchQuery}
        setRegSearchQuery={setRegSearchQuery}
        loadingRegistrations={loadingRegistrations}
        filteredModalRegistrations={filteredModalRegistrations}
      />

      <TrackingLinkEditModal
        isEditModalOpen={isEditModalOpen}
        editingLink={editingLink}
        setIsEditModalOpen={setIsEditModalOpen}
        setEditingLink={setEditingLink}
        handleSaveEdit={handleSaveEdit}
        editName={editName}
        setEditName={setEditName}
        editStatus={editStatus}
        setEditStatus={setEditStatus}
        editPhone={editPhone}
        setEditPhone={setEditPhone}
        editAllowedTiers={editAllowedTiers}
        editTiers={editTiers}
        setEditAllowedTiers={setEditAllowedTiers}
        editNotes={editNotes}
        setEditNotes={setEditNotes}
        isSavingEdit={isSavingEdit}
      />
    </div>
  );
}
