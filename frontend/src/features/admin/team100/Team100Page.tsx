'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAdmin } from '../context/AdminContext';
import { team100Api } from '../../../services/admin/team100Api';
import { Team100Member, Team100Stats, Team100PromoCode } from '../../../types/team100';
import {
  UsersIcon,
  AwardIcon,
  CheckCircleIcon,
  SearchIcon,
  RefreshCwIcon,
  PlusIcon,
  CopyIcon,
  Trash2Icon,
  Edit3Icon,
  PhoneIcon,
  WhatsappIcon,
  ExternalLinkIcon,
  TagIcon,
  TrendingUpIcon
} from '../../../components/Icons';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';
import toast from 'react-hot-toast';

export const CANONICAL_5_TIERS = [
  { tierId: 'zone-heartbeat', tierName: 'Heartbeat', tierPrice: 999, prefix: '9', defaultActive: true, gate: 'Gate C / D' },
  { tierId: 'zone-warm-hug', tierName: 'Warm Hug', tierPrice: 1499, prefix: '14', defaultActive: false, gate: 'Gate C1 - C2' },
  { tierId: 'zone-pure-love', tierName: 'Pure Love', tierPrice: 2999, prefix: '29', defaultActive: false, gate: 'Gate B1' },
  { tierId: 'zone-beloved', tierName: 'Beloved', tierPrice: 3499, prefix: '34', defaultActive: false, gate: 'Gate B1' },
  { tierId: 'zone-forever-love', tierName: 'Forever Love', tierPrice: 4999, prefix: '49', defaultActive: false, gate: 'Gate A VIP' }
];

