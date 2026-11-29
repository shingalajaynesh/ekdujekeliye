'use client';

import React, { useState, useMemo } from 'react';
import { Program } from '../../../../types/event';
import { eventsApi } from '../../../../services/admin/eventsApi';
import { ExternalLinkIcon, SearchIcon, ShieldCheckIcon, CalendarIcon } from '../../../../components/Icons';
import toast from 'react-hot-toast';

interface EventPortalVisibilityPanelProps {
  programs: Program[];
  refreshPrograms: () => Promise<void>;
}

export const EventPortalVisibilityPanel: React.FC<EventPortalVisibilityPanelProps> = ({
  programs,
  refreshPrograms
}) => {
  const [search, setSearch] = useState('');
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);

  const filteredPrograms = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return programs;
    return programs.filter(
      (p) =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.venue || '').toLowerCase().includes(q) ||
        String(p.id || p._id || '').toLowerCase().includes(q)
    );
  }, [programs, search]);

  const handleToggleStaffVisibility = async (program: Program) => {
    const id = String(program.id || program._id || '');
    const current = Boolean(program.visibleToStaff);
    const next = !current;
    setUpdatingKey(`${id}:staff`);
    const tid = toast.loading(`Updating Karna portal visibility for "${program.name}"...`);
    try {
      await eventsApi.updateEventVisibility(id, { visibleToStaff: next });
      await refreshPrograms();
      toast.success(
        `Karna Gate Portal (${next ? 'Visible' : 'Hidden'}) updated for "${program.name}".`,
        { id: tid }
      );
    } catch (err: any) {
      toast.error(err.message || 'Failed to update Karna visibility', { id: tid });
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleToggleAdminVisibility = async (program: Program) => {
    const id = String(program.id || program._id || '');
    const current = program.visibleToAdmin !== false;
    const next = !current;
    setUpdatingKey(`${id}:admin`);
    const tid = toast.loading(`Updating Vidura portal visibility for "${program.name}"...`);
    try {
      await eventsApi.updateEventVisibility(id, { visibleToAdmin: next });
      await refreshPrograms();
      toast.success(
        `Vidura Admin Portal (${next ? 'Visible' : 'Hidden'}) updated for "${program.name}".`,
        { id: tid }
      );
    } catch (err: any) {
      toast.error(err.message || 'Failed to update Vidura visibility', { id: tid });
    } finally {
      setUpdatingKey(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-800 uppercase tracking-wider">
            <ShieldCheckIcon className="w-4 h-4" />
            Global Event Portal Visibility ({programs.length} Events)
          </div>
          <p className="text-xs text-slate-600">
            Control which events are globally visible in the Karna (`/0703/karna`) and Vidura (`/0703/vidura`) portals before per-user event scoping is applied.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/0703/karna"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold inline-flex items-center gap-1.5"
          >
            Launch Karna <ExternalLinkIcon className="w-3.5 h-3.5" />
          </a>
          <a
            href="/0703/vidura"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3 py-2 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold inline-flex items-center gap-1.5"
          >
            Launch Vidura <ExternalLinkIcon className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <div className="relative">
        <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search events by title, venue, or ID..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredPrograms.map((program) => {
          const id = String(program.id || program._id || '');
          const staffVisible = Boolean(program.visibleToStaff);
          const adminVisible = program.visibleToAdmin !== false;

          return (
            <div
              key={id}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-slate-100 text-slate-600 shrink-0">
                  <CalendarIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-bold text-slate-900 truncate">{program.name || id}</h4>
                  <p className="text-xs text-slate-500 truncate">
                    {[program.date, program.venue].filter(Boolean).join(' • ') || id}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={updatingKey === `${id}:staff`}
                  onClick={() => handleToggleStaffVisibility(program)}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                    staffVisible
                      ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {updatingKey === `${id}:staff`
                    ? 'Saving...'
                    : `Karna Portal: ${staffVisible ? 'VISIBLE' : 'HIDDEN'}`}
                </button>

                <button
                  type="button"
                  disabled={updatingKey === `${id}:admin`}
                  onClick={() => handleToggleAdminVisibility(program)}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                    adminVisible
                      ? 'bg-teal-600 text-white border-teal-600 hover:bg-teal-700'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {updatingKey === `${id}:admin`
                    ? 'Saving...'
                    : `Vidura Portal: ${adminVisible ? 'VISIBLE' : 'HIDDEN'}`}
                </button>
              </div>
            </div>
          );
        })}

        {filteredPrograms.length === 0 && (
          <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            No events matched your search.
          </div>
        )}
      </div>
    </div>
  );
};
