'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useAdmin } from '../../admin/context/AdminContext';
import { eventsApi } from '../../../services/admin/eventsApi';
import { staffUsersApi, StaffUserItem } from '../../../services/admin/staffUsersApi';
import { Program } from '../../../types/event';
import {
  ShieldCheckIcon,
  CheckCircleIcon,
  UsersIcon,
  CalendarIcon,
  MapPinIcon,
  SearchIcon,
  RefreshCwIcon,
  TicketIcon,
  ClockIcon,
  CameraIcon,
  CrownIcon,
  MessageCircleIcon,
  MessageSquareIcon,
  SendIcon,
  DollarSignIcon,
  StarIcon,
  ActivityIcon,
  SettingsIcon,
  KeyIcon,
  FingerprintIcon,
  SparklesIcon
} from '../../../components/Icons';
import { clearApiClientCache } from '../../../services/apiClient';
import { safeSessionStorage } from '../../../utils/safeStorage';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';
import toast from 'react-hot-toast';

type FeatureKey =
  | 'scanner'
  | 'registrations'
  | 'vip_passes'
  | 'free_seats'
  | 'whatsapp'
  | 'whatsapp_inbox'
  | 'whatsapp_broadcast'
  | 'finance'
  | 'feedback'
  | 'activities'
  | 'settings';

const ALL_FEATURES: { key: FeatureKey; label: string; icon: React.FC<{ className?: string }>; category: string }[] = [
  { key: 'scanner', label: 'Gate Scanner', icon: CameraIcon, category: 'Check-in' },
  { key: 'registrations', label: 'Registration Desk', icon: UsersIcon, category: 'Check-in' },
  { key: 'vip_passes', label: 'VIP Passes & Entry', icon: CrownIcon, category: 'Check-in' },
  { key: 'free_seats', label: 'Free Seats Links (Read-Only)', icon: SparklesIcon, category: 'Check-in' },
  { key: 'whatsapp', label: 'WhatsApp Status', icon: MessageCircleIcon, category: 'Communications' },
  { key: 'whatsapp_inbox', label: 'Support Inbox', icon: MessageSquareIcon, category: 'Communications' },
  { key: 'whatsapp_broadcast', label: 'Broadcast Campaigns', icon: SendIcon, category: 'Communications' },
  { key: 'finance', label: 'Finance & Revenue', icon: DollarSignIcon, category: 'Administration' },
  { key: 'feedback', label: 'Couples Feedback', icon: StarIcon, category: 'Experience' },
  { key: 'activities', label: 'Couple Activities', icon: ActivityIcon, category: 'Experience' },
  { key: 'settings', label: 'System Settings', icon: SettingsIcon, category: 'Administration' }
];

