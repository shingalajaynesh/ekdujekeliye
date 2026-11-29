'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FeatureCatalogItem,
  LoginMethodCatalogItem,
  StaffUserItem,
  staffUsersApi
} from '../../../services/admin/staffUsersApi';
import { useAdmin } from '../../admin/context/AdminContext';
import {
  ShieldCheckIcon,
  UserPlusIcon,
  RefreshCwIcon,
  SearchIcon,
  ExternalLinkIcon,
  CalendarIcon,
  SparklesIcon,
  ActivityIcon,
  UsersIcon
} from '../../../components/Icons';
import { StaffUserCard } from './components/StaffUserCard';
import { StaffUserFormModal } from './components/StaffUserFormModal';
import { AccessTimingModal } from './components/AccessTimingModal';
import { GlobalFeatureSwitchboard } from './components/GlobalFeatureSwitchboard';
import { UserActivityLogDrawer } from './components/UserActivityLogDrawer';
import { EventPortalVisibilityPanel } from './components/EventPortalVisibilityPanel';
import toast from 'react-hot-toast';

type ActiveTab = 'team' | 'events' | 'global_flags' | 'audit_logs';
type RoleFilter = 'ALL' | 'STAFF' | 'EVENT_ADMIN' | 'SUPER_ADMIN';

