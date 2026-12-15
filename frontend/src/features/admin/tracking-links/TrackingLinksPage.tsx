'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '../context/AdminContext';
import {
  LinkIcon,
  PlusIcon,
  RefreshCwIcon,
  Share2Icon,
  CopyIcon,
  ExternalLinkIcon,
  UsersIcon,
  DollarSignIcon,
  ShieldCheckIcon,
  Trash2Icon,
  CheckCircle2Icon,
  XCircleIcon,
  SearchIcon,
  XIcon,
  EyeIcon,
  PhoneIcon,
  EditIcon,
  CheckCircleIcon
} from '../../../components/Icons';
import { trackingLinkApi } from '../../../services/admin/trackingLinkApi';
import { TrackingLink, TrackingLinkStats, TrackingRegistrationItem } from '../../../types/tracking';
import { Program } from '../../../types/event';
import { LoadErrorBanner } from '@/components/admin/LoadErrorBanner';

type LinkTier = { id: string; name: string; price: number };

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

      {/* Table of Tracking Links */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-500">લોડ થઈ રહ્યું છે...</p>
          </div>
        ) : filteredLinks.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400 border border-slate-200">
              <LinkIcon className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-slate-800">કોઈ ટ્રેકિંગ લિંક મળી નથી</h3>
              <p className="text-xs text-slate-500">
                {searchQuery ? 'સર્ચ ક્વેરી સાથે કોઈ લિંક મેળ ખાતી નથી.' : 'નવી લિંક ઉમેરવા માટે ઉપર "+ Add Tracking Link" બટન દબાવો.'}
              </p>
            </div>
            {!searchQuery && (
              <button
                onClick={openCreateModal}
                className="px-4 py-2 bg-rose-700 text-white rounded-xl text-xs font-bold hover:bg-rose-800 transition"
              >
                + Add First Tracking Link
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase text-[10px] tracking-wider font-extrabold">
                  <th className="py-3.5 px-4">Partner &amp; Code</th>
                  <th className="py-3.5 px-4">Seating Tier</th>
                  <th className="py-3.5 px-4">Direct Registration Link</th>
                  <th className="py-3.5 px-4">Public Stats (/track)</th>
                  <th className="py-3.5 px-4 text-center">Confirmed</th>
                  <th className="py-3.5 px-4 text-center">Revenue</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLinks.map(link => {
                  const regUrl = getRegistrationUrl(link);
                  const trackUrl = getPublicTrackUrl(link.code);

                  return (
                    <tr key={link._id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Partner Name & Code */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1">
                          <div className="font-extrabold text-slate-900 text-sm">{link.name}</div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-[11px]">
                              {link.code}
                            </span>
                            {link.phone && (
                              <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                                <PhoneIcon className="w-3 h-3 text-slate-400" />
                                {link.phone}
                              </span>
                            )}
                          </div>
                          {link.notes && <p className="text-[10px] text-slate-500 italic mt-0.5">{link.notes}</p>}
                        </div>
                      </td>

                      {/* Tier & Payment Mode */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1.5 max-w-xs">
                          {link.allowedTiers && link.allowedTiers.length > 1 ? (
                            <>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-extrabold text-slate-900 text-xs">
                                  {link.allowedTiers.length} Tiers Allowed:
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {link.allowedTiers.map(tierId => {
                                  return (
                                    <span
                                      key={tierId}
                                      className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200"
                                    >
                                      {tierLabel(link.programId, tierId)}
                                    </span>
                                  );
                                })}
                              </div>
                            </>
                          ) : (
                            <span className="font-bold text-slate-800 block">
                              {link.targetZoneName || link.targetZoneId} (₹{Number(link.targetPrice || 0).toLocaleString('en-IN')})
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <ShieldCheckIcon className="w-3 h-3 text-emerald-600" />
                            Razorpay Online Only
                          </span>
                        </div>
                      </td>

                      {/* Direct Registration Link */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1.5 max-w-xs">
                          <div className="p-2 bg-slate-50 rounded-lg border border-slate-200 font-mono text-[10px] text-slate-700 truncate select-all">
                            {regUrl}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(regUrl, 'રજીસ્ટ્રેશન લિંક')}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold text-[10px] flex items-center gap-1 transition cursor-pointer"
                            >
                              <CopyIcon className="w-3 h-3" />
                              Copy
                            </button>
                            <button
                              type="button"
                              onClick={() => shareOnWhatsApp(link)}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg font-bold text-[10px] flex items-center gap-1 transition cursor-pointer"
                            >
                              <Share2Icon className="w-3 h-3 text-emerald-600" />
                              WhatsApp
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Public Stats Page Link */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1.5 max-w-xs">
                          <div className="p-2 bg-amber-50/70 rounded-lg border border-amber-200 font-mono text-[10px] text-amber-900 truncate select-all">
                            {trackUrl}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(trackUrl, 'પબ્લિક સ્કોરબોર્ડ લિંક')}
                              className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg font-bold text-[10px] flex items-center gap-1 transition cursor-pointer"
                            >
                              <CopyIcon className="w-3 h-3" />
                              Copy
                            </button>
                            <a
                              href={`/track/${encodeURIComponent(link.code)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold text-[10px] flex items-center gap-1 transition"
                            >
                              <ExternalLinkIcon className="w-3 h-3" />
                              Open
                            </a>
                          </div>
                        </div>
                      </td>

                      {/* Confirmed Couples Count */}
                      <td className="py-4 px-4 align-top text-center">
                        <span className="font-extrabold text-sm text-slate-900 block font-mono">
                          {link.registeredCount || 0}
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium">Couples</span>
                      </td>

                      {/* Revenue */}
                      <td className="py-4 px-4 align-top text-center">
                        <span className="font-extrabold text-sm text-emerald-700 block font-mono">
                          ₹{(link.totalRevenue || 0).toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">{link.clickCount || 0} clicks</span>
                      </td>

                      {/* Status Toggle */}
                      <td className="py-4 px-4 align-top text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(link)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-extrabold text-[10px] uppercase tracking-wider transition cursor-pointer border ${
                            link.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                          }`}
                        >
                          {link.status === 'ACTIVE' ? (
                            <>
                              <CheckCircle2Icon className="w-3 h-3 text-emerald-600" />
                              Active
                            </>
                          ) : (
                            <>
                              <XCircleIcon className="w-3 h-3 text-slate-500" />
                              Inactive
                            </>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(link)}
                            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer border border-transparent hover:border-slate-200"
                            title="લિંક એડિટ કરો (Edit Link)"
                          >
                            <EditIcon className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleViewRegistrations(link)}
                            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer border border-transparent hover:border-slate-200"
                            title="રજીસ્ટ્રેશન વિગતો જુઓ"
                          >
                            <EyeIcon className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLink(link)}
                            className="p-2 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="ડિલીટ કરો"
                          >
                            <Trash2Icon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE TRACKING LINK MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-slate-200 relative">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
              <div className="space-y-0.5">
                <h3 className="text-base font-black text-slate-900">Create New Tracking Link</h3>
                <p className="text-xs text-slate-500">નવી ઓનલાઇન કેમ્પેઈન ટ્રેકિંગ લિંક બનાવો</p>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLink} className="space-y-4">
              {/* Partner Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Partner / Associate Name (પાર્ટનરનું નામ) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={e => {
                    setNewName(e.target.value);
                    if (!newCode) {
                      const slug = e.target.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
                      setNewCode(slug.slice(0, 15));
                    }
                  }}
                  placeholder="e.g. Jaydeep Vekariya"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white transition"
                />
              </div>

              {/* Code */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Referral / Tracking Code (રેફરલ કોડ) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newCode}
                  onChange={e => setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                  placeholder="e.g. JAYDEEP"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono uppercase tracking-wider text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white transition"
                />
                <span className="text-[10px] text-slate-500 block">લિંક URL: ...?ref={newCode || 'CODE'}</span>
              </div>

              {/* WhatsApp Phone */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Partner WhatsApp Mobile (પાર્ટનરનો મોબાઈલ નંબર)
                </label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={e => setNewPhone(e.target.value)}
                  placeholder="e.g. 9724502954"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white transition"
                />
              </div>

              {/* Target Seating Tiers (Multi-Select) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    Seating Tiers / બેઠક શ્રેણીઓ <span className="text-rose-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (newAllowedTiers.length === createTiers.length) {
                        setNewAllowedTiers(createTiers.slice(0, 1).map(t => t.id));
                      } else {
                        setNewAllowedTiers(createTiers.map(t => t.id));
                      }
                    }}
                    className="text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                  >
                    {newAllowedTiers.length === createTiers.length ? `Reset (${createTiers[0]?.name || 'first tier'} only)` : `Select all ${createTiers.length} tiers`}
                  </button>
                </div>
                <div className="space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  {createTiers.map(tier => {
                    const isChecked = newAllowedTiers.includes(tier.id);
                    return (
                      <label
                        key={tier.id}
                        className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition border ${
                          isChecked
                            ? 'bg-rose-50/70 border-rose-200 text-rose-950 font-bold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                if (newAllowedTiers.length === 1) {
                                  toast.error('ઓછામાં ઓછી એક બેઠક શ્રેણી પસંદ કરવી જરૂરી છે');
                                  return;
                                }
                                setNewAllowedTiers(prev => prev.filter(id => id !== tier.id));
                              } else {
                                setNewAllowedTiers(prev => [...prev, tier.id]);
                              }
                            }}
                            className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                          />
                          <span>{tier.name}</span>
                        </div>
                        <span className="font-mono font-extrabold text-slate-900">
                          ₹{tier.price.toLocaleString('en-IN')}
                        </span>
                      </label>
                    );
                  })}
                </div>
                <span className="text-[10px] text-slate-500 block">
                  {newAllowedTiers.length > 1
                    ? `આ લિંક પરથી યુગલ પસંદ કરેલ ${newAllowedTiers.length} શ્રેણીઓમાંથી કોઈપણ પસંદ કરી શકશે.`
                    : 'આ લિંક પર ફક્ત આ એક જ શ્રેણી દેખાશે.'}
                </span>
              </div>

              {/* Strict Notice */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1 text-emerald-900">
                <div className="font-extrabold text-xs flex items-center gap-1.5">
                  <ShieldCheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Strict Online Payment Enforcement</span>
                </div>
                <p className="text-[11px] leading-relaxed text-emerald-800 font-medium">
                  આ ટ્રેકિંગ લિંક માટે ફક્ત <strong>Razorpay ઓનલાઇન પેમેન્ટ</strong> સ્વીકારાશે. રોકડ (Cash) રજીસ્ટ્રેશન બ્લોક રહેશે.
                </p>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">Notes (નોંધ - ઓપ્શનલ)</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={e => setNewNotes(e.target.value)}
                  placeholder="e.g. Surat Youth Chapter"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs rounded-xl transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isCreating ? 'બની રહ્યું છે...' : 'લિંક બનાવો (Create Link)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW REGISTRATIONS MODAL */}
      {selectedLinkForRegistrations && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 space-y-5 shadow-2xl border border-slate-200 relative max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
              <div className="space-y-0.5">
                <h3 className="text-base font-black text-slate-900">
                  Registered Couples: {selectedLinkForRegistrations.name}
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  Code: {selectedLinkForRegistrations.code} &bull; Total: {registrations.length} registrations
                </p>
              </div>
              <button
                onClick={() => setSelectedLinkForRegistrations(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Filter */}
            <div className="relative">
              <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={regSearchQuery}
                onChange={e => setRegSearchQuery(e.target.value)}
                placeholder="Search registered couples by name, phone, or token..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-rose-500"
              />
            </div>

            {/* Table */}
            <div className="overflow-y-auto flex-1 border border-slate-200 rounded-xl">
              {loadingRegistrations ? (
                <div className="p-8 text-center text-xs text-slate-500 font-bold">
                  વિગતો લોડ થઈ રહી છે...
                </div>
              ) : filteredModalRegistrations.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  આ ટ્રેકિંગ લિંક પર હજી કોઈ રજીસ્ટ્રેશન નોંધાયું નથી.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                    <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-3">Inquiry ID</th>
                      <th className="py-2.5 px-3">Couple Name</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredModalRegistrations.map(r => (
                      <tr key={r.inquiryId} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-rose-700">{r.inquiryId}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{r.coupleName}</td>
                        <td className="py-2.5 px-3 text-slate-600">{r.phone}</td>
                        <td className="py-2.5 px-3 font-bold text-emerald-700">₹{r.amount}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase border ${
                              r.paymentStatus === 'captured' || r.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {r.paymentStatus === 'captured' || r.status === 'approved' ? 'Confirmed' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 text-[10px]">
                          {r.registeredAt ? new Date(r.registeredAt).toLocaleDateString('en-IN') : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedLinkForRegistrations(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition cursor-pointer"
              >
                બંધ કરો
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT TRACKING LINK MODAL */}
      {isEditModalOpen && editingLink && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-slate-200 relative">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
              <div className="space-y-0.5">
                <h3 className="text-base font-black text-slate-900">Edit Tracking Link</h3>
                <p className="text-xs text-slate-500">
                  ટ્રેકિંગ લિંક &bull; <span className="font-mono font-bold text-rose-700">{editingLink.code}</span>
                </p>
              </div>
              <button
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingLink(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              {/* Partner Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Partner / Associate Name (પાર્ટનરનું નામ) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  placeholder="Partner Name"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white transition"
                />
              </div>

              {/* Status & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800">Status (સ્ટેટસ)</label>
                  <select
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white cursor-pointer"
                  >
                    <option value="ACTIVE">ACTIVE (સક્રિય)</option>
                    <option value="INACTIVE">INACTIVE (નિષ્ક્રિય)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800">WhatsApp Mobile</label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={e => setEditPhone(e.target.value)}
                    placeholder="Mobile Number"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white transition"
                  />
                </div>
              </div>

              {/* Allowed Seating Tiers (Multi-Select) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    Allowed Seating Tiers / ઉપલબ્ધ બેઠક શ્રેણીઓ <span className="text-rose-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (editAllowedTiers.length === editTiers.length) {
                        setEditAllowedTiers(editTiers.slice(0, 1).map(t => t.id));
                      } else {
                        setEditAllowedTiers(editTiers.map(t => t.id));
                      }
                    }}
                    className="text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                  >
                    {editAllowedTiers.length === editTiers.length ? `Reset (${editTiers[0]?.name || 'first tier'} only)` : `Select all ${editTiers.length} tiers`}
                  </button>
                </div>
                <div className="space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200 max-h-48 overflow-y-auto">
                  {editTiers.map(tier => {
                    const isChecked = editAllowedTiers.includes(tier.id);
                    return (
                      <label
                        key={tier.id}
                        className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition border ${
                          isChecked
                            ? 'bg-rose-50/70 border-rose-200 text-rose-950 font-bold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                if (editAllowedTiers.length === 1) {
                                  toast.error('ઓછામાં ઓછી એક બેઠક શ્રેણી પસંદ કરવી જરૂરી છે');
                                  return;
                                }
                                setEditAllowedTiers(prev => prev.filter(id => id !== tier.id));
                              } else {
                                setEditAllowedTiers(prev => [...prev, tier.id]);
                              }
                            }}
                            className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                          />
                          <span>{tier.name}</span>
                        </div>
                        <span className="font-mono font-extrabold text-slate-900">
                          ₹{tier.price.toLocaleString('en-IN')}
                        </span>
                      </label>
                    );
                  })}
                </div>
                <span className="text-[10px] text-slate-500 block">
                  આ લિંક પરથી ફક્ત પસંદ કરેલ {editAllowedTiers.length} બેઠક શ્રેણી(ઓ) જ રજીસ્ટ્રેશન માટે ખુલ્લી રહેશે.
                </span>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">Notes (નોંધ)</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={e => setEditNotes(e.target.value)}
                  placeholder="Notes..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingLink(null);
                  }}
                  className="px-4 py-2.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs rounded-xl transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSavingEdit ? 'સેવ થઈ રહ્યું છે...' : 'અપડેટ કરો (Save Changes)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
