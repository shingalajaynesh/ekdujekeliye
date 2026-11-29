'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { auditApi, AuditLogEntry, AuditLogsSummary } from '../../../../services/admin/auditApi';
import { StaffUserItem } from '../../../../services/admin/staffUsersApi';
import { Program } from '../../../../types/event';
import {
  ActivityIcon,
  DownloadIcon,
  RefreshCwIcon,
  SearchIcon,
  XIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  ShieldCheckIcon
} from '../../../../components/Icons';
import { formatIstDateTime } from './featureIcons';
import toast from 'react-hot-toast';

interface UserActivityLogDrawerProps {
  mode: 'drawer' | 'embedded';
  isOpen?: boolean;
  selectedUser?: StaffUserItem | null;
  users: StaffUserItem[];
  programs: Program[];
  onClose?: () => void;
}

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'EXPORT', label: 'Exports (CSV / PDF / ZIP)' },
  { value: 'REGISTRATION', label: 'Registrations' },
  { value: 'PASS', label: 'VIP Passes & Entry' },
  { value: 'WHATSAPP', label: 'WhatsApp Messages' },
  { value: 'BOOK_ORDER', label: 'Book Orders' },
  { value: 'SCANNER', label: 'Gate Scanner' },
  { value: 'FINANCE', label: 'Finance & Payouts' },
  { value: 'TEAM_ACCESS', label: 'Team & Access Changes' },
  { value: 'AUTH', label: 'Logins, PIN & Biometrics' },
  { value: 'SETTINGS', label: 'System & Config' },
  { value: 'GENERAL', label: 'Other Actions' }
];

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Outcomes' },
  { value: 'SUCCESS', label: 'Success Only' },
  { value: 'DENIED', label: 'Access Denied (403)' },
  { value: 'FAILED', label: 'Failed / Errors' }
];

const DEFAULT_SUMMARY: AuditLogsSummary = {
  totalActions: 0,
  exportsCount: 0,
  registrationsCount: 0,
  passesWhatsappCount: 0,
  bookOrdersCount: 0,
  scannerCount: 0,
  authCount: 0,
  deniedFailedCount: 0
};