export const StaffManagementPage: React.FC = () => {
  const { programs, refreshPrograms, loadingPrograms } = useAdmin();

  // Primary Tab: 'team' (Individual User Accounts & Feature Toggles) or 'events' (Whole-Event Portal Flags)
  const [activeTab, setActiveTab] = useState<'team' | 'events'>('team');

  // --- Team Members State ---
  const [staffUsers, setStaffUsers] = useState<StaffUserItem[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | 'STAFF' | 'EVENT_ADMIN' | 'SUPER_ADMIN'>('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [togglingUserFeature, setTogglingUserFeature] = useState<string | null>(null);

  // New Member Form State
  const [newUserName, setNewUserName] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<'STAFF' | 'EVENT_ADMIN'>('STAFF');
  const [newUserEvents, setNewUserEvents] = useState<string[]>([]);
  const [newUserFeatures, setNewUserFeatures] = useState<Record<string, boolean>>({
    scanner: true,
    registrations: true,
    vip_passes: false,
    free_seats: false,
    whatsapp: false,
    whatsapp_inbox: false,
    whatsapp_broadcast: false,
    finance: false,
    feedback: false,
    activities: false,
    settings: false
  });
  const [newUserNotes, setNewUserNotes] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  // --- Existing Event Visibility State ---
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'staff' | 'admin' | 'unassigned'>('all');
  const [updatingStaffEventId, setUpdatingStaffEventId] = useState<string | null>(null);
  const [updatingAdminEventId, setUpdatingAdminEventId] = useState<string | null>(null);

  const [optimisticStaffStatus, setOptimisticStaffStatus] = useState<Record<string, boolean>>({});
  const [optimisticAdminStatus, setOptimisticAdminStatus] = useState<Record<string, boolean>>({});

  const fetchStaffUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await staffUsersApi.getStaffUsers();
      if (res.success) {
        setStaffUsers(res.users);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load staff accounts.');
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    fetchStaffUsers();
  }, []);

  const handleToggleUserFeature = async (user: StaffUserItem, featureKey: string) => {
    const current = Boolean(user.features?.[featureKey]);
    const next = !current;
    const lockKey = `${user.id}_${featureKey}`;
    setTogglingUserFeature(lockKey);

    // Optimistic UI update
    setStaffUsers(prev =>
      prev.map(u =>
        u.id === user.id ? { ...u, features: { ...u.features, [featureKey]: next } } : u
      )
    );

    try {
      await staffUsersApi.toggleFeature(user.id, featureKey, next);
      toast.success(`${user.name}: ${featureKey.replaceAll('_', ' ')} ${next ? 'TURNED ON' : 'TURNED OFF'}`);
    } catch (err: any) {
      // Revert optimistic update
      setStaffUsers(prev =>
        prev.map(u =>
          u.id === user.id ? { ...u, features: { ...u.features, [featureKey]: current } } : u
        )
      );
      toast.error(err.message || 'Failed to update feature.');
    } finally {
      setTogglingUserFeature(null);
    }
  };

  const handleToggleUserStatus = async (user: StaffUserItem) => {
    const nextStatus = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await staffUsersApi.updateStatus(user.id, nextStatus);
      setStaffUsers(prev =>
        prev.map(u => (u.id === user.id ? { ...u, status: nextStatus } : u))
      );
      toast.success(`${user.name} is now ${nextStatus}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update status.');
    }
  };

  const handleDeleteUser = async (user: StaffUserItem) => {
    if (!window.confirm(`Are you sure you want to remove ${user.name} (${user.phone})?`)) return;
    try {
      await staffUsersApi.deleteStaffUser(user.id);
      setStaffUsers(prev => prev.filter(u => u.id !== user.id));
      toast.success(`Removed ${user.name}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete user.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserPhone.trim()) {
      toast.error('Name and 10-digit mobile number are required.');
      return;
    }

    setCreatingUser(true);
    try {
      const res = await staffUsersApi.createStaffUser({
        name: newUserName.trim(),
        phone: newUserPhone.trim(),
        email: newUserEmail.trim(),
        role: newUserRole,
        assignedEvents: newUserEvents,
        features: newUserFeatures,
        notes: newUserNotes.trim()
      });

      toast.success(res.message || 'Staff member added successfully!');
      setIsAddModalOpen(false);
      setNewUserName('');
      setNewUserPhone('');
      setNewUserEmail('');
      setNewUserEvents([]);
      setNewUserNotes('');
      await fetchStaffUsers();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create staff member.');
    } finally {
      setCreatingUser(false);
    }
  };

  const filteredStaffUsers = useMemo(() => {
    return staffUsers.filter(u => {
      if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;
      if (!userSearchQuery.trim()) return true;
      const q = userSearchQuery.toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.phone.includes(q) ||
        (u.email && u.email.toLowerCase().includes(q))
      );
    });
  }, [staffUsers, userRoleFilter, userSearchQuery]);

  // --- Existing Event Logic ---
  const isStaffAssigned = (p: Program) => {
    if (optimisticStaffStatus[p.id] !== undefined) {
      return optimisticStaffStatus[p.id];
    }
    return Boolean(p.visibleToStaff);
  };

  const isAdminAssigned = (p: Program) => {
    if (optimisticAdminStatus[p.id] !== undefined) {
      return optimisticAdminStatus[p.id];
    }
    return p.visibleToAdmin !== false;
  };

  const handleToggleStaffVisibility = async (program: Program) => {
    const current = isStaffAssigned(program);
    const target = !current;

    setOptimisticStaffStatus((prev) => ({ ...prev, [program.id]: target }));
    setUpdatingStaffEventId(program.id);

    try {
      await eventsApi.updateEventVisibility(program.id, { visibleToStaff: target });
      toast.success(
        target
          ? `"${program.name}" is now active in the Staff Portal (/0703/karna).`
          : `"${program.name}" has been hidden from the Staff Portal.`
      );
      clearApiClientCache();
      safeSessionStorage.removeItem('edkl_events');
      if (program.slug) safeSessionStorage.removeItem(`edkl_event_${program.slug.toLowerCase()}`);
      if (program.id) safeSessionStorage.removeItem(`edkl_event_${program.id.toLowerCase()}`);
      await refreshPrograms();
    } catch (err: any) {
      setOptimisticStaffStatus((prev) => ({ ...prev, [program.id]: current }));
      toast.error(err.message || 'Failed to update staff portal visibility.');
    } finally {
      setUpdatingStaffEventId(null);
    }
  };

  const handleToggleAdminVisibility = async (program: Program) => {
    const current = isAdminAssigned(program);
    const target = !current;

    setOptimisticAdminStatus((prev) => ({ ...prev, [program.id]: target }));
    setUpdatingAdminEventId(program.id);

    try {
      await eventsApi.updateEventVisibility(program.id, { visibleToAdmin: target });
      toast.success(
        target
          ? `"${program.name}" is now visible to Event Admins in the Admin Portal (/0703/vidura).`
          : `"${program.name}" is now hidden from Event Admins.`
      );
      clearApiClientCache();
      safeSessionStorage.removeItem('edkl_events');
      if (program.slug) safeSessionStorage.removeItem(`edkl_event_${program.slug.toLowerCase()}`);
      if (program.id) safeSessionStorage.removeItem(`edkl_event_${program.id.toLowerCase()}`);
      await refreshPrograms();
    } catch (err: any) {
      setOptimisticAdminStatus((prev) => ({ ...prev, [program.id]: current }));
      toast.error(err.message || 'Failed to update admin portal visibility.');
    } finally {
      setUpdatingAdminEventId(null);
    }
  };

  const uniquePrograms = useMemo(() => {
    const map = new Map<string, Program>();
    for (const p of programs) {
      const key = p.id || p.slug;
      if (key && !map.has(key)) {
        map.set(key, p);
      }
    }
    return Array.from(map.values());
  }, [programs]);

  const filteredPrograms = useMemo(() => {
    return uniquePrograms.filter((p) => {
      const staffAssigned = isStaffAssigned(p);
      const adminAssigned = isAdminAssigned(p);

      if (filterMode === 'staff' && !staffAssigned) return false;
      if (filterMode === 'admin' && !adminAssigned) return false;
      if (filterMode === 'unassigned' && (staffAssigned || adminAssigned)) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.shortName && p.shortName.toLowerCase().includes(q)) ||
        (p.city && p.city.toLowerCase().includes(q)) ||
        (p.venue && p.venue.toLowerCase().includes(q)) ||
        (p.date && p.date.toLowerCase().includes(q))
      );
    });
  }, [uniquePrograms, filterMode, searchQuery, optimisticStaffStatus, optimisticAdminStatus]);

  const staffAssignedCount = useMemo(() => {
    return uniquePrograms.filter((p) => isStaffAssigned(p)).length;
  }, [uniquePrograms, optimisticStaffStatus]);

  const adminAssignedCount = useMemo(() => {
    return uniquePrograms.filter((p) => isAdminAssigned(p)).length;
  }, [uniquePrograms, optimisticAdminStatus]);

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-purple-500/30 border border-purple-400/40 rounded-full text-[11px] font-black uppercase tracking-wider text-purple-200">
                Karna & Vidura Access Control
              </span>
              <span className="text-xs text-purple-300">| કર્ણ અને વિદુર નિયંત્રણ</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Team Accounts & Feature Toggles
            </h1>
            <p className="text-xs sm:text-sm text-purple-200/80 max-w-2xl leading-relaxed">
              Manage individual Karna (Gate Scanner) and Vidura (Event Admin) accounts without static passwords. Assign specific events and toggle individual features on/off in real-time. Portals are securely protected at <code className="px-1.5 py-0.5 bg-black/40 rounded text-purple-300 font-mono text-xs">/0703/karna</code> and <code className="px-1.5 py-0.5 bg-black/40 rounded text-purple-300 font-mono text-xs">/0703/vidura</code>.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Link
              href="/0703/karna"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 bg-white text-purple-950 hover:bg-purple-50 font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer min-h-[44px]"
            >
              <UsersIcon className="w-4 h-4 text-purple-700" />
              <span>Launch Karna Portal (/0703/karna) ↗</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                fetchStaffUsers();
                refreshPrograms();
              }}
              disabled={loadingUsers || loadingPrograms}
              className="p-2.5 bg-purple-800/60 hover:bg-purple-700/60 border border-purple-600/50 rounded-xl text-white transition-all cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
              title="Refresh All"
            >
              <RefreshCwIcon className={`w-4 h-4 ${loadingUsers || loadingPrograms ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('team')}
          className={`px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer flex items-center gap-2 ${activeTab === 'team'
              ? 'bg-purple-900 text-white shadow-md'
              : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
            }`}
        >
          <UsersIcon className="w-4 h-4 flex-shrink-0" />
          <span>Team Members & Permissions</span>
          <span className={`px-2 py-0.5 rounded-full text-xs ${activeTab === 'team' ? 'bg-purple-800 text-purple-200' : 'bg-slate-100 text-slate-600'}`}>
            {staffUsers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('events')}
          className={`px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer flex items-center gap-2 ${activeTab === 'events'
              ? 'bg-purple-900 text-white shadow-md'
              : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
            }`}
        >
          <TicketIcon className="w-4 h-4 flex-shrink-0" />
          <span>Event Portal Visibility</span>
          <span className={`px-2 py-0.5 rounded-full text-xs ${activeTab === 'events' ? 'bg-purple-800 text-purple-200' : 'bg-slate-100 text-slate-600'}`}>
            {uniquePrograms.length}
          </span>
        </button>
      </div>

      {/* TAB 1: TEAM MEMBERS & PLUG-AND-PLAY FEATURE TOGGLES */}
      {activeTab === 'team' && (
        <div className="space-y-6">
          {/* Controls Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-grow max-w-lg">
              <div className="relative w-full">
                <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search staff by name or mobile number..."
                  value={userSearchQuery}
                  onChange={e => setUserSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-purple-600 focus:outline-none"
                />
              </div>

              <select
                value={userRoleFilter}
                onChange={e => setUserRoleFilter(e.target.value as any)}
                className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-700 focus:bg-white focus:outline-none"
              >
                <option value="ALL">All Roles</option>
                <option value="STAFF">Karna (Gate / Scanner)</option>
                <option value="EVENT_ADMIN">Vidura (Event Admin)</option>
                <option value="SUPER_ADMIN">Krishna (Master)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="px-5 py-2.5 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>+ Add Team Member</span>
            </button>
          </div>

          {/* User Cards / Rows */}
          {loadingUsers ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-xs">
              <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm font-bold text-slate-600">Loading team members...</p>
            </div>
          ) : filteredStaffUsers.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-xs space-y-3">
              <div className="w-12 h-12 bg-purple-50 text-purple-700 rounded-2xl flex items-center justify-center mx-auto text-xl font-bold">
                <UsersIcon className="w-6 h-6 text-purple-700" />
              </div>
              <h3 className="text-base font-bold text-slate-800">No Team Members Found</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Add staff members by mobile number to grant them access to specific events and toggle their features.
              </p>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="mt-2 px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs rounded-xl shadow-sm cursor-pointer"
              >
                + Add First Staff Member
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredStaffUsers.map(user => {
                const assignedEventCount = user.assignedEvents?.includes('all')
                  ? 'All Events'
                  : (user.assignedEvents?.length || 0);

                return (
                  <div
                    key={user.id}
                    className={`bg-white border rounded-2xl p-5 sm:p-6 shadow-xs transition-all ${user.status === 'SUSPENDED'
                        ? 'border-slate-200 opacity-60 bg-slate-50/50'
                        : 'border-slate-200/80 hover:border-purple-300'
                      }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                      {/* Left: User Identity */}
                      <div className="space-y-3 w-full lg:w-auto lg:min-w-[240px]">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-900 font-extrabold flex items-center justify-center text-sm">
                            {user.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                              <span>{user.name}</span>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider ${user.role === 'SUPER_ADMIN'
                                    ? 'bg-purple-100 text-purple-800'
                                    : user.role === 'EVENT_ADMIN'
                                      ? 'bg-indigo-100 text-indigo-800'
                                      : 'bg-emerald-100 text-emerald-800'
                                  }`}
                              >
                                {user.role === 'SUPER_ADMIN' ? 'KRISHNA' : user.role === 'EVENT_ADMIN' ? 'VIDURA' : 'KARNA'}
                              </span>
                            </h3>
                            <p className="text-xs font-semibold text-slate-600 font-mono">
                              +91 {user.phone}
                            </p>
                          </div>
                        </div>

                        {/* Event Scope & Quick PIN badge */}
                        <div className="flex items-center gap-2 flex-wrap text-xs">
                          <span className="px-2.5 py-1 bg-slate-100 border border-slate-200 rounded-lg text-slate-700 font-bold flex items-center gap-1.5">
                            <TicketIcon className="w-3.5 h-3.5 text-slate-500" />
                            <span>{assignedEventCount === 'All Events' ? 'All Events' : `${assignedEventCount} Assigned Events`}</span>
                          </span>
                          {user.hasQuickPin && (
                            <span className="px-2.5 py-1 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 font-bold flex items-center gap-1.5">
                              <KeyIcon className="w-3.5 h-3.5 text-amber-600" />
                              <span>PIN Active</span>
                            </span>
                          )}
                          {user.passkeyCount ? (
                            <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 font-bold flex items-center gap-1.5">
                              <FingerprintIcon className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Biometrics Enabled</span>
                            </span>
                          ) : null}
                        </div>

                        {/* Assigned Event Slugs/IDs */}
                        {user.assignedEvents?.length > 0 && !user.assignedEvents.includes('all') && (
                          <div className="flex items-center gap-1.5 flex-wrap pt-1">
                            {user.assignedEvents.map(eventId => {
                              const prog = uniquePrograms.find(p => p.id === eventId || p.slug === eventId);
                              return (
                                <span
                                  key={eventId}
                                  className="text-[11px] px-2 py-0.5 bg-purple-50 text-purple-900 font-bold rounded-md border border-purple-200"
                                >
                                  {prog?.shortName || prog?.name || eventId}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Center: Plug & Play Feature Toggles Switchboard */}
                      <div className="flex-grow space-y-2 border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-6">
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
                          Plug & Play Feature Switchboard (Click to Turn On / Off)
                        </span>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 pt-1">
                          {ALL_FEATURES.map(feat => {
                            const isEnabled = Boolean(user.features?.[feat.key]);
                            const isLocking = togglingUserFeature === `${user.id}_${feat.key}`;
                            const IconComponent = feat.icon;

                            return (
                              <button
                                key={feat.key}
                                type="button"
                                disabled={isLocking || user.status === 'SUSPENDED'}
                                onClick={() => handleToggleUserFeature(user, feat.key)}
                                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[58px] ${isEnabled
                                    ? 'bg-purple-50/80 border-purple-300 text-purple-950 font-bold shadow-xs'
                                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-500 opacity-60'
                                  }`}
                                title={`Click to ${isEnabled ? 'turn OFF' : 'turn ON'} ${feat.label}`}
                              >
                                <div className="flex items-center justify-between w-full">
                                  <IconComponent className={`w-4 h-4 ${isEnabled ? 'text-purple-700' : 'text-slate-400'}`} />
                                  <span
                                    className={`w-2 h-2 rounded-full ${isEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                                      }`}
                                  />
                                </div>
                                <div className="space-y-0.5 mt-1">
                                  <span className="text-[11px] leading-tight block truncate">
                                    {feat.label}
                                  </span>
                                  <span
                                    className={`text-[9px] font-black uppercase tracking-wider block ${isEnabled ? 'text-emerald-700' : 'text-slate-400'
                                      }`}
                                  >
                                    {isLocking ? 'Updating...' : isEnabled ? 'ON' : 'OFF'}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Right: Actions */}
                      <div className="flex lg:flex-col items-center gap-2 min-w-[120px] justify-end pt-3 lg:pt-0">
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(user)}
                          className={`w-full px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${user.status === 'ACTIVE'
                              ? 'bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-800 border-slate-200 hover:border-amber-300'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                            }`}
                        >
                          {user.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(user)}
                          className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 transition-all cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EXISTING EVENT VISIBILITY SWITCHES (PRESERVED) */}
      {activeTab === 'events' && (
        <div className="space-y-6">
          {/* Event Filter & Search Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div className="relative flex-grow max-w-md">
                <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter events by name, city, venue, or date..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-purple-600 focus:outline-none"
                />
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${filterMode === 'all'
                      ? 'bg-purple-900 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                >
                  All ({uniquePrograms.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('staff')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${filterMode === 'staff'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                    }`}
                >
                  Staff Active ({staffAssignedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('admin')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${filterMode === 'admin'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200'
                    }`}
                >
                  Admin Active ({adminAssignedCount})
                </button>
              </div>
            </div>
          </div>

          {/* Events List */}
          <div className="space-y-4">
            {filteredPrograms.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-xs">
                <p className="text-sm font-bold text-slate-600">No events matched the selected filter.</p>
              </div>
            ) : (
              filteredPrograms.map((program) => {
                const staffActive = isStaffAssigned(program);
                const adminActive = isAdminAssigned(program);
                const isUpdatingStaff = updatingStaffEventId === program.id;
                const isUpdatingAdmin = updatingAdminEventId === program.id;

                return (
                  <div
                    key={program.id}
                    className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs hover:border-purple-300 transition-all"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-mono font-bold px-2 py-0.5 bg-slate-100 border border-slate-200 rounded-md text-slate-700">
                            {program.id}
                          </span>
                          <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                            {program.city}
                          </span>
                        </div>
                        <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                          {program.name}
                        </h2>
                        <div className="flex items-center gap-4 text-xs text-slate-600 font-semibold flex-wrap">
                          <span className="flex items-center gap-1.5">
                            <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
                            <span>{formatToDDMMYYYY(program.date)} ({program.time || '8:30 PM'})</span>
                          </span>
                          <span className="flex items-center gap-1.5">
                            <MapPinIcon className="w-3.5 h-3.5 text-slate-400" />
                            <span className="truncate max-w-xs">{program.venue}</span>
                          </span>
                        </div>
                      </div>

                      {/* Right: Portal Visibility Toggle Controls */}
                      <div className="flex items-center gap-3 flex-wrap">
                        {staffActive && (
                          <Link
                            href={`/0703/karna?eventId=${encodeURIComponent(String(program.id || ''))}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer min-h-[38px]"
                          >
                            <span>Staff View</span>
                            <span className="text-slate-400">↗</span>
                          </Link>
                        )}

                        <button
                          type="button"
                          disabled={isUpdatingStaff}
                          onClick={() => handleToggleStaffVisibility(program)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer min-h-[38px] shadow-xs ${staffActive
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-white hover:bg-slate-100 border border-slate-300 text-slate-700'
                            }`}
                        >
                          {isUpdatingStaff ? (
                            <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <span className={`w-2 h-2 rounded-full ${staffActive ? 'bg-white' : 'bg-slate-400'}`} />
                          )}
                          <span>{staffActive ? 'Staff: Assigned' : 'Staff: Enable'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isUpdatingAdmin}
                          onClick={() => handleToggleAdminVisibility(program)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer min-h-[38px] shadow-xs ${adminActive
                              ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                              : 'bg-white hover:bg-amber-50 border border-amber-300 text-amber-800'
                            }`}
                        >
                          {isUpdatingAdmin ? (
                            <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <span className={`w-2 h-2 rounded-full ${adminActive ? 'bg-white' : 'bg-amber-500'}`} />
                          )}
                          <span>{adminActive ? 'Admin: Active' : 'Admin: Hidden'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* CREATE TEAM MEMBER MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl p-4 sm:p-8 max-w-xl w-full shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900">Add Team Member</h3>
                <p className="text-xs text-slate-500">Create an individual account with assigned events and feature controls.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Amit Patel"
                  value={newUserName}
                  onChange={e => setNewUserName(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-purple-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Mobile Number (10 digits) *</label>
                  <input
                    type="tel"
                    required
                    placeholder="9876543210"
                    maxLength={10}
                    value={newUserPhone}
                    onChange={e => setNewUserPhone(e.target.value.replace(/\D/g, ''))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-900 focus:bg-white focus:border-purple-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Email Address (Google & Email OTP Login)</label>
                  <input
                    type="email"
                    placeholder="e.g. member@gmail.com"
                    value={newUserEmail}
                    onChange={e => setNewUserEmail(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-purple-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Role *</label>
                <select
                  value={newUserRole}
                  onChange={e => setNewUserRole(e.target.value as any)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:bg-white focus:outline-none"
                >
                  <option value="STAFF">Karna (Door / Gate Check-in)</option>
                  <option value="EVENT_ADMIN">Vidura (Event Administrator)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Assign Events (Leave empty for All Events)</label>
                <div className="max-h-36 overflow-y-auto p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  {uniquePrograms.map(p => {
                    const isChecked = newUserEvents.includes(p.id);
                    return (
                      <label key={p.id} className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={e => {
                            if (e.target.checked) {
                              setNewUserEvents(prev => [...prev, p.id]);
                            } else {
                              setNewUserEvents(prev => prev.filter(id => id !== p.id));
                            }
                          }}
                          className="w-4 h-4 text-purple-600 rounded border-slate-300"
                        />
                        <span className="font-semibold truncate">{p.name} ({p.city})</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Initial Feature Permissions</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALL_FEATURES.map(f => {
                    const IconComp = f.icon;
                    return (
                      <label key={f.key} className="flex items-center gap-2 p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(newUserFeatures[f.key])}
                          onChange={e => setNewUserFeatures(prev => ({ ...prev, [f.key]: e.target.checked }))}
                          className="w-3.5 h-3.5 text-purple-600 rounded"
                        />
                        <IconComp className="w-3.5 h-3.5 text-purple-700 flex-shrink-0" />
                        <span>{f.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="px-6 py-2.5 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs rounded-xl shadow-md disabled:opacity-50"
                >
                  {creatingUser ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