export const Team100Page: React.FC = () => {
  const { programs, selectedProgramId: globalProgramId } = useAdmin();

  const [members, setMembers] = useState<Team100Member[]>([]);
  const [stats, setStats] = useState<Team100Stats>({
    totalMembers: 0,
    activeMembers: 0,
    totalCouples: 0,
    topPerformer: null
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [selectedProgramId, setSelectedProgramId] = useState<string>(globalProgramId || 'all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Team100Member | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Drawer / Modal for Tier Links Sharing
  const [selectedMemberForLinks, setSelectedMemberForLinks] = useState<Team100Member | null>(null);
  const [togglingTierId, setTogglingTierId] = useState<string | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formProgramId, setFormProgramId] = useState('');
  const [formTargetCount, setFormTargetCount] = useState<number>(50);
  const [formAllocatedSeats, setFormAllocatedSeats] = useState<number>(50);
  const [formNotes, setFormNotes] = useState('');
  const [formStatus, setFormStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [formPromoCodes, setFormPromoCodes] = useState<Team100PromoCode[]>([]);

  // Fetch Team 100 members
  const fetchMembers = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await team100Api.getMembers(selectedProgramId);
      if (res.success) {
        setMembers(res.members || []);
        setStats(res.stats || {
          totalMembers: 0,
          activeMembers: 0,
          totalCouples: 0,
          topPerformer: null
        });
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load Team 100 members.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedProgramId]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  // Copy code or link
  const handleCopy = (text: string, label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedCode(text);
      toast.success(`${label} copied!`, { id: `copy-${text}` });
      setTimeout(() => setCopiedCode(null), 2000);
    }
  };

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingMember(null);
    setFormName('');
    setFormPhone('');
    setFormProgramId(
      selectedProgramId && selectedProgramId !== 'all'
        ? selectedProgramId
        : programs[0]?.id || 'prog-25oct-mega-seminar-2026'
    );
    setFormTargetCount(50);
    setFormAllocatedSeats(50);
    setFormNotes('');
    setFormPromoCodes([]);
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (member: Team100Member) => {
    setEditingMember(member);
    setFormName(member.name);
    setFormPhone(member.phone);
    setFormProgramId(member.programId);
    setFormTargetCount(member.targetCount || 50);
    setFormAllocatedSeats(member.allocatedSeats || member.targetCount || 50);
    setFormStatus(member.status || 'ACTIVE');
    setFormNotes(member.notes || '');

    const currentCodes = Array.isArray(member.promoCodes) ? member.promoCodes : [];
    const cleanFirst = (member.name || '').trim().split(/\s+/)[0].toUpperCase().replace(/[^A-Z0-9]/g, '') || 'EDKL';
    const completeCodes = CANONICAL_5_TIERS.map(canonical => {
      const existing = currentCodes.find(p => p.tierId === canonical.tierId || p.tierPrice === canonical.tierPrice);
      const isHeartbeat = canonical.tierPrice === 999;
      return {
        tierId: canonical.tierId,
        tierName: canonical.tierName,
        tierPrice: canonical.tierPrice,
        code: existing?.code || `${cleanFirst}${canonical.prefix}`,
        isActive: isHeartbeat
          ? (existing ? (existing.isActive !== undefined ? existing.isActive : true) : true)
          : Boolean(existing?.isActive)
      };
    });
    setFormPromoCodes(completeCodes);
    setIsModalOpen(true);
  };

  // 1-Click Interactive Tier Toggle in Links Modal
  const handleToggleTierInModal = async (tierId: string) => {
    if (!selectedMemberForLinks) return;
    setTogglingTierId(tierId);

    const cleanFirst = (selectedMemberForLinks.name || '').trim().split(/\s+/)[0].toUpperCase().replace(/[^A-Z0-9]/g, '') || 'EDKL';
    const currentCodes = Array.isArray(selectedMemberForLinks.promoCodes) ? [...selectedMemberForLinks.promoCodes] : [];

    const updatedCodes = CANONICAL_5_TIERS.map(canonical => {
      const existing = currentCodes.find(p => p.tierId === canonical.tierId || p.tierPrice === canonical.tierPrice);
      const isTarget = canonical.tierId === tierId;
      const currentActive = existing
        ? (canonical.tierPrice === 999 ? (existing.isActive !== undefined ? existing.isActive : true) : Boolean(existing.isActive))
        : canonical.defaultActive;
      const nextActive = isTarget ? !currentActive : currentActive;
      return {
        tierId: canonical.tierId,
        tierName: canonical.tierName,
        tierPrice: canonical.tierPrice,
        code: existing?.code || `${cleanFirst}${canonical.prefix}`,
        isActive: nextActive
      };
    });

    try {
      const res = await team100Api.updateMember(selectedMemberForLinks._id, {
        promoCodes: updatedCodes
      });
      if (res.success) {
        setSelectedMemberForLinks(prev => prev ? { ...prev, promoCodes: updatedCodes } : null);
        setMembers(prev => prev.map(m => m._id === selectedMemberForLinks._id ? { ...m, promoCodes: updatedCodes } : m));
        const toggledItem = updatedCodes.find(p => p.tierId === tierId);
        toast.success(`"${toggledItem?.tierName}" pass is now ${toggledItem?.isActive ? 'ACTIVE (Live)' : 'DISABLED'}!`);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update tier status');
    } finally {
      setTogglingTierId(null);
    }
  };

  // Toggle Member Status
  const handleToggleStatus = async (member: Team100Member) => {
    const nextStatus = member.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setTogglingId(member._id);
    try {
      await team100Api.updateMember(member._id, { status: nextStatus });
      setMembers(prev =>
        prev.map(m => (m._id === member._id ? { ...m, status: nextStatus } : m))
      );
      toast.success(`Ambassador "${member.name}" is now ${nextStatus}!`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update member status.');
    } finally {
      setTogglingId(null);
    }
  };

  // Delete Member
  const handleDeleteMember = async (member: Team100Member) => {
    if (!window.confirm(`Are you sure you want to remove "${member.name}" from Team 100?`)) return;
    setDeletingId(member._id);
    try {
      await team100Api.deleteMember(member._id);
      setMembers(prev => prev.filter(m => m._id !== member._id));
      toast.success(`"${member.name}" removed from Team 100.`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete member.');
    } finally {
      setDeletingId(null);
    }
  };

  // Submit Create / Edit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast.error('Ambassador name is required.');
      return;
    }
    const cleanDigits = formPhone.replace(/\D/g, '').slice(-10);
    if (!cleanDigits || cleanDigits.length !== 10) {
      toast.error('Valid 10-digit mobile number is required.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingMember) {
        await team100Api.updateMember(editingMember._id, {
          name: formName.trim(),
          phone: cleanDigits,
          targetCount: Number(formTargetCount) || 50,
          allocatedSeats: Number(formAllocatedSeats) || 50,
          status: formStatus,
          notes: formNotes.trim(),
          promoCodes: formPromoCodes
        });
        toast.success(`Member "${formName}" updated successfully!`);
      } else {
        const res = await team100Api.createMember({
          name: formName.trim(),
          phone: cleanDigits,
          programId: formProgramId || 'prog-25oct-mega-seminar-2026',
          targetCount: Number(formTargetCount) || 50,
          allocatedSeats: Number(formAllocatedSeats) || 50,
          notes: formNotes.trim()
        });
        toast.success(res.message || `"${formName}" enrolled into Team 100!`);
      }

      setIsModalOpen(false);
      await fetchMembers(true);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save member.');
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered Members
  const filteredMembers = useMemo(() => {
    return members.filter(m => {
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const codeMatches = (m.promoCodes || []).some(p => p.code.toLowerCase().includes(q));
      return (
        m.name.toLowerCase().includes(q) ||
        m.phone.includes(q) ||
        m.referralCode.toLowerCase().includes(q) ||
        codeMatches
      );
    });
  }, [members, statusFilter, searchQuery]);

  // Overall Allocated Seats Sum
  const totalAllocatedSeats = useMemo(() => {
    return members.reduce((sum, m) => sum + (m.allocatedSeats || m.targetCount || 50), 0);
  }, [members]);

  return (
    <div className="space-y-6 pb-12 w-full min-w-0">
      {/* Top Header Card - Clean Brand Design System */}
      <div className="bg-white border border-slate-200/90 shadow-xs rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 bg-rose-50 border border-rose-200 rounded-full text-[10px] font-black uppercase tracking-wider text-rose-800">
              TEAM 100 Champions
            </span>
            <span className="text-xs text-slate-400 font-medium">| એમ્બેસેડર રેસ ડેશબોર્ડ</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 border border-emerald-300 text-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Leaderboard
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
            TEAM 100 — Ambassador Race &amp; Scoreboard
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed font-medium">
            Campaign ambassador management for 25 Oct Mega Seminar. Supports isolated single-tier referral links, editable cash seat quotas (Option C), and automated sequence allocation.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <a
            href="/team100/scoreboard"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer min-h-[42px]"
            title="Open public live scoreboard"
          >
            <ExternalLinkIcon className="w-4 h-4 text-slate-500" />
            <span>Public Scoreboard</span>
          </a>

          <button
            onClick={() => fetchMembers(true)}
            disabled={refreshing}
            className="px-3 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 min-h-[42px]"
            title="Refresh race statistics"
          >
            <RefreshCwIcon className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-rose-600' : 'text-slate-500'}`} />
            <span>{refreshing ? 'Syncing...' : 'Sync'}</span>
          </button>

          <button
            onClick={handleOpenCreateModal}
            className="px-4 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer min-h-[42px]"
          >
            <PlusIcon className="w-4 h-4 stroke-[3]" />
            <span>+ Add Team 100 Member</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Ambassadors */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Ambassadors
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <UsersIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{stats.totalMembers}</span>
            <span className="text-[11px] font-semibold text-slate-500">/ 100 Goal</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Appointed campaign ambassadors</p>
        </div>

        {/* Active Members */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
              Active Ambassadors
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <CheckCircleIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-700">{stats.activeMembers}</span>
            <span className="text-[11px] font-semibold text-emerald-600">સક્રિય સભ્યો</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Actively sharing links</p>
        </div>

        {/* Confirmed Couples */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">
              Confirmed Couples
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
              <TrendingUpIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-rose-700">{stats.totalCouples}</span>
            <span className="text-[11px] font-semibold text-rose-600">યુગલો નોંધાયા</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Cash &amp; approved registrations</p>
        </div>

        {/* Total Allocated Seats Quota */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">
              Total Seat Quota (Allocated)
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <AwardIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{totalAllocatedSeats}</span>
            <span className="text-[11px] font-semibold text-slate-500">Seats</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Option C confirmed limit</p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search ambassador name, phone, referral code, or tier promo code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Status Filter */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({members.length})
            </button>
            <button
              onClick={() => setStatusFilter('ACTIVE')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === 'ACTIVE'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active ({members.filter(m => m.status === 'ACTIVE').length})
            </button>
            <button
              onClick={() => setStatusFilter('INACTIVE')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === 'INACTIVE'
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Inactive ({members.filter(m => m.status === 'INACTIVE').length})
            </button>
          </div>
        </div>
      </div>

      {/* Ambassadors Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-bold text-slate-500">Loading Team 100 ambassadors &amp; race stats...</p>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
              <UsersIcon className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-800">No Ambassadors Found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {searchQuery ? 'No members match your search criteria.' : 'Click "+ Add Team 100 Member" to enroll your first campaign ambassador.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-4 text-center w-16">Rank</th>
                  <th className="py-3.5 px-4">Ambassador</th>
                  <th className="py-3.5 px-4">Phone / WhatsApp</th>
                  <th className="py-3.5 px-4">Seat Quota &amp; Progress</th>
                  <th className="py-3.5 px-4">Tier Links &amp; Promo Codes</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium">
                {filteredMembers.map((m) => {
                  const isFirst = m.rank === 1;
                  const isSecond = m.rank === 2;
                  const isThird = m.rank === 3;
                  const quota = m.allocatedSeats || m.targetCount || 50;
                  const remaining = Math.max(0, quota - m.registeredCount);

                  const origin = typeof window !== 'undefined' ? window.location.origin : '';
                  const heartbeatPromo = (m.promoCodes || []).find(
                    p => p.tierPrice === 999 || p.tierId === 'zone-heartbeat' || p.tierName?.toLowerCase().includes('heartbeat')
                  );
                  const heartbeatTierId = heartbeatPromo?.tierId || 'zone-heartbeat';
                  const heartbeatUrl = `${origin}/event/${m.programId || 'prog-25oct-mega-seminar-2026'}?ref=${m.referralCode}&tier=${heartbeatTierId}`;

                  const whatsappText = `નમસ્તે, હું ${m.name} (Team 100). એક દુજે કે લિયે ગિનીસ વર્લ્ડ રેકોર્ડ કપલ સેમિનાર (25 Oct) માટે મારી ખાસ હાર્ટબીટ પાસ (₹999) લિંક દ્વારા આપનું રજીસ્ટ્રેશન કરો:\n\n👉 રજીસ્ટ્રેશન ફોર્મ લિંક: ${heartbeatUrl}`;
                  const waUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

                  return (
                    <tr key={m._id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Rank */}
                      <td className="py-3.5 px-4 text-center font-mono font-black">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-xl text-xs font-black ${
                            isFirst
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : isSecond
                              ? 'bg-slate-200 text-slate-800 border border-slate-300'
                              : isThird
                              ? 'bg-amber-50 text-amber-950 border border-amber-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          #{m.rank || '-'}
                        </span>
                      </td>

                      {/* Name & Primary ₹999 Tier Link */}
                      <td className="py-3.5 px-4">
                        <span className="font-extrabold text-slate-900 block text-sm">{m.name}</span>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleCopy(heartbeatUrl, '₹999 Heartbeat Link')}
                            className="inline-flex items-center gap-1 text-[10px] font-mono font-bold bg-rose-50 hover:bg-rose-100 text-rose-900 px-2 py-0.5 rounded border border-rose-200 transition-colors cursor-pointer"
                            title="Click to copy ₹999 Heartbeat pass direct form link"
                          >
                            <span>₹999 Direct Link</span>
                            <CopyIcon className="w-3 h-3 text-rose-600" />
                          </button>
                          {copiedCode === heartbeatUrl && (
                            <span className="text-[10px] text-emerald-600 font-bold">Copied!</span>
                          )}
                        </div>
                      </td>

                      {/* Phone & Share */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <a
                            href={`tel:+91${m.phone}`}
                            className="font-mono font-bold text-slate-900 hover:text-rose-600 flex items-center gap-1 transition-colors"
                          >
                            <PhoneIcon className="w-3 h-3 text-slate-400" />
                            <span>{m.phone}</span>
                          </a>
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200 transition-colors"
                            title="Share ₹999 pass message via WhatsApp"
                          >
                            <WhatsappIcon className="w-3 h-3" />
                            <span>Share ₹999</span>
                          </a>
                        </div>
                      </td>

                      {/* Goal Quota Progress (Option C) */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1 min-w-[140px]">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-extrabold text-slate-900">{m.registeredCount} Confirmed</span>
                            <span className="text-[10px] font-bold text-slate-500">/ {quota} Quota</span>
                          </div>
                          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-rose-600 h-full rounded-full transition-all"
                              style={{ width: `${m.progressPercent || 0}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-500">
                            <span>Remaining: <strong className="text-slate-800">{remaining}</strong></span>
                            <span>{m.inquiriesCount} inquiries</span>
                          </div>
                        </div>
                      </td>

                      {/* Tier Links & Promo Codes */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedMemberForLinks(m)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                          >
                            <TagIcon className="w-3.5 h-3.5 text-rose-700" />
                            <span>5 Tier Links ({ (m.promoCodes || []).filter(p => p.isActive).length } Active)</span>
                          </button>
                        </div>
                      </td>

                      {/* Status & Housefull Auto-Detection */}
                      <td className="py-3.5 px-4">
                        {m.status === 'ACTIVE' && remaining === 0 ? (
                          <div className="space-y-1">
                            <span
                              className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border bg-rose-100 text-rose-800 border-rose-300 inline-flex items-center gap-1 shadow-2xs"
                              title="Allocated quota reached (Housefull). Edit to increase seats to reactivate."
                            >
                              <span>● HOUSEFULL</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(m)}
                              className="block text-[10px] text-rose-700 underline font-bold hover:text-rose-900 cursor-pointer"
                            >
                              Edit to Reactivate &rarr;
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(m)}
                            disabled={togglingId === m._id}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border cursor-pointer transition-all ${
                              m.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                            }`}
                          >
                            {togglingId === m._id ? 'Updating...' : m.status}
                          </button>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(m)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            title="Edit Ambassador details, quota, and tier toggles"
                          >
                            <Edit3Icon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(m)}
                            disabled={deletingId === m._id}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            title="Remove from Team 100"
                          >
                            <Trash2Icon className="w-3.5 h-3.5" />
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

      {/* Shareable 5 Tiers Links Drawer/Modal */}
      {selectedMemberForLinks && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-slate-200 relative my-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 border border-rose-200 text-rose-800">
                  Tier Links Generator
                </span>
                <h3 className="text-base font-black text-slate-900 mt-1">
                  {selectedMemberForLinks.name} — Seating Tier Links
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Links isolate the registration form to that single ticket tier.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMemberForLinks(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 pt-4">
              {/* Ambassador Card Info */}
              <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/50 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-black text-slate-900 block">{selectedMemberForLinks.name}</span>
                  <span className="text-[11px] text-slate-600 font-mono font-bold">
                    Phone: {selectedMemberForLinks.phone} &bull; Code: {selectedMemberForLinks.referralCode}
                  </span>
                </div>
                <span className="text-[10px] font-black text-rose-800 bg-rose-100 px-2.5 py-0.5 rounded-full border border-rose-200">
                  5 Distinct Tier Links
                </span>
              </div>

              {/* Individual 5 Tiers */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-800 uppercase tracking-wide">
                    5 Distinct Ticket Tier Links:
                  </label>
                  <span className="text-[10px] font-bold text-slate-400">
                    {CANONICAL_5_TIERS.filter(canonical => {
                      const existing = (selectedMemberForLinks.promoCodes || []).find(p => p.tierId === canonical.tierId || p.tierPrice === canonical.tierPrice);
                      return canonical.tierPrice === 999 ? (existing ? (existing.isActive !== undefined ? existing.isActive : true) : true) : Boolean(existing?.isActive);
                    }).length} / 5 Active
                  </span>
                </div>

                {CANONICAL_5_TIERS.map((canonical) => {
                  const currentCodes = Array.isArray(selectedMemberForLinks.promoCodes) ? selectedMemberForLinks.promoCodes : [];
                  const cleanFirst = (selectedMemberForLinks.name || '').trim().split(/\s+/)[0].toUpperCase().replace(/[^A-Z0-9]/g, '') || 'EDKL';
                  const existing = currentCodes.find(p =>
                    p.tierId === canonical.tierId ||
                    p.tierPrice === canonical.tierPrice ||
                    (p.tierName && p.tierName.toLowerCase().includes(canonical.tierName.toLowerCase()))
                  );
                  const isHeartbeat = canonical.tierPrice === 999;
                  const isActive = isHeartbeat
                    ? (existing ? (existing.isActive !== undefined ? existing.isActive : true) : true)
                    : Boolean(existing?.isActive);
                  const code = existing?.code || `${cleanFirst}${canonical.prefix}`;

                  const origin = typeof window !== 'undefined' ? window.location.origin : '';
                  const tierLink = `${origin}/event/${selectedMemberForLinks.programId || 'prog-25oct-mega-seminar-2026'}?ref=${selectedMemberForLinks.referralCode}&tier=${canonical.tierId}`;
                  const waText = `નમસ્તે! હું ${selectedMemberForLinks.name} (Team 100). એક દુજે કે લિયે મેગા સેમિનાર ${canonical.tierName} પાસ (₹${canonical.tierPrice.toLocaleString('en-IN')}) માટે મારી ખાસ લિંક દ્વારા રજીસ્ટ્રેશન કરો:\n\n👉 રજીસ્ટ્રેશન ફોર્મ લિંક: ${tierLink}`;
                  const waUrl = `https://wa.me/?text=${encodeURIComponent(waText)}`;

                  return (
                    <div
                      key={canonical.tierId}
                      className={`p-3.5 rounded-xl border transition-all ${
                        isActive
                          ? 'border-emerald-300 bg-emerald-50/20 shadow-xs'
                          : 'border-slate-200 bg-slate-50/60 opacity-80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-slate-900">{canonical.tierName}</span>
                            <span className="text-xs font-mono font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                              ₹{canonical.tierPrice.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[10px] text-slate-500 font-bold bg-white px-1.5 py-0.5 rounded border border-slate-200">
                              {canonical.gate}
                            </span>
                            <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              isActive
                                ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                : 'bg-slate-200 text-slate-700'
                            }`}>
                              {isActive ? 'Active (Live)' : 'Disabled'}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 font-bold block pt-0.5">
                            Internal System Code: <strong className="text-slate-800">{code}</strong> (Auto-applied silently)
                          </span>
                        </div>

                        {/* 1-Click Interactive ON/OFF Switch */}
                        <button
                          type="button"
                          disabled={togglingTierId === canonical.tierId}
                          onClick={() => handleToggleTierInModal(canonical.tierId)}
                          className={`px-3 py-1 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                            isActive
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                              : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                          }`}
                          title={isActive ? 'Click to deactivate this tier' : 'Click to activate this tier'}
                        >
                          {togglingTierId === canonical.tierId ? (
                            <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <span>{isActive ? '✓ ON' : 'OFF'}</span>
                          )}
                        </button>
                      </div>

                      {/* Direct URL preview */}
                      <div className="mt-2 p-2 bg-white rounded-lg border border-slate-200 font-mono text-[10px] text-slate-700 select-all truncate flex items-center justify-between gap-2 shadow-2xs">
                        <span className="truncate">{tierLink}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(tierLink, `${canonical.tierName} Link`)}
                          className="text-[10px] font-black text-rose-700 hover:text-rose-900 shrink-0 cursor-pointer"
                        >
                          {copiedCode === tierLink ? 'Copied!' : 'Copy'}
                        </button>
                      </div>

                      {/* Action buttons */}
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        {isActive ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopy(tierLink, `${canonical.tierName} Link`)}
                              className="flex-1 py-1.5 px-3 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
                            >
                              <CopyIcon className="w-3.5 h-3.5" />
                              <span>{copiedCode === tierLink ? 'Copied!' : `Copy ₹${canonical.tierPrice} Link`}</span>
                            </button>
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
                              title="Share this tier link on WhatsApp"
                            >
                              <WhatsappIcon className="w-4 h-4 text-emerald-600" />
                              <span>Share WhatsApp</span>
                            </a>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={togglingTierId === canonical.tierId}
                            onClick={() => handleToggleTierInModal(canonical.tierId)}
                            className="w-full py-1.5 px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1"
                          >
                            <span>⚠️ Link is currently disabled. Click to Turn ON &rarr;</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 text-right">
              <button
                type="button"
                onClick={() => setSelectedMemberForLinks(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Ambassador Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl border border-slate-200 relative my-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 border border-rose-200 text-rose-800">
                  {editingMember ? 'Edit Ambassador' : 'Enroll Ambassador'}
                </span>
                <h3 className="text-base font-black text-slate-900 mt-1">
                  {editingMember ? `Edit "${editingMember.name}"` : 'Enroll in TEAM 100'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 pt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ambassador Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Rahul Parmar"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  WhatsApp Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="10-digit mobile number (e.g. 9876543210)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-xs font-mono text-slate-900 font-bold outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Allocated Seats (Option C Quota) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formAllocatedSeats}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10) || 50;
                      setFormAllocatedSeats(val);
                      setFormTargetCount(val);
                    }}
                    placeholder="e.g. 50"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-xs text-slate-900 font-bold outline-none transition-all"
                  />
                  <span className="text-[10px] text-slate-400 block mt-0.5">Auto-approved quota</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Event Program Slot *
                  </label>
                  <select
                    value={formProgramId}
                    onChange={(e) => setFormProgramId(e.target.value)}
                    disabled={!!editingMember}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all disabled:opacity-60"
                  >
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatToDDMMYYYY(p.date)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Status Toggle in Edit Modal for instant reactivation */}
              {editingMember && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ambassador Link Status (Reactivation)
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setFormStatus('ACTIVE')}
                      className={`flex-1 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        formStatus === 'ACTIVE'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      ✓ ACTIVE (Open Link)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormStatus('INACTIVE')}
                      className={`flex-1 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        formStatus === 'INACTIVE'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      ✕ INACTIVE (Pause Link)
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-1">
                    Tip: If link was Housefull, increasing Allocated Seats above and setting status to ACTIVE reactivates the link instantly.
                  </span>
                </div>
              )}

              {/* 5 Tiers Activation & Toggles in Edit Modal */}
              {editingMember && formPromoCodes.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">
                      5 Ticket Tiers Activation &amp; Links:
                    </label>
                    <span className="text-[10px] text-slate-400 font-medium">999 is ON by default</span>
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {formPromoCodes.map((p, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2 rounded-xl border border-slate-200 bg-slate-50">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900">{p.tierName}</span>
                            <span className="text-[10px] font-mono font-bold text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">₹{p.tierPrice}</span>
                            <span className="text-[10px] font-mono text-slate-500 font-bold">{p.code}</span>
                          </div>
                          <span className="text-[10px] text-slate-500">
                            {p.isActive ? 'Active for this Ambassador' : 'Disabled (Cannot register)'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFormPromoCodes(prev =>
                              prev.map((item, i) => (i === idx ? { ...item, isActive: !item.isActive } : item))
                            );
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                            p.isActive
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                          }`}
                        >
                          {p.isActive ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Internal Remarks / Notes
                </label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="e.g. Surat Youth Chapter Lead"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all"
                />
              </div>

              {!editingMember && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 space-y-1">
                  <p className="font-bold flex items-center gap-1 text-amber-950">
                    <TagIcon className="w-3.5 h-3.5 text-amber-700" />
                    <span>Auto-Generated 5 Tier Promo Codes:</span>
                  </p>
                  <p className="text-amber-800 leading-relaxed">
                    By default, the <strong>Heartbeat (₹999)</strong> link is active upon enrollment. You can toggle ON any of the remaining 4 tiers at any time via Edit.
                  </p>
                </div>
              )}

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-extrabold rounded-xl text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingMember ? 'Update Member' : 'Enroll Ambassador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Team100Page;