export const UserActivityLogDrawer: React.FC<UserActivityLogDrawerProps> = ({
  mode,
  isOpen = true,
  selectedUser = null,
  users,
  programs,
  onClose
}) => {
  const [staffUserId, setStaffUserId] = useState<string>(selectedUser?.id || '');
  const [category, setCategory] = useState<string>('ALL');
  const [status, setStatus] = useState<string>('ALL');
  const [eventId, setEventId] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [exportingCsv, setExportingCsv] = useState<boolean>(false);

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [summary, setSummary] = useState<AuditLogsSummary>(DEFAULT_SUMMARY);
  const [total, setTotal] = useState<number>(0);
  const [pages, setPages] = useState<number>(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedUser?.id) {
      setStaffUserId(selectedUser.id);
      setPage(1);
    } else if (mode === 'embedded' && !selectedUser) {
      setStaffUserId('');
    }
  }, [selectedUser, mode]);

  useEffect(() => {
    if (mode !== 'drawer' || !isOpen || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, isOpen, onClose]);

  const fetchLogs = useCallback(async () => {
    if (mode === 'drawer' && !isOpen) return;
    setLoading(true);
    try {
      const res = await auditApi.getUserLogs({
        staffUserId: staffUserId || undefined,
        category: category !== 'ALL' ? category : undefined,
        status: status !== 'ALL' ? status : undefined,
        eventId: eventId || undefined,
        search: search.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page,
        limit: 40
      });
      setLogs(res.logs || []);
      setSummary(res.summary || DEFAULT_SUMMARY);
      setTotal(res.total || 0);
      setPages(res.pages || 1);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load micro-activity audit logs');
    } finally {
      setLoading(false);
    }
  }, [mode, isOpen, staffUserId, category, status, eventId, search, startDate, endDate, page]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleDownloadCsv = async () => {
    setExportingCsv(true);
    const tid = toast.loading('Generating CSV audit archive...');
    try {
      const blob = await auditApi.downloadLogsCsv({
        staffUserId: staffUserId || undefined,
        category: category !== 'ALL' ? category : undefined,
        status: status !== 'ALL' ? status : undefined,
        eventId: eventId || undefined,
        search: search.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const scopeTag = staffUserId ? 'user-audit-log' : 'team-audit-log';
      a.download = `${scopeTag}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Audit CSV downloaded.', { id: tid });
    } catch (err: any) {
      toast.error(err.message || 'Failed to export CSV logs', { id: tid });
    } finally {
      setExportingCsv(false);
    }
  };

  if (mode === 'drawer' && !isOpen) return null;

  const activeUserObj = users.find((u) => u.id === staffUserId) || selectedUser || null;

  const getCategoryBadgeStyle = (cat: string) => {
    switch (cat) {
      case 'EXPORT':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'REGISTRATION':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'PASS':
      case 'WHATSAPP':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'BOOK_ORDER':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'SCANNER':
        return 'bg-indigo-50 text-indigo-800 border-indigo-200';
      case 'TEAM_ACCESS':
      case 'FINANCE':
        return 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getStatusBadgeStyle = (st: string) => {
    if (st === 'DENIED') return 'bg-rose-100 text-rose-800 border-rose-200';
    if (st === 'FAILED') return 'bg-amber-100 text-amber-900 border-amber-200';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  const content = (
    <div className="space-y-4">
      {/* Scope Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-purple-50 text-purple-700 shrink-0">
            <ActivityIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              {activeUserObj
                ? `${activeUserObj.name} — Complete Micro-Activity Log`
                : 'Team Everything Activity Log (Exports, Registrations, Passes, Scans & Denials)'}
            </h3>
            <p className="text-xs text-slate-500">
              {activeUserObj
                ? `Showing every recorded action by ${activeUserObj.name} (${activeUserObj.phone}${activeUserObj.email ? ` • ${activeUserObj.email}` : ''})`
                : 'Forensic operator trail showing which user exported files, modified registrations, sent passes, fulfilled books, or was blocked.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCwIcon className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={exportingCsv}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <DownloadIcon className="w-3.5 h-3.5" />
            {exportingCsv ? 'Exporting...' : 'Export CSV'}
          </button>

          {mode === 'drawer' && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
            >
              <XIcon className="w-4 h-4" />
              Close
            </button>
          )}
        </div>
      </div>

      {/* Category Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {[
          { label: 'Total Logs', val: summary.totalActions, cat: 'ALL', tone: 'bg-white border-slate-200 text-slate-900' },
          { label: 'Exports', val: summary.exportsCount, cat: 'EXPORT', tone: 'bg-purple-50 border-purple-200 text-purple-900' },
          { label: 'Registrations', val: summary.registrationsCount, cat: 'REGISTRATION', tone: 'bg-blue-50 border-blue-200 text-blue-900' },
          { label: 'Passes & WA', val: summary.passesWhatsappCount, cat: 'PASS', tone: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
          { label: 'Book Orders', val: summary.bookOrdersCount, cat: 'BOOK_ORDER', tone: 'bg-amber-50 border-amber-200 text-amber-900' },
          { label: 'Gate Scans', val: summary.scannerCount, cat: 'SCANNER', tone: 'bg-indigo-50 border-indigo-200 text-indigo-900' },
          { label: 'Auth / PIN', val: summary.authCount, cat: 'AUTH', tone: 'bg-slate-50 border-slate-200 text-slate-800' },
          { label: 'Denied/Fail', val: summary.deniedFailedCount, cat: 'DENIED_ONLY', tone: 'bg-rose-50 border-rose-200 text-rose-900' }
        ].map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => {
              setPage(1);
              if (kpi.cat === 'DENIED_ONLY') {
                setCategory('ALL');
                setStatus('DENIED');
              } else {
                setStatus('ALL');
                setCategory(kpi.cat);
              }
            }}
            className={`p-2.5 rounded-xl border text-left transition-all hover:shadow-xs ${kpi.tone}`}
          >
            <p className="text-[10px] font-bold uppercase opacity-75 truncate">{kpi.label}</p>
            <p className="text-lg font-extrabold mt-0.5">{kpi.val}</p>
          </button>
        ))}
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Team Member</label>
          <select
            value={staffUserId}
            onChange={(e) => {
              setStaffUserId(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-base sm:text-xs bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="">All Team Members</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role === 'EVENT_ADMIN' ? 'Vidura' : 'Karna'})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-base sm:text-xs bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Outcome</label>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-base sm:text-xs bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Event Scope</label>
          <select
            value={eventId}
            onChange={(e) => {
              setEventId(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-base sm:text-xs bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="">All Events</option>
            {programs.map((p) => {
              const id = String(p.id || p._id || '');
              return (
                <option key={id} value={id}>
                  {p.name || id}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">From / To Date</label>
          <div className="flex gap-1">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="w-1/2 px-2 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="w-1/2 px-2 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Search Keyword / ID</label>
          <div className="relative">
            <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Registration ID, pass, path..."
              className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-slate-200 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>
      </div>

      {/* Logs Feed */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading && logs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading micro-activity trail...</div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShieldCheckIcon className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">No activity records match the current filters.</p>
            <p className="text-xs text-slate-500">
              Every export, registration update, pass dispatch, book order action, scan, and access check appears here automatically.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => {
              const isExpanded = expandedId === log.id;
              return (
                <div key={log.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${getCategoryBadgeStyle(
                            log.category
                          )}`}
                        >
                          {log.category}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${getStatusBadgeStyle(
                            log.status
                          )}`}
                        >
                          {log.status}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-slate-700">{log.action}</span>
                        {log.eventId && log.eventId !== 'all' && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-mono">
                            Event: {log.eventId}
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                        {log.summary || `${log.action} (${log.entityType}${log.entityId ? ` #${log.entityId}` : ''})`}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">
                          {log.actorName || log.userId} ({log.role})
                        </span>
                        {log.actorPhone && <span className="font-mono">{log.actorPhone}</span>}
                        {log.entityId && <span>Target: <strong className="font-mono">{log.entityId}</strong></span>}
                        {log.ip && <span>IP: {log.ip}</span>}
                        {log.location && <span>{log.location}</span>}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                        {formatIstDateTime(log.createdAt)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : log.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold"
                      >
                        Details
                        <ChevronDownIcon
                          className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto space-y-2">
                      <div className="flex flex-wrap gap-4 text-slate-300">
                        {log.method && <span>HTTP: {log.method} {log.path}</span>}
                        {typeof log.durationMs === 'number' && <span>Duration: {log.durationMs}ms</span>}
                        {log.requestId && <span>ReqID: {log.requestId}</span>}
                      </div>
                      {log.metadata && Object.keys(log.metadata).length > 0 && (
                        <pre className="whitespace-pre-wrap break-all text-emerald-300 leading-relaxed">
                          {JSON.stringify(log.metadata, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-100 bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-600 font-medium">
            Showing page <strong>{page}</strong> of <strong>{pages}</strong> ({total} matching events)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[36px] px-3 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <ChevronLeftIcon className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= pages || loading}
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              className="min-h-[36px] px-3 py-1 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold inline-flex items-center gap-1 disabled:opacity-40"
            >
              Next
              <ChevronRightIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (mode === 'embedded') {
    return content;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="w-full max-w-5xl h-full bg-[#FAF9F6] overflow-y-auto p-4 sm:p-6 shadow-2xl">
        {content}
      </div>
    </div>
  );
};
