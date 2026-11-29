'use client';

import React, { useState, useMemo } from 'react';
import {
  FeatureCatalogItem,
  LoginMethodCatalogItem,
  StaffUserItem,
  staffUsersApi
} from '../../../../services/admin/staffUsersApi';
import { Program } from '../../../../types/event';
import {
  PencilIcon,
  CalendarIcon,
  ClockIcon,
  ActivityIcon,
  KeyIcon,
  BanIcon,
  CheckCircleIcon,
  Trash2Icon,
  MapPinIcon,
  ShieldCheckIcon,
  SearchIcon,
  XIcon,
  ChevronDownIcon
} from '../../../../components/Icons';
import { getFeatureIcon, formatIstDateTime, formatRemainingDuration } from './featureIcons';
import toast from 'react-hot-toast';

interface StaffUserCardProps {
  user: StaffUserItem;
  programs: Program[];
  featureCatalog: FeatureCatalogItem[];
  loginMethods: LoginMethodCatalogItem[];
  globalFeatureFlags: Record<string, boolean>;
  togglingKey: string | null;
  onToggleFeature: (
    userId: string,
    featureKey: string,
    enabled: boolean,
    options?: { expiresInMinutes?: number; clearExpiry?: boolean }
  ) => Promise<void>;
  onEventsUpdated: () => Promise<void> | void;
  onEdit: (user: StaffUserItem) => void;
  onOpenTiming: (user: StaffUserItem) => void;
  onOpenLogs: (user: StaffUserItem) => void;
  onRevokeSessions: (user: StaffUserItem) => void;
  onToggleStatus: (user: StaffUserItem) => void;
  onDelete: (user: StaffUserItem) => void;
}

const TEMP_FEATURE_PRESETS = [
  { label: '30m', minutes: 30 },
  { label: '1h', minutes: 60 },
  { label: '2h', minutes: 120 },
  { label: '6h', minutes: 360 },
  { label: '24h', minutes: 1440 }
];

