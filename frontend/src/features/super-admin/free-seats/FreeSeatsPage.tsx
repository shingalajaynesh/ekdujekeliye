'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '../../admin/context/AdminContext';
import {
  PlusIcon,
  RefreshCwIcon,
  SparklesIcon,
  XCircleIcon,
  SearchIcon,
  EyeIcon,
  TicketIcon
} from '../../../components/Icons';
import { freeSeatsApi } from '../../../services/admin/freeSeatsApi';
import {
  FreeSeatLinkItem,
  FreeSeatStats,
  FreeSeatRegistrationItem,
  FreeSeatLinkType,
  FreeSeatStatus
} from '../../../types/freeSeats';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { getEventZonesList } from '@/utils/eventTiers';
import { LoadErrorBanner } from '@/components/admin/LoadErrorBanner';
import { FreeSeatsPhotoReviewModal } from './FreeSeatsPhotoReviewModal';
import { FreeSeatsRegistrationsDrawer } from './FreeSeatsRegistrationsDrawer';
import { FreeSeatsEditLinkModal } from './FreeSeatsEditLinkModal';
import { FreeSeatsCreateLinkModal } from './FreeSeatsCreateLinkModal';
import { FreeSeatsLinksTable } from './FreeSeatsLinksTable';
import { FreeSeatsCategoryCards } from './FreeSeatsCategoryCards';

interface FreeSeatsPageProps {
  initialTab?: string;
  readOnly?: boolean;
}