export const StaffManagementPage: React.FC = () => {
  const { programs, refreshPrograms } = useAdmin();

  const [activeTab, setActiveTab] = useState<ActiveTab>('team');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [users, setUsers] = useState<StaffUserItem[]>([]);
  const [featureCatalog, setFeatureCatalog] = useState<FeatureCatalogItem[]>([]);
  const [loginMethods, setLoginMethods] = useState<LoginMethodCatalogItem[]>([]);
  const [globalFeatureFlags, setGlobalFeatureFlags] = useState<Record<string, boolean>>({});
  const [roleFeatureTemplates, setRoleFeatureTemplates] = useState<
    Record<string, Record<string, boolean>>
  >({});
  const [customFeatureDefinitions, setCustomFeatureDefinitions] = useState<FeatureCatalogItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  // Modal & Drawer state
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<StaffUserItem | null>(null);
  const [timingUser, setTimingUser] = useState<StaffUserItem | null>(null);
  const [logDrawerUser, setLogDrawerUser] = useState<StaffUserItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await staffUsersApi.getStaffUsers();
      setUsers(res.users || []);
      setFeatureCatalog(res.featureCatalog || []);
      setLoginMethods(res.loginMethods || []);
      setGlobalFeatureFlags(res.globalFeatureFlags || {});
      setRoleFeatureTemplates(res.roleFeatureTemplates || {});
      setCustomFeatureDefinitions(res.customFeatureDefinitions || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load team access control data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleFeature = async (
    userId: string,
    featureKey: string,
    enabled: boolean,
    options?: { expiresInMinutes?: number; clearExpiry?: boolean }
  ) => {
    setTogglingKey(`${userId}:${featureKey}`);
    try {
      const res = await staffUsersApi.toggleFeature(userId, featureKey, enabled, options);
      toast.success(res.message || 'Feature access updated');
      await loadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update feature permission');
    } finally {
      setTogglingKey(null);
    }
  };

  const handleToggleStatus = async (user: StaffUserItem) => {
    const nextStatus = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const tid = toast.loading(
      `${nextStatus === 'SUSPENDED' ? 'Suspending' : 'Reactivating'} ${user.name}...`
    );
    try {
      const res = await staffUsersApi.updateStatus(user.id, nextStatus);
      toast.success(res.message || `Account marked ${nextStatus}`, { id: tid });
      await loadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to change account status', { id: tid });
    }
  };

  const handleRevokeSessions = async (user: StaffUserItem) => {
    if (
      !window.confirm(
        `Force-logout all active sessions for ${user.name}? They will need to authenticate again immediately.`
      )
    ) {
      return;
    }
    const tid = toast.loading(`Revoking active sessions for ${user.name}...`);
    try {
      const res = await staffUsersApi.revokeSessions(user.id);
      toast.success(res.message || 'All active sessions invalidated.', { id: tid });
      await loadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to revoke sessions', { id: tid });
    }
  };

  const handleDeleteUser = async (user: StaffUserItem) => {
    if (
      !window.confirm(
        `Delete ${user.name} (${user.phone}) from team access? Existing audit logs for their past actions are preserved.`
      )
    ) {
      return;
    }
    const tid = toast.loading(`Deleting ${user.name}...`);
    try {
      const res = await staffUsersApi.deleteStaffUser(user.id);
      toast.success(res.message || 'Team member removed.', { id: tid });
      await loadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove team member', { id: tid });
    }
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.notes || '').toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, searchQuery]);

  const superAdminCount = users.filter((u) => u.role === 'SUPER_ADMIN').length;
  const karnaCount = users.filter((u) => u.role === 'STAFF').length;
  const viduraCount = users.filter((u) => u.role === 'EVENT_ADMIN').length;
  const tempCount = users.filter((u) => u.accessMode === 'TEMPORARY').length;

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-xs font-bold">
              <ShieldCheckIcon className="w-4 h-4" />
              Karna &amp; Vidura Access Control | કર્ણ અને વિદુર નિયંત્રણ
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Team Accounts, Dynamic Feature Switchboard &amp; Everything Audit Trail
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl">
              Edit accounts, configure login methods &amp; assigned events, schedule temporary timed access,
              plug features ON/OFF dynamically in production, and inspect every user&apos;s micro-activity log.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/0703/karna"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold inline-flex items-center gap-1.5"
            >
              Karna Portal
              <ExternalLinkIcon className="w-3.5 h-3.5" />
            </a>
            <a
              href="/0703/vidura"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3 py-2 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold inline-flex items-center gap-1.5"
            >
              Vidura Portal
              <ExternalLinkIcon className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCwIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingUser(null);
                setFormModalOpen(true);
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              <UserPlusIcon className="w-4 h-4" />
              Add Team Member
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'team'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <UsersIcon className="w-4 h-4" />
            Team Members &amp; Switchboard
            <span
              className={`px-2 py-0.5 rounded-full text-xs ${
                activeTab === 'team' ? 'bg-purple-900 text-purple-100' : 'bg-white text-slate-700'
              }`}
            >
              {users.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('global_flags')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'global_flags'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <SparklesIcon className="w-4 h-4" />
            Production Feature Flags
            <span
              className={`px-2 py-0.5 rounded-full text-xs ${
                activeTab === 'global_flags' ? 'bg-purple-900 text-purple-100' : 'bg-white text-slate-700'
              }`}
            >
              {featureCatalog.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('audit_logs')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'audit_logs'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ActivityIcon className="w-4 h-4" />
            User Micro-Activity Logs
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'events'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <CalendarIcon className="w-4 h-4" />
            Event Portal Visibility
            <span
              className={`px-2 py-0.5 rounded-full text-xs ${
                activeTab === 'events' ? 'bg-purple-900 text-purple-100' : 'bg-white text-slate-700'
              }`}
            >
              {programs.length}
            </span>
          </button>
        </div>
      </div>

      {/* Tab 1: Team Members & Per-User Switchboard */}
      {activeTab === 'team' && (
        <div className="space-y-4">
          {/* Quick Summary & Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'ALL' as RoleFilter, label: `All Roles (${users.length})` },
                { key: 'STAFF' as RoleFilter, label: `Karna • Scanner (${karnaCount})` },
                { key: 'EVENT_ADMIN' as RoleFilter, label: `Vidura • Admin (${viduraCount})` },
                { key: 'SUPER_ADMIN' as RoleFilter, label: `Krishna • Master (${superAdminCount})` }
              ].map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setRoleFilter(pill.key)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    roleFilter === pill.key
                      ? 'bg-purple-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
              {tempCount > 0 && (
                <span className="px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                  {tempCount} Temporary Timed Account{tempCount > 1 ? 's' : ''}
                </span>
              )}
            </div>

            <div className="relative w-full lg:w-72">
              <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, phone, or email..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-[#FAF9F6] text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          {loading && users.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Loading team accounts and dynamic feature configuration...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-700">No team accounts match your filter.</p>
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setFormModalOpen(true);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-purple-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <UserPlusIcon className="w-4 h-4" />
                Add First Team Member
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredUsers.map((user) => (
                <StaffUserCard
                  key={user.id}
                  user={user}
                  programs={programs}
                  featureCatalog={featureCatalog}
                  loginMethods={loginMethods}
                  globalFeatureFlags={globalFeatureFlags}
                  togglingKey={togglingKey}
                  onToggleFeature={handleToggleFeature}
                  onEventsUpdated={loadData}
                  onEdit={(u) => {
                    setEditingUser(u);
                    setFormModalOpen(true);
                  }}
                  onOpenTiming={(u) => setTimingUser(u)}
                  onOpenLogs={(u) => setLogDrawerUser(u)}
                  onRevokeSessions={handleRevokeSessions}
                  onToggleStatus={handleToggleStatus}
                  onDelete={handleDeleteUser}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Global Production Switchboard */}
      {activeTab === 'global_flags' && (
        <GlobalFeatureSwitchboard
          featureCatalog={featureCatalog}
          globalFeatureFlags={globalFeatureFlags}
          roleFeatureTemplates={roleFeatureTemplates}
          customFeatureDefinitions={customFeatureDefinitions}
          onUpdated={loadData}
        />
      )}

      {/* Tab 3: Embedded Full-Team Everything Audit Log */}
      {activeTab === 'audit_logs' && (
        <UserActivityLogDrawer mode="embedded" users={users} programs={programs} />
      )}

      {/* Tab 4: Event Portal Visibility */}
      {activeTab === 'events' && (
        <EventPortalVisibilityPanel programs={programs} refreshPrograms={refreshPrograms} />
      )}

      {/* Create / Edit Modal */}
      <StaffUserFormModal
        isOpen={formModalOpen}
        editingUser={editingUser}
        programs={programs}
        featureCatalog={featureCatalog}
        loginMethods={loginMethods}
        globalFeatureFlags={globalFeatureFlags}
        onClose={() => {
          setFormModalOpen(false);
          setEditingUser(null);
        }}
        onSaved={loadData}
      />

      {/* Temporary Access Timing Modal */}
      <AccessTimingModal
        user={timingUser}
        onClose={() => setTimingUser(null)}
        onUpdated={loadData}
      />

      {/* Single-User Scoped Activity Log Drawer */}
      <UserActivityLogDrawer
        mode="drawer"
        isOpen={Boolean(logDrawerUser)}
        selectedUser={logDrawerUser}
        users={users}
        programs={programs}
        onClose={() => setLogDrawerUser(null)}
      />
    </div>
  );
};