export const StaffUserCard: React.FC<StaffUserCardProps> = ({
  user,
  programs,
  featureCatalog,
  loginMethods,
  globalFeatureFlags,
  togglingKey,
  onToggleFeature,
  onEventsUpdated,
  onEdit,
  onOpenTiming,
  onOpenLogs,
  onRevokeSessions,
  onToggleStatus,
  onDelete
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [featureSearch, setFeatureSearch] = useState('');
  const [timerMenuFeature, setTimerMenuFeature] = useState<string | null>(null);

  // Inline event assignment state
  const [editingEvents, setEditingEvents] = useState(false);
  const [draftEventMode, setDraftEventMode] = useState<'ALL' | 'SELECTED'>('SELECTED');
  const [draftEvents, setDraftEvents] = useState<string[]>([]);
  const [eventSearch, setEventSearch] = useState('');
  const [savingEvents, setSavingEvents] = useState(false);

  const isMasterSuper = user.role === 'SUPER_ADMIN';
  const isSuspended = !isMasterSuper && user.status === 'SUSPENDED';
  const effectiveMap = user.effectiveFeatures || user.features || {};
  const activeTempMap = isMasterSuper ? {} : (user.activeTempFeatures || {});

  const categories = useMemo(() => {
    const seen = new Set<string>();
    featureCatalog.forEach((f) => seen.add(f.category || 'Operations'));
    return ['ALL', ...Array.from(seen)];
  }, [featureCatalog]);

  const filteredCatalog = useMemo(() => {
    const q = featureSearch.trim().toLowerCase();
    return featureCatalog.filter((item) => {
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        (item.gujaratiLabel || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)
      );
    });
  }, [featureCatalog, selectedCategory, featureSearch]);

  const programTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    programs.forEach((p) => {
      const id = String(p.id || p._id || '');
      if (id) map.set(id, p.name || id);
    });
    return map;
  }, [programs]);

  const startEditingEvents = () => {
    const isAll = user.eventAccessMode === 'ALL' || user.assignedEvents?.includes('all');
    setDraftEventMode(isAll ? 'ALL' : 'SELECTED');
    setDraftEvents(
      Array.isArray(user.assignedEvents)
        ? user.assignedEvents.filter((id) => id !== 'all')
        : []
    );
    setEventSearch('');
    setEditingEvents(true);
  };

  const toggleDraftEvent = (eventId: string) => {
    setDraftEvents((prev) =>
      prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId]
    );
  };

  const saveAssignedEvents = async () => {
    setSavingEvents(true);
    const tid = toast.loading(`Updating assigned events for ${user.name}...`);
    try {
      await staffUsersApi.updateAssignedEvents(user.id, {
        eventAccessMode: draftEventMode,
        assignedEvents: draftEventMode === 'ALL' ? ['all'] : draftEvents
      });
      toast.success('Event scope saved & enforced immediately.', { id: tid });
      setEditingEvents(false);
      await onEventsUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update event assignments', { id: tid });
    } finally {
      setSavingEvents(false);
    }
  };

  const renderRoleBadge = () => {
    if (isMasterSuper) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-purple-100 text-purple-900 border border-purple-300">
          Krishna • Master Super Admin
        </span>
      );
    }
    if (user.role === 'EVENT_ADMIN') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-teal-50 text-teal-800 border border-teal-200">
          Vidura • Event Admin
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-800 border border-indigo-200">
        Karna • Gate Scanner
      </span>
    );
  };

  const renderWindowBadge = () => {
    if (isMasterSuper || user.accessMode !== 'TEMPORARY') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
          <ClockIcon className="w-3 h-3" />
          Permanent Access
        </span>
      );
    }

    const ws = user.windowStatus;
    if (ws && !ws.allowed && (ws.reason === 'ACCESS_NOT_YET_ACTIVE' || ws.reason === 'ACCESS_NOT_STARTED')) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
          <ClockIcon className="w-3 h-3" />
          Scheduled: {formatIstDateTime(user.accessStartsAt)}
        </span>
      );
    }

    if (ws && !ws.allowed && ws.reason === 'ACCESS_EXPIRED') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
          <ClockIcon className="w-3 h-3" />
          Temp Access Expired
        </span>
      );
    }

    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-300"
        title={`Expires at ${formatIstDateTime(user.accessExpiresAt)}`}
      >
        <ClockIcon className="w-3 h-3" />
        Temp: {user.accessExpiresAt ? formatRemainingDuration(user.accessExpiresAt) : 'Active'}
      </span>
    );
  };

  const filteredModalPrograms = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    if (!q) return programs;
    return programs.filter(
      (p) =>
        (p.name || '').toLowerCase().includes(q) ||
        String(p.id || p._id || '').toLowerCase().includes(q) ||
        (p.venue || '').toLowerCase().includes(q)
    );
  }, [programs, eventSearch]);

  const isAllEvents = isMasterSuper || user.eventAccessMode === 'ALL' || user.assignedEvents?.includes('all');
  const activeFeatureCount = isMasterSuper
    ? featureCatalog.length
    : Object.values(effectiveMap).filter(Boolean).length;
  const eventScopeSummary = isAllEvents
    ? 'All Events'
    : `${user.assignedEvents?.length || 0} Event${(user.assignedEvents?.length || 0) === 1 ? '' : 's'}`;

  return (
    <div
      className={`bg-white rounded-2xl border transition-all shadow-sm overflow-hidden ${
        isSuspended
          ? 'border-rose-200 bg-rose-50/20'
          : !isMasterSuper && user.accessMode === 'TEMPORARY' && user.windowStatus && !user.windowStatus.allowed
          ? 'border-amber-300'
          : isMasterSuper
          ? 'border-purple-300 ring-1 ring-purple-100'
          : 'border-slate-200 hover:border-purple-300'
      }`}
    >
      {/* Compact Clickable User Summary Row */}
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className={`w-full text-left p-4 sm:p-5 flex items-center justify-between gap-3 transition-colors hover:bg-slate-50/70 ${
          isExpanded ? 'border-b border-slate-100' : ''
        }`}
      >
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 font-bold text-base shadow-sm ${
              isMasterSuper
                ? 'bg-purple-700 text-white'
                : isSuspended
                ? 'bg-rose-100 text-rose-700'
                : user.role === 'EVENT_ADMIN'
                ? 'bg-teal-100 text-teal-800'
                : 'bg-indigo-100 text-indigo-800'
            }`}
          >
            {(user.name || 'U').trim().slice(0, 2).toUpperCase()}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">{user.name}</h3>
              {renderRoleBadge()}
              {isSuspended ? (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                  SUSPENDED
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ACTIVE
                </span>
              )}
              {renderWindowBadge()}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span className="font-mono font-semibold text-slate-800">{user.phone}</span>
              <span className="text-slate-400">•</span>
              <span className="font-semibold text-purple-700">
                {activeFeatureCount}/{featureCatalog.length} Features
              </span>
              <span className="text-slate-400">•</span>
              <span className="text-slate-600">{eventScopeSummary}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-block text-xs font-semibold text-purple-700">
            {isExpanded ? 'Hide' : 'Edit & Features'}
          </span>
          <span
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
              isExpanded
                ? 'bg-purple-50 border-purple-200 text-purple-700'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <ChevronDownIcon
              className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
            />
          </span>
        </div>
      </button>

      {/* Expandable User Details, Actions, Events & Feature Switchboard */}
      {isExpanded && (
        <>
          {/* Extended Identity & Action Toolbar */}
          <div className="px-4 sm:px-5 py-3.5 bg-slate-50/50 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                {user.email && <span className="truncate max-w-[260px]">{user.email}</span>}
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <ShieldCheckIcon className="w-3.5 h-3.5 text-purple-600" />
                  PIN: {user.hasQuickPin ? 'Set' : 'No'} • Biometrics: {user.passkeyCount || 0} • Session v{user.tokenVersion ?? 1}
                </span>
              </div>

              {(user.lastLoginAt || user.lastActiveAt || user.lastLoginLocation) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                  {user.lastLoginAt && <span>Last Login: {formatIstDateTime(user.lastLoginAt)}</span>}
                  {user.lastActiveAt && <span>Last Active: {formatIstDateTime(user.lastActiveAt)}</span>}
                  {(user.lastLoginLocation || user.lastLoginIp) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPinIcon className="w-3 h-3 text-slate-400" />
                      {[user.lastLoginLocation, user.lastLoginIp].filter(Boolean).join(' • ')}
                    </span>
                  )}
                </div>
              )}

              {user.accessMode === 'TEMPORARY' && (user.accessStartsAt || user.accessExpiresAt) && (
                <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 inline-flex flex-wrap items-center gap-2">
                  <span className="font-semibold">
                    Window (IST): {user.accessStartsAt ? formatIstDateTime(user.accessStartsAt) : 'Immediate'} →{' '}
                    {user.accessExpiresAt ? formatIstDateTime(user.accessExpiresAt) : 'No end'}
                  </span>
                  {user.accessExpiryNote && <span className="text-amber-700">({user.accessExpiryNote})</span>}
                </div>
              )}

              {user.notes && <p className="text-xs text-slate-500 italic">Note: {user.notes}</p>}
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(user)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-purple-50 hover:border-purple-300 text-slate-700 hover:text-purple-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <PencilIcon className="w-3.5 h-3.5" />
            {isMasterSuper ? 'Edit Profile' : 'Edit'}
          </button>

          {!isMasterSuper && (
            <>
              <button
                type="button"
                onClick={startEditingEvents}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-700 hover:text-blue-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                Events
              </button>

              <button
                type="button"
                onClick={() => onOpenTiming(user)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-300 text-slate-700 hover:text-amber-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <ClockIcon className="w-3.5 h-3.5" />
                Timing
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onOpenLogs(user)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <ActivityIcon className="w-3.5 h-3.5" />
            Activity Logs
          </button>

          {!isMasterSuper && (
            <>
              <button
                type="button"
                onClick={() => onRevokeSessions(user)}
                title="Force-logout all active sessions for this user"
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <KeyIcon className="w-3.5 h-3.5" />
                Force Logout
              </button>

              <button
                type="button"
                onClick={() => onToggleStatus(user)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  isSuspended
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                {isSuspended ? <CheckCircleIcon className="w-3.5 h-3.5" /> : <BanIcon className="w-3.5 h-3.5" />}
                {isSuspended ? 'Activate' : 'Suspend'}
              </button>

              <button
                type="button"
                onClick={() => onDelete(user)}
                title="Delete team member"
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center justify-center transition-colors"
              >
                <Trash2Icon className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Login Methods & Assigned Events Summary */}
      <div className="px-4 sm:px-5 py-3 bg-[#FAF9F6] border-b border-slate-100 grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Login Policy Pills */}
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            Allowed Login Methods {isMasterSuper ? '• Always Enabled (Locked)' : ''}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {loginMethods.map((method) => {
              const allowed = isMasterSuper
                ? true
                : user.allowedLoginMethods
                ? user.allowedLoginMethods[method.key] !== false
                : true;
              return (
                <span
                  key={method.key}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                    allowed
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                  }`}
                >
                  {method.label}
                </span>
              );
            })}
          </div>
        </div>

        {/* Event Assignment Scope */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Assigned Event Scope
            </p>
            {!isMasterSuper && !editingEvents && (
              <button
                type="button"
                onClick={startEditingEvents}
                className="text-[11px] font-semibold text-purple-700 hover:text-purple-900 underline"
              >
                Change Events
              </button>
            )}
          </div>
          {isAllEvents ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <CheckCircleIcon className="w-3.5 h-3.5" />
              {isMasterSuper ? 'All Events (Master Global Scope • Locked)' : 'All Events (Unrestricted Scope)'}
            </span>
          ) : user.assignedEvents && user.assignedEvents.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {user.assignedEvents.map((evId) => (
                <span
                  key={evId}
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200"
                >
                  {programTitleMap.get(evId) || evId}
                </span>
              ))}
            </div>
          ) : (
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              No Events Selected (0 Assigned)
            </span>
          )}
        </div>
      </div>

      {/* Inline Event Assignment Editor */}
      {!isMasterSuper && editingEvents && (
        <div className="p-4 sm:p-5 bg-blue-50/40 border-b border-blue-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900">Assign Events for {user.name}</h4>
            <button
              type="button"
              onClick={() => setEditingEvents(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-white"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDraftEventMode('ALL')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                draftEventMode === 'ALL'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
              }`}
            >
              All Events (Future + Existing)
            </button>
            <button
              type="button"
              onClick={() => setDraftEventMode('SELECTED')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                draftEventMode === 'SELECTED'
                  ? 'bg-purple-700 text-white border-purple-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-purple-300'
              }`}
            >
              Specific Selected Events ({draftEvents.length})
            </button>
          </div>

          {draftEventMode === 'SELECTED' && (
            <div className="space-y-2">
              <div className="relative">
                <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={eventSearch}
                  onChange={(e) => setEventSearch(e.target.value)}
                  placeholder="Search events by name, venue or ID..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="max-h-52 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-2 bg-white rounded-xl border border-slate-200">
                {filteredModalPrograms.map((prog) => {
                  const id = String(prog.id || prog._id || '');
                  const checked = draftEvents.includes(id);
                  return (
                    <label
                      key={id}
                      className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer text-xs transition-colors ${
                        checked
                          ? 'bg-purple-50 border-purple-300 text-purple-900'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDraftEvent(id)}
                        className="mt-0.5 rounded text-purple-700 focus:ring-purple-600"
                      />
                      <span className="font-semibold leading-snug">{prog.name || id}</span>
                    </label>
                  );
                })}
                {filteredModalPrograms.length === 0 && (
                  <p className="text-xs text-slate-500 p-2 col-span-full">No matching events found.</p>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingEvents(false)}
              disabled={savingEvents}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveAssignedEvents}
              disabled={savingEvents}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold disabled:opacity-50"
            >
              {savingEvents ? 'Saving...' : 'Save Assigned Events'}
            </button>
          </div>
        </div>
      )}

      {/* Plug & Play Feature Switchboard */}
      <div className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Plug &amp; Play Feature Switchboard ({isMasterSuper ? featureCatalog.length : Object.values(effectiveMap).filter(Boolean).length}/
              {featureCatalog.length} Active)
            </p>
            <p className="text-[11px] text-slate-500">
              {isMasterSuper
                ? 'Krishna Master Account: all modules and actions are permanently active and protected from being turned OFF.'
                : 'Toggle permanently or click the clock icon to grant temporary timed access to any module or micro-action.'}
            </p>
          </div>

          <div className="relative w-full sm:w-56">
            <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={featureSearch}
              onChange={(e) => setFeatureSearch(e.target.value)}
              placeholder="Filter features..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                selectedCategory === cat
                  ? 'bg-purple-700 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat === 'ALL' ? 'All Features' : cat}
            </button>
          ))}
        </div>

        {/* Switch Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {filteredCatalog.map((item) => {
            const globalEnabled = isMasterSuper ? true : globalFeatureFlags[item.key] !== false;
            const isOn = isMasterSuper ? true : Boolean(effectiveMap[item.key]);
            const rawUserOn = user.features ? user.features[item.key] : undefined;
            const tempExpiresIso = activeTempMap[item.key];
            const isToggling = togglingKey === `${user.id}:${item.key}`;
            const IconComponent = getFeatureIcon(item.icon);
            const showTimerMenu = !isMasterSuper && timerMenuFeature === item.key;

            return (
              <div
                key={item.key}
                className={`relative rounded-xl border p-3 transition-all flex flex-col justify-between gap-2 ${
                  !globalEnabled
                    ? 'bg-slate-100/80 border-slate-200 opacity-75'
                    : isOn
                    ? 'bg-emerald-50/50 border-emerald-200'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <div
                      className={`p-1.5 rounded-lg shrink-0 ${
                        isOn && globalEnabled
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <IconComponent className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 leading-tight truncate" title={item.label}>
                        {item.label}
                      </p>
                      <div className="flex flex-wrap items-center gap-1 mt-0.5">
                        <span className="text-[10px] text-slate-500">{item.category}</span>
                        {item.kind === 'action' && (
                          <span className="px-1.5 py-0 rounded bg-purple-100 text-purple-800 text-[9px] font-bold uppercase">
                            Action
                          </span>
                        )}
                        {!globalEnabled && (
                          <span className="px-1.5 py-0 rounded bg-rose-100 text-rose-700 text-[9px] font-bold uppercase">
                            Global OFF
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {tempExpiresIso && (
                  <div className="flex items-center justify-between gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-800">
                    <span className="inline-flex items-center gap-1">
                      <ClockIcon className="w-3 h-3" />
                      {formatRemainingDuration(tempExpiresIso)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleFeature(user.id, item.key, true, { clearExpiry: true })}
                      className="text-amber-900 underline hover:no-underline"
                      title="Make permanent"
                    >
                      Permanent
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-100/80">
                  {isMasterSuper ? (
                    <span className="flex-1 min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-50 text-purple-800 border border-purple-200 inline-flex items-center justify-center gap-1">
                      <ShieldCheckIcon className="w-3.5 h-3.5" />
                      Always ON (Locked)
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isToggling || !globalEnabled}
                        onClick={() =>
                          onToggleFeature(user.id, item.key, !(rawUserOn ?? isOn), { clearExpiry: true })
                        }
                        className={`flex-1 min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors disabled:opacity-50 ${
                          !globalEnabled
                            ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                            : isOn
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {isToggling ? '...' : !globalEnabled ? 'Disabled Globally' : isOn ? 'ON' : 'OFF'}
                      </button>

                      {globalEnabled && (
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => setTimerMenuFeature(showTimerMenu ? null : item.key)}
                          title="Grant temporary timed access for this feature"
                          className={`min-h-[34px] px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                            tempExpiresIso || showTimerMenu
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-600'
                          }`}
                        >
                          <ClockIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Quick Temporary Timer Popover */}
                {showTimerMenu && (
                  <div className="mt-1 p-2 rounded-lg bg-amber-50 border border-amber-200 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-amber-900">Temp Enable For:</span>
                      <button
                        type="button"
                        onClick={() => setTimerMenuFeature(null)}
                        className="text-amber-700 hover:text-amber-900"
                      >
                        <XIcon className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {TEMP_FEATURE_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={async () => {
                            setTimerMenuFeature(null);
                            await onToggleFeature(user.id, item.key, true, { expiresInMinutes: p.minutes });
                          }}
                          className="px-2 py-1 rounded bg-white hover:bg-amber-100 border border-amber-300 text-[10px] font-bold text-amber-900"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
        </>
      )}
    </div>
  );
};