export const FreeSeatsPage: React.FC<FreeSeatsPageProps> = ({ initialTab, readOnly: propReadOnly }) => {
  const { programs, selectedProgramId: globalProgramId, setSelectedProgramId: setGlobalProgramId, role, hasFeature } = useAdmin();
  const isReadOnly = Boolean(propReadOnly);
  const canManageFreeSeats = role === 'superadmin' || hasFeature('free_seats');
  const canManageVvip = role === 'superadmin' || hasFeature('vvip_guests');
  const [selectedProgramId, setSelectedProgramId] = useState<string>(globalProgramId || 'all');
  const [includeClosedEvents, setIncludeClosedEvents] = useState(false);

  const [links, setLinks] = useState<FreeSeatLinkItem[]>([]);
  const [stats, setStats] = useState<FreeSeatStats>({
    totalLinks: 0,
    anyTierLinks: 0,
    customTierLinks: 0,
    totalClaimedSeats: 0,
    zoneBreakdown: []
  });

  const [loading, setLoading] = useState(true);
  // A failed load stays visible, so an empty list is never shown as real.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<string>(initialTab || 'ALL');
  const [reviewPhoto, setReviewPhoto] = useState<{ url: string; coupleName: string; inquiryId: string } | null>(null);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      if (initialTab === 'VVIP_GUEST') {
        setNewLinkType('VVIP_GUEST');
        setNewAllowAnyTier(false);
        setNewMaxSeats(1);
      }
    } else if (!canManageFreeSeats && canManageVvip) {
      setActiveTab('VVIP_GUEST');
      setNewLinkType('VVIP_GUEST');
      setNewAllowAnyTier(false);
      setNewMaxSeats(1);
    }
  }, [initialTab, canManageFreeSeats, canManageVvip]);

  // Create Modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newLinkType, setNewLinkType] = useState<FreeSeatLinkType>('GUEST_CUSTOM_TIER');
  const [newAllowAnyTier, setNewAllowAnyTier] = useState<boolean>(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newProgramId, setNewProgramId] = useState('');
  const [newTargetZoneId, setNewTargetZoneId] = useState('');
  const [newMaxSeats, setNewMaxSeats] = useState<number>(5);
  const [newNotes, setNewNotes] = useState('');

  // Edit Modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<FreeSeatLinkItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editLinkType, setEditLinkType] = useState<FreeSeatLinkType>('GUEST_CUSTOM_TIER');
  const [editAllowAnyTier, setEditAllowAnyTier] = useState<boolean>(false);
  const [editTargetZoneId, setEditTargetZoneId] = useState('');
  const [editMaxSeats, setEditMaxSeats] = useState<number>(5);
  const [editStatus, setEditStatus] = useState<FreeSeatStatus>('ACTIVE');
  const [editNotes, setEditNotes] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // View registrations drawer state
  const [selectedLinkForRegistrations, setSelectedLinkForRegistrations] = useState<FreeSeatLinkItem | null>(null);
  const [registrations, setRegistrations] = useState<FreeSeatRegistrationItem[]>([]);
  const [loadingRegistrations, setLoadingRegistrations] = useState(false);
  const [regSearchQuery, setRegSearchQuery] = useState('');

  // Sync with global program selection
  useEffect(() => {
    if (globalProgramId) {
      setSelectedProgramId(globalProgramId);
    }
  }, [globalProgramId]);

  // Set default event for create modal dynamically from selected event filter or nearest upcoming event
  useEffect(() => {
    if (!programs || programs.length === 0) return;
    if (selectedProgramId && selectedProgramId !== 'all' && programs.some((p) => p.id === selectedProgramId)) {
      if (!isCreateModalOpen) {
        setNewProgramId(selectedProgramId);
      }
      return;
    }
    if (!newProgramId || !programs.some((p) => p.id === newProgramId)) {
      setNewProgramId(programs[0].id);
    }
  }, [programs, selectedProgramId, newProgramId, isCreateModalOpen]);

  // Sync selected event filter globally & ensure target zone defaults dynamically from chosen event
  const handleProgramChange = (val: string) => {
    setSelectedProgramId(val);
    setGlobalProgramId(val);
    setActiveTab('ALL');
  };

  useEffect(() => {
    if (!programs || programs.length === 0) return;
    if (newProgramId) {
      const targetEv = programs.find((p) => p.id === newProgramId || p.slug === newProgramId);
      const zones = getEventZonesList(targetEv);
      if (zones.length > 0 && (!newTargetZoneId || !zones.some((z) => z.id === newTargetZoneId))) {
        setNewTargetZoneId(zones[0].id);
      } else if (zones.length === 0 && newTargetZoneId) {
        setNewTargetZoneId('');
      }
    }
  }, [programs, newProgramId, newTargetZoneId]);

  // Fetch free seat links
  const fetchLinks = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    try {
      const prog = selectedProgramId || 'all';
      const res = await freeSeatsApi.getLinks(prog, includeClosedEvents);
      if (res.success) {
        setLinks(res.links || []);
        setLoadError(null);
        setStats(res.stats || {
          totalLinks: 0,
          anyTierLinks: 0,
          customTierLinks: 0,
          totalClaimedSeats: 0,
          zoneBreakdown: []
        });
      }
    } catch (err: any) {
      if (!isSilent) {
        toast.error(err.message || 'Failed to load free seat links.');
        setLoadError(err instanceof Error && err.message ? err.message : 'Could not load.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedProgramId, includeClosedEvents]);

  useEffect(() => {
    fetchLinks(false);
  }, [fetchLinks]);

  // Handle Create Link
  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) {
      toast.error('Read-only mode: Vidura accounts cannot create links.');
      return;
    }
    if (!newName.trim()) {
      toast.error('કૃપા કરીને નામ દાખલ કરો (Name is required).');
      return;
    }

    if (!newProgramId) {
      toast.error('કૃપા કરીને ઇવેન્ટ સ્લોટ પસંદ કરો (Event program is required).');
      return;
    }

    const effectiveLinkType: FreeSeatLinkType = newAllowAnyTier
      ? 'GUEST_ANY_TIER'
      : (newLinkType === 'VVIP_GUEST' ? 'VVIP_GUEST' : 'GUEST_CUSTOM_TIER');

    setIsCreating(true);
    try {
      const res = await freeSeatsApi.createLink({
        name: newName.trim(),
        code: newCode.trim().toLowerCase(),
        programId: newProgramId,
        linkType: effectiveLinkType,
        allowAnyTier: newAllowAnyTier,
        targetZoneId: !newAllowAnyTier ? (newTargetZoneId || undefined) : undefined,
        maxSeats: Number(newMaxSeats) || 0,
        notes: newNotes.trim()
      });

      if (res.success) {
        toast.success(`ફ્રી લિંક "${res.link.code}" સફળતાપૂર્વક બની ગઈ છે!`);
        setIsCreateModalOpen(false);
        setNewName('');
        setNewCode('');
        setNewNotes('');
        setNewMaxSeats(5);
        setNewAllowAnyTier(false);
        fetchLinks(true);
      } else {
        toast.error(res.error || 'Failed to create link');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error creating free seat link');
    } finally {
      setIsCreating(false);
    }
  };

  // Open Edit Modal
  const handleOpenEditModal = (link: FreeSeatLinkItem) => {
    const isAny = Boolean(link.allowAnyTier || link.linkType === 'GUEST_ANY_TIER');
    setEditingLink(link);
    setEditName(link.name || '');
    setEditLinkType(link.linkType || 'GUEST_CUSTOM_TIER');
    setEditAllowAnyTier(isAny);
    setEditTargetZoneId(isAny ? '' : (link.targetZoneId || ''));
    setEditMaxSeats(link.maxSeats ?? 5);
    setEditStatus(link.status || 'ACTIVE');
    setEditNotes(link.notes || '');
    setIsEditModalOpen(true);
  };

  // Save Edit Changes
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) {
      toast.error('Read-only mode: Vidura accounts cannot edit links.');
      return;
    }
    if (!editingLink) return;

    if (!editName.trim()) {
      toast.error('કૃપા કરીને નામ દાખલ કરો (Name is required).');
      return;
    }

    const effectiveLinkType: FreeSeatLinkType = editAllowAnyTier
      ? 'GUEST_ANY_TIER'
      : (editLinkType === 'VVIP_GUEST' ? 'VVIP_GUEST' : 'GUEST_CUSTOM_TIER');

    setIsSavingEdit(true);
    try {
      const res = await freeSeatsApi.updateLink(editingLink._id, {
        name: editName.trim(),
        status: editStatus,
        maxSeats: Math.max(0, Number(editMaxSeats) || 0),
        notes: editNotes.trim(),
        linkType: effectiveLinkType,
        allowAnyTier: editAllowAnyTier,
        targetZoneId: !editAllowAnyTier ? (editTargetZoneId || undefined) : undefined
      });

      if (res.success) {
        toast.success(`ફ્રી લિંક "${editingLink.code}" સફળતાપૂર્વક અપડેટ થઈ ગઈ!`);
        setIsEditModalOpen(false);
        setEditingLink(null);
        fetchLinks(true);
      } else {
        toast.error(res.error || 'Failed to update link');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error updating free seat link');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Toggle Link status (ACTIVE / CLOSED)
  const handleToggleStatus = async (link: FreeSeatLinkItem) => {
    if (isReadOnly) {
      toast.error('Read-only mode: Vidura accounts cannot change link status.');
      return;
    }
    const nextStatus = link.status === 'ACTIVE' ? 'CLOSED' : 'ACTIVE';
    try {
      const res = await freeSeatsApi.updateLink(link._id, { status: nextStatus });
      if (res.success) {
        toast.success(`લિંક સ્ટેટસ ${nextStatus} કરવામાં આવ્યું.`);
        fetchLinks(true);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update link status');
    }
  };

  // Delete Link
  const handleDeleteLink = async (link: FreeSeatLinkItem) => {
    if (isReadOnly) {
      toast.error('Read-only mode: Vidura accounts cannot delete links.');
      return;
    }
    if (!confirm(`Are you sure you want to delete free seat link "${link.code}"?`)) {
      return;
    }
    try {
      const res = await freeSeatsApi.deleteLink(link._id);
      if (res.success) {
        toast.success(res.message || 'Link deleted successfully');
        fetchLinks(true);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete link');
    }
  };

  // View registrations drawer
  const handleOpenRegistrations = async (link: FreeSeatLinkItem) => {
    setSelectedLinkForRegistrations(link);
    setLoadingRegistrations(true);
    try {
      const res = await freeSeatsApi.getLinkRegistrations(link._id);
      if (res.success) {
        setRegistrations(res.registrations || []);
      }
    } catch (err: any) {
      toast.error('Failed to load registered couples');
    } finally {
      setLoadingRegistrations(false);
    }
  };

  // Copy shareable free pass claim link
  const copyLinkUrl = (code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    const url = `${origin}/free-pass?code=${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(url);
    toast.success('૧૦૦% ફ્રી પાસ લિંક કોપી થઈ ગઈ છે! (Free Pass link copied)');
  };

  // Copy public tracking scoreboard link
  const copyTrackUrl = (code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    const url = `${origin}/track/${encodeURIComponent(code.toUpperCase())}`;
    navigator.clipboard.writeText(url);
    toast.success('પબ્લિક ટ્રેકિંગ સ્કોરબોર્ડ લિંક કોપી થઈ ગઈ છે! (Scoreboard URL copied)');
  };

  // Share via WhatsApp using the link's own dynamic event metadata
  const shareOnWhatsApp = (link: FreeSeatLinkItem) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    const url = `${origin}/free-pass?code=${encodeURIComponent(link.code)}`;
    const trackUrl = `${origin}/track/${encodeURIComponent(link.code.toUpperCase())}`;
    const linkEvent = programs.find(
      (p) => p.id === link.programId || p.slug === link.programId || (link.programDate && p.date === link.programDate)
    );
    const eventTitle = linkEvent?.name || link.programName || 'એક દુજે કે લિયે કપલ સેમિનાર';
    const formattedDate = formatToDDMMYYYY(linkEvent?.date || link.programDate);
    const cityLabel = linkEvent?.city || '';
    const scheduleParts = [formattedDate, cityLabel].filter(Boolean).join(', ');
    const eventMeta = scheduleParts ? ` (${scheduleParts})` : '';
    const tierText = link.targetZoneName || 'કોમ્પ્લિમેન્ટરી પાસ';
    const trackText = !isReadOnly ? `\n\n📊 લાઇવ ટ્રેકિંગ સ્કોરબોર્ડ: ${trackUrl}` : '';
    const text = `નમસ્તે! હું ${link.name}.\n\n${eventTitle}${eventMeta} માટે મારી ખાસ *કોમ્પ્લિમેન્ટરી ૧૦૦% ફ્રી પાસ (${tierText})* લિંક દ્વારા આપનું રજીસ્ટ્રેશન તાત્કાલિક કન્ફર્મ કરો:\n\n👉 ફ્રી પાસ મેળવવા માટે લિંક: ${url}${trackText}`;
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
  };

  // Dynamic tier filter tabs derived strictly from active event zones & fetched links
  const activeEvent = useMemo(
    () => programs.find((p) => p.id === selectedProgramId || p.slug === selectedProgramId),
    [programs, selectedProgramId]
  );

  const dynamicFilterTabs = useMemo(() => {
    const tabs: Array<{ key: string; label: string; count: number }> = [
      { key: 'ALL', label: 'બધી લિંક્સ', count: links.length }
    ];

    const anyTierCount = links.filter((l) => Boolean(l.allowAnyTier || l.linkType === 'GUEST_ANY_TIER')).length;
    if (anyTierCount > 0) {
      tabs.push({ key: '__ANY_TIER__', label: 'Any Tier (Dynamic)', count: anyTierCount });
    }

    const vvipCount = links.filter((l) => l.linkType === 'VVIP_GUEST').length;
    if (vvipCount > 0 || activeTab === 'VVIP_GUEST') {
      tabs.push({ key: 'VVIP_GUEST', label: 'Special VVIP', count: vvipCount });
    }

    const seenKeys = new Set<string>();
    getEventZonesList(activeEvent).forEach((z) => {
      const k = z.id;
      seenKeys.add(k.toLowerCase());
      const count = links.filter(
        (l) => !l.allowAnyTier && l.linkType !== 'GUEST_ANY_TIER' && (l.targetZoneId === z.id || l.targetZoneName === z.name)
      ).length;
      tabs.push({
        key: k,
        label: z.price ? `${z.name} (₹${z.price.toLocaleString('en-IN')})` : z.name,
        count
      });
    });

    links.forEach((l) => {
      if (l.allowAnyTier || l.linkType === 'GUEST_ANY_TIER' || l.linkType === 'VVIP_GUEST') return;
      const k = String(l.targetZoneId || l.targetZoneName || '').trim();
      if (!k || seenKeys.has(k.toLowerCase())) return;
      seenKeys.add(k.toLowerCase());
      const count = links.filter(
        (item) => !item.allowAnyTier && item.linkType !== 'GUEST_ANY_TIER' && (item.targetZoneId === k || item.targetZoneName === l.targetZoneName)
      ).length;
      tabs.push({
        key: k,
        label: l.targetPrice ? `${l.targetZoneName || k} (₹${Number(l.targetPrice).toLocaleString('en-IN')})` : (l.targetZoneName || k),
        count
      });
    });

    return tabs;
  }, [activeEvent, links, activeTab]);

  // Filtered links
  const filteredLinks = useMemo(() => {
    return links.filter((l) => {
      const isAny = Boolean(l.allowAnyTier || l.linkType === 'GUEST_ANY_TIER');
      if (activeTab === 'VVIP_GUEST') {
        if (l.linkType !== 'VVIP_GUEST' && l.code !== 'vvip') return false;
      } else if (activeTab === '__ANY_TIER__') {
        if (!isAny) return false;
      } else if (activeTab !== 'ALL') {
        if (isAny || (l.targetZoneId !== activeTab && l.targetZoneName !== activeTab)) return false;
      }

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        l.name.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q) ||
        (l.targetZoneName && l.targetZoneName.toLowerCase().includes(q)) ||
        (l.notes && l.notes.toLowerCase().includes(q))
      );
    });
  }, [links, activeTab, searchQuery]);

  // Selected event object for creating link vs editing link
  const currentEventForModal = useMemo(() => {
    return programs.find(p => p.id === newProgramId || p.slug === newProgramId);
  }, [programs, newProgramId]);

  const editEventForModal = useMemo(() => {
    if (!editingLink) return undefined;
    return programs.find(p => p.id === editingLink.programId || p.slug === editingLink.programId);
  }, [programs, editingLink]);

  return (
    <div className="space-y-6">
      {loadError && (
        <LoadErrorBanner
          title="Could not load free seat links"
          gujaratiTitle="ફ્રી સીટ લિંક્સ લોડ થઈ નથી"
          message={loadError}
          hasStaleData={links.length > 0}
          onRetry={() => fetchLinks()}
          retrying={loading}
        />
      )}
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-amber-600 via-rose-600 to-purple-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-bold uppercase tracking-wider text-amber-100">
              <SparklesIcon className="w-4 h-4 text-amber-300" />
              <span>Complimentary Pass System (ફ્રી સીટ્સ)</span>
              {isReadOnly && (
                <span className="ml-2 px-2.5 py-0.5 rounded-full bg-black/40 border border-white/25 text-amber-200 text-[10px] font-extrabold normal-case flex items-center gap-1 shadow-xs">
                  <EyeIcon className="w-3.5 h-3.5" />
                  <span>Read-Only Mode (વાંચન-માત્ર મોડ)</span>
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Free Seats & Guest Links Manager
            </h1>
            <p className="text-xs sm:text-sm text-rose-100 max-w-2xl font-medium leading-relaxed">
              પસંદ કરેલ ઇવેન્ટની દરેક કેટેગરી (Dynamic Tiers) અથવા Any-Tier ગ્લોબલ પસંદગી સાથે કોમ્પ્લિમેન્ટરી ફ્રી પાસ લિંક્સ બનાવો.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => fetchLinks(true)}
              disabled={refreshing}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 active:bg-white/30 text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer backdrop-blur-sm"
            >
              <RefreshCwIcon className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>રીફ્રેશ</span>
            </button>

            {!isReadOnly && (
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-white hover:bg-amber-50 active:scale-98 text-rose-700 text-xs font-black flex items-center gap-2 shadow-lg transition-all cursor-pointer"
              >
                <PlusIcon className="w-4 h-4" />
                <span>નવી ફ્રી લિંક બનાવો</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Program Selector & Stats Overview Ribbon */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
            ઇવેન્ટ સ્લોટ:
          </span>
          <select
            value={selectedProgramId}
            onChange={(e) => handleProgramChange(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-rose-500/20"
          >
            <option value="all">બધી ચાલુ ઇવેન્ટ્સ (Active Events)</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatToDDMMYYYY(p.date)})
              </option>
            ))}
          </select>

          {selectedProgramId === 'all' && (
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeClosedEvents}
                onChange={(e) => setIncludeClosedEvents(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              <span>જૂની / બંધ ઇવેન્ટ્સ બતાવો (Closed Events)</span>
            </label>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs font-bold text-slate-600">
          <div>
            કુલ લિંક્સ: <strong className="text-slate-900 font-extrabold">{stats.totalLinks}</strong>
          </div>
          <div className="w-px h-4 bg-slate-200" />
          <div>
            કુલ ફાળવેલ બેઠકો: <strong className="text-rose-600 font-extrabold">{stats.totalClaimedSeats}</strong>
          </div>
        </div>
      </div>

      <FreeSeatsCategoryCards
        stats={stats}
        activeEvent={activeEvent}
      />

      {/* Dynamic Filter Tabs & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl overflow-x-auto">
          {dynamicFilterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === tab.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span className="px-1.5 py-0.2 rounded-md bg-slate-200/70 text-[10px]">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative min-w-[260px]">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, code or tier..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 font-medium outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 shadow-xs"
          />
        </div>
      </div>

      <FreeSeatsLinksTable
        loading={loading}
        filteredLinks={filteredLinks}
        isReadOnly={isReadOnly}
        handleToggleStatus={handleToggleStatus}
        copyLinkUrl={copyLinkUrl}
        shareOnWhatsApp={shareOnWhatsApp}
        handleOpenEditModal={handleOpenEditModal}
        handleOpenRegistrations={handleOpenRegistrations}
        handleDeleteLink={handleDeleteLink}
      />

      <FreeSeatsCreateLinkModal
        isCreateModalOpen={isCreateModalOpen}
        setIsCreateModalOpen={setIsCreateModalOpen}
        handleCreateLink={handleCreateLink}
        newProgramId={newProgramId}
        setNewProgramId={setNewProgramId}
        setNewTargetZoneId={setNewTargetZoneId}
        programs={programs}
        setNewAllowAnyTier={setNewAllowAnyTier}
        setNewLinkType={setNewLinkType}
        newAllowAnyTier={newAllowAnyTier}
        currentEventForModal={currentEventForModal}
        newTargetZoneId={newTargetZoneId}
        newName={newName}
        setNewName={setNewName}
        newCode={newCode}
        setNewCode={setNewCode}
        newMaxSeats={newMaxSeats}
        setNewMaxSeats={setNewMaxSeats}
        newNotes={newNotes}
        setNewNotes={setNewNotes}
        isCreating={isCreating}
      />

      <FreeSeatsEditLinkModal
        isEditModalOpen={isEditModalOpen}
        editingLink={editingLink}
        setIsEditModalOpen={setIsEditModalOpen}
        setEditingLink={setEditingLink}
        handleSaveEdit={handleSaveEdit}
        copyLinkUrl={copyLinkUrl}
        editName={editName}
        setEditName={setEditName}
        setEditAllowAnyTier={setEditAllowAnyTier}
        setEditLinkType={setEditLinkType}
        editLinkType={editLinkType}
        editAllowAnyTier={editAllowAnyTier}
        editEventForModal={editEventForModal}
        currentEventForModal={currentEventForModal}
        editTargetZoneId={editTargetZoneId}
        setEditTargetZoneId={setEditTargetZoneId}
        editMaxSeats={editMaxSeats}
        setEditMaxSeats={setEditMaxSeats}
        editStatus={editStatus}
        setEditStatus={setEditStatus}
        editNotes={editNotes}
        setEditNotes={setEditNotes}
        isSavingEdit={isSavingEdit}
      />

      <FreeSeatsRegistrationsDrawer
        selectedLinkForRegistrations={selectedLinkForRegistrations}
        setSelectedLinkForRegistrations={setSelectedLinkForRegistrations}
        registrations={registrations}
        loadingRegistrations={loadingRegistrations}
        setReviewPhoto={setReviewPhoto}
      />

      <FreeSeatsPhotoReviewModal
        reviewPhoto={reviewPhoto}
        setReviewPhoto={setReviewPhoto}
      />
    </div>
  );
};
