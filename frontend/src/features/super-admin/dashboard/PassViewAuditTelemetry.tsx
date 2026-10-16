'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { dashboardApi, PassViewAuditLog } from '../../../services/admin/dashboardApi';
import { EyeIcon, PhoneIcon, UserIcon, SearchIcon, RefreshCwIcon, ExternalLinkIcon, ShieldCheckIcon } from '../../../components/Icons';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';

export const PassViewAuditTelemetry: React.FC<{ selectedEventId?: string }> = ({ selectedEventId }) => {
  const [logs, setLogs] = useState<PassViewAuditLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [total, setTotal] = useState<number>(0);
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [error, setError] = useState<string>('');

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardApi.getPassViewAuditLogs({
        eventId: selectedEventId,
        search: debouncedSearch.trim() || undefined,
        limit: 50
      });
      if (res && res.success) {
        setLogs(res.logs || []);
        setTotal(res.total || 0);
      } else {
        setError('Failed to fetch pass access logs');
      }
    } catch (err: any) {
      setError(err?.message || 'Error communicating with telemetry server');
    } finally {
      setLoading(false);
    }
  }, [selectedEventId, debouncedSearch]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const formatTimestamp = (dateStr: string) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      const datePart = formatToDDMMYYYY(d.toISOString());
      const timePart = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `${datePart} ${timePart}`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="bg-white border border-stone-200/90 rounded-2xl shadow-xs overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2.5 bg-rose-50 border border-rose-100/80 rounded-xl text-rose-600">
            <EyeIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-extrabold text-stone-900 tracking-tight">
                External Pass Access Telemetry
              </h2>
              <span className="px-2 py-0.5 bg-stone-100 text-stone-700 text-[10px] font-bold rounded-full uppercase tracking-wider">
                {total} Event{total === 1 ? '' : 's'}
              </span>
            </div>
            <p className="text-xs text-stone-500 font-medium mt-0.5">
              Passes opened via shared links by non-registered mobile numbers
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <SearchIcon className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search phone, couple, pass ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-xl text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all"
            />
          </div>

          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            title="Refresh Telemetry"
            className="p-2 bg-stone-100 hover:bg-stone-200/80 text-stone-700 rounded-xl transition-all active:scale-95 disabled:opacity-50"
          >
            <RefreshCwIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 bg-amber-50 border-b border-amber-200 text-amber-800 text-xs font-semibold flex items-center justify-between">
          <span>{error}</span>
          <button onClick={fetchLogs} className="underline hover:text-amber-900 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* Table view for desktop, Card view for mobile */}
      {loading && logs.length === 0 ? (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-stone-400 text-xs">
          <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
          <span>Loading external pass view logs...</span>
        </div>
      ) : logs.length === 0 ? (
        <div className="py-12 text-center text-stone-400 text-xs space-y-1">
          <ShieldCheckIcon className="w-8 h-8 mx-auto text-stone-300" />
          <p className="font-semibold text-stone-600">No external pass views recorded</p>
          <p className="text-[11px] text-stone-400">
            {search ? 'Try adjusting your search criteria' : 'Any external viewer accessing a pass card will appear here in real-time'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50/80 border-b border-stone-200/70 text-stone-500 uppercase tracking-wider text-[10px] font-bold">
                <th className="py-3 px-4">Viewer Mobile</th>
                <th className="py-3 px-4">Pass / Inquiry ID</th>
                <th className="py-3 px-4">Couple Name</th>
                <th className="py-3 px-4">Registered Mobile</th>
                <th className="py-3 px-4">Viewed At</th>
                <th className="py-3 px-4">Network / IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 font-medium text-stone-700">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-rose-50/30 transition-colors">
                  {/* Viewer Phone / Email */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-100 text-rose-700 font-mono font-bold text-xs">
                      {log.viewerPhone && log.viewerPhone.includes('@') ? (
                        <UserIcon className="w-3 h-3 text-rose-500" />
                      ) : (
                        <PhoneIcon className="w-3 h-3 text-rose-500" />
                      )}
                      {log.viewerPhone}
                    </span>
                  </td>

                  {/* Pass / Inquiry ID */}
                  <td className="py-3 px-4 whitespace-nowrap font-mono">
                    <a
                      href={`/pass/${log.inquiryId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-stone-900 hover:text-rose-600 transition-colors group"
                    >
                      <span>{log.inquiryId}</span>
                      <ExternalLinkIcon className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-rose-500" />
                    </a>
                  </td>

                  {/* Registered Couple Name */}
                  <td className="py-3 px-4 whitespace-nowrap text-stone-900 font-semibold">
                    {log.coupleName}
                  </td>

                  {/* Registered Phone */}
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-stone-500">
                    {log.registeredPhone}
                  </td>

                  {/* Viewed At */}
                  <td className="py-3 px-4 whitespace-nowrap text-stone-600 text-[11px]">
                    {formatTimestamp(log.createdAt)}
                  </td>

                  {/* Network / IP */}
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-stone-400">
                    {log.ip}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
