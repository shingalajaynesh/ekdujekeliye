'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAdmin } from '../context/AdminContext';
import { team100Api } from '../../../services/admin/team100Api';
import { Team100Member, Team100Stats } from '../../../types/team100';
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
import { LuxurySelect } from '../../../components/LuxurySelect';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';
import toast from 'react-hot-toast';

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

  // Form State
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formProgramId, setFormProgramId] = useState('');
  const [formTargetCount, setFormTargetCount] = useState<number>(50);
  const [formNotes, setFormNotes] = useState('');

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
      toast.success(`${label} copied to clipboard!`, { id: `copy-${text}` });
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
    setFormNotes('');
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (member: Team100Member) => {
    setEditingMember(member);
    setFormName(member.name);
    setFormPhone(member.phone);
    setFormProgramId(member.programId);
    setFormTargetCount(member.targetCount || 50);
    setFormNotes(member.notes || '');
    setIsModalOpen(true);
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
      toast.success(`Member "${member.name}" is now ${nextStatus}!`);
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
          notes: formNotes.trim()
        });
        toast.success(`Member "${formName}" updated successfully!`);
      } else {
        const res = await team100Api.createMember({
          name: formName.trim(),
          phone: cleanDigits,
          programId: formProgramId || 'prog-25oct-mega-seminar-2026',
          targetCount: Number(formTargetCount) || 50,
          notes: formNotes.trim()
        });
        toast.success(res.message || `"${formName}" added to Team 100!`);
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

  const podium = members.slice(0, 3);

  return (
    <div className="space-y-6 pb-12 w-full min-w-0">
      {/* Top Luxury Header Banner */}
      <div className="bg-gradient-to-r from-amber-950 via-rose-950 to-slate-950 text-white rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden border border-amber-500/25">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-rose-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 bg-amber-500/20 border border-amber-400/40 rounded-full text-[11px] font-black uppercase tracking-wider text-amber-200">
                TEAM 100 Champions
              </span>
              <span className="text-xs text-amber-300 font-medium">| એમ્બેસેડર રેસ ડેશબોર્ડ</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 border border-emerald-400/30 text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live Scoreboard
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-2.5">
              TEAM 100 — Ambassador Race &amp; Scoreboard
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Gamified registration race dashboard for 100 appointed campaign ambassadors. Each ambassador receives personalized referral links and auto-generated promo codes across all 5 ticket tiers.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <a
              href="/team100/scoreboard"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs rounded-xl shadow transition-all flex items-center gap-2 cursor-pointer min-h-[44px]"
              title="Open public live scoreboard"
            >
              <ExternalLinkIcon className="w-4 h-4" />
              <span>Public Live Race Track</span>
            </a>

            <button
              onClick={() => fetchMembers(true)}
              disabled={refreshing}
              className="px-3.5 py-2.5 bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs rounded-xl shadow transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 min-h-[44px]"
              title="Refresh member race stats"
            >
              <RefreshCwIcon className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Syncing...' : 'Sync'}</span>
            </button>

            <button
              onClick={handleOpenCreateModal}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-amber-500/25 transition-all flex items-center gap-2 cursor-pointer min-h-[44px]"
            >
              <PlusIcon className="w-4 h-4 stroke-[3]" />
              <span>+ Add Team 100 Member</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Members */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Ambassadors
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
              <UsersIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{stats.totalMembers}</span>
            <span className="text-[11px] font-semibold text-slate-500">/ 100 Goal</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Appointed team members</p>
        </div>

        {/* Active Members */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
              Active in Race
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
              <CheckCircleIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-700">{stats.activeMembers}</span>
            <span className="text-[11px] font-semibold text-emerald-600">સક્રિય સભ્યો</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Actively sharing links &amp; codes</p>
        </div>

        {/* Registered Couples */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider">
              Total Couples Registered
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
              <TrendingUpIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-rose-700">{stats.totalCouples}</span>
            <span className="text-[11px] font-semibold text-rose-600">યુગલો નોંધાયા</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Attributed confirmed registrations</p>
        </div>

        {/* Top Performer */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">
              Top Race Leader (#1)
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
              <AwardIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-lg font-black text-amber-900 truncate">
              {stats.topPerformer?.name || 'In Progress'}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            {stats.topPerformer ? `${stats.topPerformer.registeredCount} couples registered` : 'First entry pending'}
          </p>
        </div>
      </div>

      {/* Top 3 Champions Podium Cards */}
      {podium.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {podium.map((champ, idx) => {
            const isFirst = idx === 0;
            const isSecond = idx === 1;

            const badgeBg = isFirst
              ? 'from-amber-500 to-yellow-500 text-slate-950 border-amber-300'
              : isSecond
              ? 'from-slate-400 to-slate-200 text-slate-900 border-slate-300'
              : 'from-amber-700 to-amber-600 text-white border-amber-600';

            return (
              <div
                key={champ._id}
                className={`bg-white rounded-2xl p-5 border shadow-sm relative overflow-hidden flex flex-col justify-between ${
                  isFirst
                    ? 'border-amber-400/80 ring-2 ring-amber-400/20'
                    : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r ${badgeBg} shadow-xs flex items-center gap-1.5`}
                    >
                      <span>{isFirst ? '🏆 #1 Gold' : isSecond ? '🥈 #2 Silver' : '🥉 #3 Bronze'}</span>
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-500">
                      {champ.registeredCount} / {champ.targetCount} Goal
                    </span>
                  </div>

                  <h3 className="text-lg font-black text-slate-900 mt-3 truncate">{champ.name}</h3>
                  <span className="text-xs font-mono font-medium text-slate-500 block">{champ.phone}</span>

                  {/* Progress Bar */}
                  <div className="mt-3 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                      <span>Race Completion</span>
                      <span className="text-amber-800 font-mono">{champ.progressPercent || 0}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-amber-500 to-rose-500 h-full rounded-full transition-all"
                        style={{ width: `${champ.progressPercent || 0}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Promo Code Quick Copy */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-[11px] font-bold text-slate-400">Referral Code:</span>
                  <span className="font-mono font-black text-amber-900 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                    {champ.referralCode}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search ambassador name, phone, referral code, or promo code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Status Filter */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setStatusFilter('ACTIVE')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'ACTIVE'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active
            </button>
            <button
              onClick={() => setStatusFilter('INACTIVE')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'INACTIVE'
                  ? 'bg-white text-slate-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Inactive
            </button>
          </div>

          {/* Event Filter */}
          <div className="w-56">
            <LuxurySelect
              label="Event Slot"
              value={selectedProgramId}
              onChange={(val) => setSelectedProgramId(val)}
              options={[
                { value: 'all', label: 'All Event Slots' },
                ...programs.map(p => ({
                  value: p.id,
                  label: p.name || p.id,
                  sublabel: formatToDDMMYYYY(p.date)
                }))
              ]}
            />
          </div>
        </div>
      </div>

      {/* Members Race Table */}
      {loading ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-3">
          <div className="w-8 h-8 border-3 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-500">Loading Team 100 ambassadors &amp; race stats...</p>
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto text-xl">
            <UsersIcon className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-800">No Ambassadors Found in Team 100</h3>
            <p className="text-xs text-slate-500">
              {searchQuery ? 'No members match your search criteria.' : 'Click "+ Add Team 100 Member" to enroll your first campaign ambassador.'}
            </p>
          </div>
          {!searchQuery && (
            <button
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Enroll First Ambassador</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-4 text-center">Rank</th>
                  <th className="py-3.5 px-4">Ambassador Name</th>
                  <th className="py-3.5 px-4">Phone &amp; Share</th>
                  <th className="py-3.5 px-4">Goal Progress</th>
                  <th className="py-3.5 px-4">Generated Tier Codes</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium">
                {filteredMembers.map((m) => {
                  const isFirst = m.rank === 1;
                  const isSecond = m.rank === 2;
                  const isThird = m.rank === 3;
                  const refUrl = typeof window !== 'undefined'
                    ? `${window.location.origin}/register?ref=${m.referralCode}`
                    : `/register?ref=${m.referralCode}`;

                  const whatsappText = `નમસ્તે, હું ${m.name} (Team 100). એક દુજે કે લિયે ગિનીસ વર્લ્ડ રેકોર્ડ કપલ સેમિનાર (25 Oct) માટે મારી ખાસ રેફરલ લિંક દ્વારા આપનું રજીસ્ટ્રેશન કરો:\n\n👉 રજીસ્ટ્રેશન લિંક: ${refUrl}`;
                  const waUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

                  return (
                    <tr key={m._id} className="hover:bg-slate-50/60 transition-colors">
                      {/* Rank */}
                      <td className="py-3.5 px-4 text-center font-mono font-black">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-xl text-xs font-black ${
                            isFirst
                              ? 'bg-amber-400 text-slate-950 shadow-xs'
                              : isSecond
                              ? 'bg-slate-200 text-slate-900'
                              : isThird
                              ? 'bg-amber-700 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          #{m.rank || '-'}
                        </span>
                      </td>

                      {/* Name & Referral Link */}
                      <td className="py-3.5 px-4">
                        <span className="font-extrabold text-slate-900 block">{m.name}</span>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleCopy(refUrl, 'Referral link')}
                            className="inline-flex items-center gap-1 text-[10px] font-mono font-bold bg-slate-100 hover:bg-amber-50 hover:text-amber-900 text-slate-700 px-2 py-0.5 rounded border border-slate-200 transition-colors cursor-pointer"
                            title="Click to copy full referral link"
                          >
                            <span>ref={m.referralCode}</span>
                            <CopyIcon className="w-3 h-3 text-slate-400" />
                          </button>
                          {copiedCode === refUrl && (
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
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200"
                            title="Share referral message via WhatsApp"
                          >
                            <WhatsappIcon className="w-3 h-3" />
                            <span>Share Invite</span>
                          </a>
                        </div>
                      </td>

                      {/* Goal Progress */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1 min-w-[130px]">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-extrabold text-slate-900">{m.registeredCount} Couples</span>
                            <span className="text-[10px] text-slate-400">/ {m.targetCount}</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-amber-500 h-full rounded-full transition-all"
                              style={{ width: `${m.progressPercent || 0}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-slate-500 block">
                            {m.inquiriesCount} total inquiries
                          </span>
                        </div>
                      </td>

                      {/* Tier Promo Codes */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1 flex-wrap max-w-xs">
                          {(m.promoCodes || []).map((p, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleCopy(p.code, `Code ${p.code}`)}
                              className="group inline-flex items-center gap-1 px-2 py-0.5 bg-slate-50 hover:bg-amber-50 border border-slate-200 rounded text-[10px] font-mono font-bold text-slate-800 transition-colors cursor-pointer"
                              title={`Click to copy: ${p.code} (${p.tierName} ₹${p.tierPrice})`}
                            >
                              <span>{p.code}</span>
                              <CopyIcon className="w-2.5 h-2.5 text-slate-400 group-hover:text-amber-600" />
                            </button>
                          ))}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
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
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(m)}
                            className="p-1.5 text-slate-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit Ambassador"
                          >
                            <Edit3Icon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(m)}
                            disabled={deletingId === m._id}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Ambassador"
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
        </div>
      )}

      {/* Add / Edit Ambassador Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-7 shadow-2xl border border-slate-200 relative my-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-50 border border-amber-200 text-amber-800">
                  {editingMember ? 'Edit Ambassador' : 'New Ambassador Enrollment'}
                </span>
                <h3 className="text-lg font-black text-slate-900 mt-1">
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
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all"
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
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs font-mono text-slate-900 font-bold outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Goal (Couples) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formTargetCount}
                    onChange={(e) => setFormTargetCount(parseInt(e.target.value, 10) || 50)}
                    placeholder="e.g. 50"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-bold outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Event Program Slot *
                  </label>
                  <select
                    value={formProgramId}
                    onChange={(e) => setFormProgramId(e.target.value)}
                    disabled={!!editingMember}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all disabled:opacity-60"
                  >
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatToDDMMYYYY(p.date)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Internal Remarks / Notes
                </label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="e.g. Surat Youth Chapter Lead"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all"
                />
              </div>

              {!editingMember && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 space-y-1">
                  <p className="font-bold flex items-center gap-1 text-amber-950">
                    <TagIcon className="w-3.5 h-3.5 text-amber-700" />
                    <span>Auto-Generated Promo Codes:</span>
                  </p>
                  <p className="text-amber-800 leading-relaxed">
                    Saving will automatically generate tier promo codes (e.g. <code>NAME9</code>, <code>NAME14</code>, <code>NAME29</code>) and dual-sync across both primary &amp; 25 Oct mega event databases.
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
                  className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-extrabold rounded-xl text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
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
