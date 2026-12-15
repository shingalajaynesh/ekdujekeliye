'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '../../admin/context/AdminContext';
import {
  LinkIcon,
  PlusIcon,
  RefreshCwIcon,
  Share2Icon,
  CopyIcon,
  ExternalLinkIcon,
  UsersIcon,
  SparklesIcon,
  Trash2Icon,
  CheckCircle2Icon,
  XCircleIcon,
  SearchIcon,
  XIcon,
  EyeIcon,
  PhoneIcon,
  TicketIcon,
  EditIcon,
  CrownIcon,
  LockIcon,
  BanIcon
} from '../../../components/Icons';
import { freeSeatsApi } from '../../../services/admin/freeSeatsApi';
import { getOptimizedPhotoUrl } from '@/utils/mediaPresets';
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

      {/* Dynamic Category Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-slate-500/10 via-slate-50 to-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
              Active Links
            </span>
            <LinkIcon className="w-4 h-4 text-slate-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
            {stats.totalLinks}
          </div>
          <p className="text-[11px] text-slate-600 font-medium">
            {activeEvent ? activeEvent.name : 'પસંદ કરેલ ઇવેન્ટની લિંક્સ'}
          </p>
        </div>

        {(stats.zoneBreakdown || []).map((zStat) => (
          <div
            key={zStat.key}
            className="bg-gradient-to-br from-blue-500/10 via-blue-50/40 to-white p-4 sm:p-5 rounded-2xl border border-blue-200 shadow-xs space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-800 bg-blue-100 px-2 py-0.5 rounded-full truncate">
                {zStat.label}
              </span>
              {zStat.price !== null && zStat.price > 0 && (
                <span className="text-xs font-bold text-blue-950 shrink-0">
                  ₹{Number(zStat.price).toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <div className="text-2xl sm:text-3xl font-black text-blue-950 font-mono">
              {zStat.linkCount}
            </div>
            <p className="text-[11px] text-blue-700 font-medium">
              Claimed: <strong>{zStat.claimedSeats}</strong> couple passes
            </p>
          </div>
        ))}

        <div className="bg-gradient-to-br from-rose-500/10 via-rose-50 to-white p-4 sm:p-5 rounded-2xl border border-rose-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-800 bg-rose-100 px-2 py-0.5 rounded-full">
              Total Claimed
            </span>
            <UsersIcon className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-950 font-mono">
            {stats.totalClaimedSeats}
          </div>
          <p className="text-[11px] text-rose-700 font-medium">
            કુલ રજીસ્ટર્ડ ફ્રી કપલ પાસ
          </p>
        </div>
      </div>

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

      {/* Links Table View */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-500">ફ્રી સીટ્સ લિંક્સ લોડ થઈ રહી છે...</p>
          </div>
        ) : filteredLinks.length === 0 ? (
          <div className="py-16 text-center space-y-3 max-w-sm mx-auto px-4">
            <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
              <LinkIcon className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-extrabold text-slate-900">કોઈ લિંક મળી નથી</h3>
            <p className="text-xs text-slate-500">
              નવી ફ્રી લિંક બનાવવા માટે ઉપર આપેલ &quot;નવી ફ્રી લિંક બનાવો&quot; બટનનો ઉપયોગ કરો.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">લિંક વિગત / નામ</th>
                  <th className="py-3.5 px-4">શ્રેણી / Type</th>
                  <th className="py-3.5 px-4">બેઠક શ્રેણી (Tier)</th>
                  <th className="py-3.5 px-4">ક્વોટા / વપરાશ</th>
                  <th className="py-3.5 px-4">સ્ટેટસ</th>
                  <th className="py-3.5 px-4 text-right">એક્શન્સ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLinks.map((link) => {
                  const used = link.usedSeats || 0;
                  const max = link.maxSeats || 0;
                  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
                  const isFull = max > 0 && used >= max;

                  return (
                    <tr key={link._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="font-extrabold text-slate-900 text-sm">
                            {link.name}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100">
                              /{link.code}
                            </span>
                            {link.notes && (
                              <span className="text-[10px] text-slate-400 truncate max-w-[180px]">
                                {link.notes}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {(link.linkType === 'VVIP_GUEST' || link.code === 'vvip') ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-950 border border-amber-300">
                            <CrownIcon className="w-3 h-3 shrink-0" />
                            <span>Special VVIP</span>
                          </span>
                        ) : (link.allowAnyTier || link.linkType === 'GUEST_ANY_TIER') ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-900 border border-indigo-200">
                            Any Tier (Dynamic)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-100 text-blue-900 border border-blue-200">
                            {link.targetZoneName || 'Complimentary'}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900">
                            {link.allowAnyTier || link.linkType === 'GUEST_ANY_TIER' ? 'Any Tier Pass (પસંદગીનું ટાયર)' : link.targetZoneName}
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-1.5 font-medium">
                            <span>{link.allowAnyTier || link.linkType === 'GUEST_ANY_TIER' ? '₹0 (Any Tier Free)' : `₹${link.targetPrice}`}</span>
                            <span>•</span>
                            <span>ગેટ: {link.gate || 'Main'}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 min-w-[160px]">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className="text-slate-700">
                              <strong>{used}</strong> {max > 0 ? `/ ${max} Seats` : 'Claimed'}
                            </span>
                            {max > 0 && (
                              <span className={`text-[10px] font-black ${isFull ? 'text-rose-600' : 'text-slate-500'}`}>
                                {isFull ? 'Housefull' : `${pct}%`}
                              </span>
                            )}
                          </div>
                          {max > 0 && (
                            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isFull ? 'bg-rose-500' : 'bg-emerald-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {isReadOnly ? (
                          <div
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold select-none ${
                              link.status === 'ACTIVE' && !isFull
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${link.status === 'ACTIVE' && !isFull ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                            <span>{link.status === 'ACTIVE' && !isFull ? 'ACTIVE' : link.status === 'HOUSEFULL' || isFull ? 'HOUSEFULL' : 'CLOSED'}</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(link)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold cursor-pointer transition-all ${
                              link.status === 'ACTIVE' && !isFull
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${link.status === 'ACTIVE' && !isFull ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                            <span>{link.status === 'ACTIVE' && !isFull ? 'ACTIVE' : link.status === 'HOUSEFULL' || isFull ? 'HOUSEFULL' : 'CLOSED'}</span>
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {/* Copy Free Pass Link */}
                          <button
                            type="button"
                            onClick={() => copyLinkUrl(link.code)}
                            title="Copy 100% Free Pass Link (/free-pass?code=...)"
                            className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <CopyIcon className="w-4 h-4" />
                          </button>

                          {/* Copy / Open Public Scoreboard - Super Admin only */}
                          {!isReadOnly && (
                            <a
                              href={`/track/${encodeURIComponent(link.code.toUpperCase())}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open Public Tracking Scoreboard (/track/...)"
                              className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            >
                              <ExternalLinkIcon className="w-4 h-4" />
                            </a>
                          )}

                          {/* Share on WhatsApp */}
                          <button
                            type="button"
                            onClick={() => shareOnWhatsApp(link)}
                            title="Share on WhatsApp"
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Share2Icon className="w-4 h-4" />
                          </button>

                          {/* Edit Link - Super Admin only */}
                          {!isReadOnly && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(link)}
                              title="Edit Link (નામ, સીટ્સ, સ્ટેટસ, ટિયર)"
                              className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <EditIcon className="w-4 h-4" />
                            </button>
                          )}

                          {/* View Registrations */}
                          <button
                            type="button"
                            onClick={() => handleOpenRegistrations(link)}
                            title="View Registered Couples"
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-[11px] rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <EyeIcon className="w-3.5 h-3.5" />
                            <span>કપલ્સ ({used})</span>
                          </button>

                          {/* Delete Link - Super Admin only */}
                          {!isReadOnly && (
                            <button
                              type="button"
                              onClick={() => handleDeleteLink(link)}
                              title="Delete Link"
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2Icon className="w-4 h-4" />
                            </button>
                          )}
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

      {/* CREATE MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-7 shadow-2xl space-y-5 border border-slate-200 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <SparklesIcon className="w-5 h-5 text-rose-600" />
                <h3 className="text-base font-black text-slate-900">
                  નવી ફ્રી સીટ લિંક બનાવો (Create Free Link)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLink} className="space-y-4">
              {/* Event Slot */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                  ઇવેન્ટ સ્લોટ (Target Event) *
                </label>
                <select
                  required
                  value={newProgramId}
                  onChange={(e) => {
                    setNewProgramId(e.target.value);
                    setNewTargetZoneId('');
                  }}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatToDDMMYYYY(p.date)})
                    </option>
                  ))}
                </select>
              </div>

              {/* Dynamic Tier Mode Selector */}
              <div className="space-y-2">
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider">
                  ટિકિટ શ્રેણી / ગ્લોબલ પસંદગી (Tier Selection Mode) *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNewAllowAnyTier(false);
                      setNewLinkType('GUEST_CUSTOM_TIER');
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      !newAllowAnyTier
                        ? 'bg-blue-600 text-white border-blue-700 shadow-md ring-2 ring-blue-600/20'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span className="text-xs font-black block">1. Specific Event Tier</span>
                    <span className={`text-[10px] ${!newAllowAnyTier ? 'text-blue-100' : 'text-slate-500'}`}>
                      ઇવેન્ટની એક ચોક્કસ શ્રેણી ફિક્સ કરો
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNewAllowAnyTier(true);
                      setNewLinkType('GUEST_ANY_TIER');
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      newAllowAnyTier
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-md ring-2 ring-indigo-600/20'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span className="text-xs font-black block">2. Any Tier (Global Dynamic)</span>
                    <span className={`text-[10px] ${newAllowAnyTier ? 'text-indigo-100' : 'text-slate-500'}`}>
                      ગેસ્ટ ફોર્મ પર લાઈવ શ્રેણી જાતે પસંદ કરશે
                    </span>
                  </button>
                </div>
              </div>

              {/* Dynamic Tier Picker from selected Event */}
              {!newAllowAnyTier ? (
                <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-2xl space-y-2">
                  <label className="block text-[11px] font-black text-blue-950 uppercase tracking-wider">
                    બેઠક શ્રેણી પસંદ કરો (Dynamic Event Tiers) *
                  </label>
                  {(() => {
                    const zoneOptions = getEventZonesList(currentEventForModal);
                    if (zoneOptions.length === 0) {
                      return (
                        <p className="text-xs font-bold text-slate-600">
                          આ ઇવેન્ટ માટે જનરલ કોમ્પ્લિમેન્ટરી પાસ (₹{Number(currentEventForModal?.price || 0).toLocaleString('en-IN')}) લાગુ પડશે.
                        </p>
                      );
                    }
                    return (
                      <select
                        value={newTargetZoneId}
                        onChange={(e) => setNewTargetZoneId(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-blue-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      >
                        {zoneOptions.map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.name} — ₹{Number(z.price || 0).toLocaleString('en-IN')}{z.gate ? ` (ગેટ: ${z.gate})` : ''}
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                </div>
              ) : (
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-2xl text-[11px] font-bold text-indigo-900">
                  આ લિંક પર કપલ રજીસ્ટ્રેશન વખતે ઇવેન્ટની તમામ ઉપલબ્ધ કેટેગરીઝમાંથી કોઈપણ એક જાતે પસંદ કરી શકશે.
                </div>
              )}

              {/* Link Name / Person */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                  નામ / Title (e.g. Kinjal Patel / VIP Guest Sharma) *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Kinjal Dave (Influencer) or Mukeshbhai Guest"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                />
              </div>

              {/* Slug Code & Max Seats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    કસ્ટમ સ્લગ કોડ (Slug Code)
                  </label>
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                    placeholder="e.g. kinjal-inf, guest-sharma"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                  />
                  <span className="text-[9px] text-slate-400 block mt-0.5">
                    ખાલી રાખશો તો આપમેળે જનરેટ થશે
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    મહત્તમ બેઠકો ક્વોટા (Max Seats)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newMaxSeats}
                    onChange={(e) => setNewMaxSeats(parseInt(e.target.value, 10) || 0)}
                    placeholder="0 = Unlimited"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                  />
                  <span className="text-[9px] text-slate-400 block mt-0.5">
                    0 = અનલિમિટેડ બેઠકો
                  </span>
                </div>
              </div>

              {/* Admin Notes */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                  નોંધ / રિમાર્કસ (Optional Remarks)
                </label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="e.g. Approved by Super Admin for marketing campaign"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                />
              </div>

              <div className="pt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  રદ કરો (Cancel)
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 hover:from-rose-700 hover:to-purple-700 text-white text-xs font-black shadow-md transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isCreating ? 'લિંક બની રહી છે...' : 'લિંક જનરેટ કરો'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {isEditModalOpen && editingLink && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-7 shadow-2xl space-y-5 border border-slate-200 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
                  <EditIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    ફ્રી સીટ લિંક એડિટ કરો (Edit Free Link)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    નામ, સીટ ક્ષમતા, સ્ટેટસ અને કેટેગરી અપડેટ કરો
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingLink(null);
                }}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              {/* Protected Slug Banner (Immutable) */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                    લિંક સ્લગ (Protected URL Slug)
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs sm:text-sm font-extrabold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-md border border-rose-200">
                      /{editingLink.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyLinkUrl(editingLink.code)}
                      title="Copy Free Link URL"
                      className="p-1 text-slate-400 hover:text-slate-700 rounded transition cursor-pointer"
                    >
                      <CopyIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-slate-200/70 px-2.5 py-1 rounded-full border border-slate-300">
                    <LockIcon className="w-3 h-3 shrink-0" />
                    <span>Immutable</span>
                  </span>
                  <span className="block text-[9px] text-slate-400 mt-0.5">URL બદલી શકાશે નહીં</span>
                </div>
              </div>

              {/* Link Name / Person */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                  નામ / Title (e.g. Jasubhai Bombay / Kishan) *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Link Title or Guest Name"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {/* Edit Mode: Specific vs Any-Tier + Dynamic Zone Picker */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  ટિકિટ શ્રેણી / ગ્લોબલ પસંદગી (Tier Mode)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditAllowAnyTier(false);
                      setEditLinkType(editLinkType === 'VVIP_GUEST' ? 'VVIP_GUEST' : 'GUEST_CUSTOM_TIER');
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      !editAllowAnyTier
                        ? 'bg-blue-600 text-white border-blue-700 shadow-sm ring-2 ring-blue-600/20'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span className="text-xs font-black block">Specific Event Tier</span>
                    <span className={`text-[10px] ${!editAllowAnyTier ? 'text-blue-100' : 'text-slate-500'}`}>
                      ચોક્કસ શ્રેણી ફિક્સ કરો
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditAllowAnyTier(true);
                      setEditLinkType('GUEST_ANY_TIER');
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      editAllowAnyTier
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm ring-2 ring-indigo-600/20'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span className="text-xs font-black block">Any Tier (Dynamic)</span>
                    <span className={`text-[10px] ${editAllowAnyTier ? 'text-indigo-100' : 'text-slate-500'}`}>
                      ગેસ્ટ લાઈવ શ્રેણી પસંદ કરશે
                    </span>
                  </button>
                </div>
              </div>

              {/* Seating Tier Selection (bound to editingLink's own event) */}
              {!editAllowAnyTier ? (
                <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-2xl space-y-1.5">
                  <label className="block text-[11px] font-black text-blue-950 uppercase tracking-wider">
                    પસંદ કરો બેઠક શ્રેણી (Ticket Tier) *
                  </label>
                  {(() => {
                    const editEvt = editEventForModal || currentEventForModal;
                    const zoneOptions = getEventZonesList(editEvt);
                    if (zoneOptions.length === 0) {
                      return (
                        <p className="text-xs font-bold text-slate-600">
                          જનરલ કોમ્પ્લિમેન્ટરી પાસ (₹{Number(editEvt?.price || 0).toLocaleString('en-IN')})
                        </p>
                      );
                    }
                    return (
                      <select
                        value={editTargetZoneId}
                        onChange={(e) => setEditTargetZoneId(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-blue-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      >
                        <option value="">-- બેઠક શ્રેણી પસંદ કરો --</option>
                        {zoneOptions.map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.name} — ₹{Number(z.price || 0).toLocaleString('en-IN')}{z.gate ? ` (ગેટ: ${z.gate})` : ''}
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                </div>
              ) : (
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-2xl text-[11px] font-bold text-indigo-900">
                  આ લિંક પર કપલ રજીસ્ટ્રેશન વખતે ઇવેન્ટની તમામ ઉપલબ્ધ કેટેગરીઝમાંથી કોઈપણ એક જાતે પસંદ કરી શકશે.
                </div>
              )}

              {/* Max Seats & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    બેઠક ક્ષમતા / Max Seats (Couples) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="500"
                    required
                    value={editMaxSeats}
                    onChange={(e) => setEditMaxSeats(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 mt-1">
                    <span>વપરાયેલ: <strong className="text-rose-600">{editingLink.usedSeats || 0}</strong> કપલ્સ</span>
                    <span>બાકી: <strong className="text-emerald-600">{Math.max(0, editMaxSeats - (editingLink.usedSeats || 0))}</strong></span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    સ્ટેટસ (Status) *
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as FreeSeatStatus)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="ACTIVE">ACTIVE (સક્રિય)</option>
                    <option value="HOUSEFULL">HOUSEFULL (હાઉસફુલ)</option>
                    <option value="CLOSED">CLOSED (બંધ)</option>
                  </select>
                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 mt-1">
                    {editStatus === 'ACTIVE' ? (
                      <>
                        <CheckCircle2Icon className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span>કપલ્સ રજીસ્ટર કરી શકશે</span>
                      </>
                    ) : (
                      <>
                        <BanIcon className="w-3 h-3 text-rose-600 shrink-0" />
                        <span>નવી એન્ટ્રી બ્લોક રહેશે</span>
                      </>
                    )}
                  </span>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                  નોંધ / Reference (Optional)
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="e.g. VIP Guest / Phone / Reference"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {/* Actions Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingLink(null);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-98 text-white text-xs font-black transition-all shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isSavingEdit ? (
                    <>
                      <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                      <span>સેવ થઈ રહ્યું છે...</span>
                    </>
                  ) : (
                    <span>ફેરફારો સેવ કરો (Save Changes)</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW REGISTERED COUPLES DRAWER */}
      {selectedLinkForRegistrations && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex justify-end animate-in fade-in-50">
          <div className="bg-white w-full max-w-xl h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                    {selectedLinkForRegistrations.linkType}
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-600">
                    /{selectedLinkForRegistrations.code}
                  </span>
                </div>
                <h3 className="text-base font-black text-slate-900">
                  {selectedLinkForRegistrations.name}
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  {selectedLinkForRegistrations.targetZoneName} (ગેટ: {selectedLinkForRegistrations.gate || 'Main'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLinkForRegistrations(null)}
                className="p-2 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Registrations List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                  રજીસ્ટર્ડ કપલ્સ ({registrations.length})
                </h4>
                {selectedLinkForRegistrations.maxSeats > 0 && (
                  <span className="text-xs font-bold text-slate-500">
                    ક્વોટા: {registrations.length} / {selectedLinkForRegistrations.maxSeats} Seats
                  </span>
                )}
              </div>

              {loadingRegistrations ? (
                <div className="py-20 text-center space-y-3">
                  <div className="w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-bold text-slate-400">કપલ્સ ડેટા લોડ થઈ રહ્યો છે...</p>
                </div>
              ) : registrations.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <UsersIcon className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-bold text-slate-500">
                    આ લિંક દ્વારા હજી સુધી કોઈ કપલે રજીસ્ટ્રેશન કર્યું નથી.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {registrations.map((reg) => (
                    <div
                      key={reg.inquiryId}
                      className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-3 hover:bg-slate-100/70 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {reg.couplePhoto && reg.couplePhoto !== '/sample_couple.png' ? (
                          <button
                            type="button"
                            onClick={() => setReviewPhoto({ url: reg.couplePhoto!, coupleName: reg.coupleName, inquiryId: reg.inquiryId })}
                            className="w-12 h-12 rounded-xl overflow-hidden border border-slate-300 shrink-0 hover:ring-2 hover:ring-rose-500 cursor-pointer relative group bg-stone-100"
                            title="કપલ ફોટો રીવ્યુ કરો (Click to Review Photo)"
                          >
                            <img
                              src={getOptimizedPhotoUrl(reg.couplePhoto, 'thumbnail')}
                              alt={reg.coupleName}
                              className="w-full h-full object-cover"
                              loading="lazy"
                              onError={(e) => {
                                const target = e.currentTarget;
                                if (reg.couplePhoto && !target.src.includes('preset=normal')) {
                                  target.src = getOptimizedPhotoUrl(reg.couplePhoto, 'normal');
                                }
                              }}
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition-opacity">
                              <SearchIcon className="w-4 h-4" />
                            </div>
                          </button>
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-slate-200 flex items-center justify-center text-slate-400 text-[10px] font-bold shrink-0 text-center leading-tight">
                            No Photo
                          </div>
                        )}

                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-md">
                              {reg.inquiryId}
                            </span>
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-md">
                              પાસ કન્ફર્મ
                            </span>
                          </div>
                          <div className="font-extrabold text-slate-900 text-sm">
                            {reg.coupleName}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 font-medium">
                            <span className="inline-flex items-center gap-1">
                              <PhoneIcon className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{reg.phone}</span>
                            </span>
                            <span>•</span>
                            <span>ગેટ: {reg.gate}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right space-y-1">
                        <span className="text-[10px] text-slate-400 block">
                          {formatToDDMMYYYY(reg.registeredAt)}
                        </span>
                        <a
                          href={`/pass/${encodeURIComponent(reg.inquiryId)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold text-rose-600 hover:text-rose-700 hover:underline"
                        >
                          <span>પાસ જુઓ</span>
                          <ExternalLinkIcon className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Couple Photo Review Modal */}
      {reviewPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
          <div className="relative max-w-lg w-full bg-stone-900 border border-stone-700 rounded-3xl overflow-hidden shadow-2xl p-5 text-white space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black tracking-tight">{reviewPhoto.coupleName}</h3>
                <span className="text-xs font-mono text-amber-400 font-extrabold">{reviewPhoto.inquiryId}</span>
              </div>
              <button
                type="button"
                onClick={() => setReviewPhoto(null)}
                className="w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 flex items-center justify-center text-stone-300 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="relative aspect-4/3 w-full rounded-2xl overflow-hidden bg-stone-950 border border-stone-800 flex items-center justify-center">
              <img
                src={getOptimizedPhotoUrl(reviewPhoto.url, 'large')}
                alt={reviewPhoto.coupleName}
                className="w-full h-full object-contain"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (reviewPhoto.url && !target.src.includes('preset=normal')) {
                    target.src = getOptimizedPhotoUrl(reviewPhoto.url, 'normal');
                  }
                }}
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <a
                href={`/pass/${encodeURIComponent(reviewPhoto.inquiryId)}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-xs font-black flex items-center gap-2 shadow-md cursor-pointer"
              >
                <span>ડિજિટલ પાસ જુઓ (View Pass)</span>
                <ExternalLinkIcon className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setReviewPhoto(null)}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold cursor-pointer"
              >
                બંધ કરો (Close)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
