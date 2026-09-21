'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useAdmin } from '../../admin/context/AdminContext';
import { eventsApi } from '../../../services/admin/eventsApi';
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
  ClockIcon
} from '../../../components/Icons';
import { clearApiClientCache } from '../../../services/apiClient';
import { safeSessionStorage } from '../../../utils/safeStorage';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';
import toast from 'react-hot-toast';

export const StaffManagementPage: React.FC = () => {
  const { programs, refreshPrograms, loadingPrograms } = useAdmin();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'staff' | 'admin' | 'unassigned'>('all');
  const [updatingStaffEventId, setUpdatingStaffEventId] = useState<string | null>(null);
  const [updatingAdminEventId, setUpdatingAdminEventId] = useState<string | null>(null);

  // Optimistic visibility overrides
  const [optimisticStaffStatus, setOptimisticStaffStatus] = useState<Record<string, boolean>>({});
  const [optimisticAdminStatus, setOptimisticAdminStatus] = useState<Record<string, boolean>>({});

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
    return p.visibleToAdmin !== false; // default is true
  };

  const handleToggleStaffVisibility = async (program: Program) => {
    const current = isStaffAssigned(program);
    const target = !current;

    // Set optimistic state immediately
    setOptimisticStaffStatus((prev) => ({ ...prev, [program.id]: target }));
    setUpdatingStaffEventId(program.id);

    try {
      await eventsApi.updateEventVisibility(program.id, { visibleToStaff: target });
      toast.success(
        target
          ? `"${program.name}" is now assigned and active in the Staff Portal (/staff).`
          : `"${program.name}" has been unassigned and hidden from the Staff Portal.`
      );
      clearApiClientCache();
      safeSessionStorage.removeItem('edkl_events');
      if (program.slug) safeSessionStorage.removeItem(`edkl_event_${program.slug.toLowerCase()}`);
      if (program.id) safeSessionStorage.removeItem(`edkl_event_${program.id.toLowerCase()}`);
      await refreshPrograms();
    } catch (err: any) {
      // Revert optimistic state on failure
      setOptimisticStaffStatus((prev) => ({ ...prev, [program.id]: current }));
      toast.error(err.message || 'Failed to update staff portal visibility.');
    } finally {
      setUpdatingStaffEventId(null);
    }
  };

  const handleToggleAdminVisibility = async (program: Program) => {
    const current = isAdminAssigned(program);
    const target = !current;

    // Set optimistic state immediately
    setOptimisticAdminStatus((prev) => ({ ...prev, [program.id]: target }));
    setUpdatingAdminEventId(program.id);

    try {
      await eventsApi.updateEventVisibility(program.id, { visibleToAdmin: target });
      toast.success(
        target
          ? `"${program.name}" is now visible to Event Admins in the Admin Portal.`
          : `"${program.name}" is now hidden from Event Admins.`
      );
      clearApiClientCache();
      safeSessionStorage.removeItem('edkl_events');
      if (program.slug) safeSessionStorage.removeItem(`edkl_event_${program.slug.toLowerCase()}`);
      if (program.id) safeSessionStorage.removeItem(`edkl_event_${program.id.toLowerCase()}`);
      await refreshPrograms();
    } catch (err: any) {
      // Revert optimistic state on failure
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
                Access & Event Control
              </span>
              <span className="text-xs text-purple-300">| સ્ટાફ અને એડમિન ઇવેન્ટ ફાળવણી</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Staff & Admin Event Assignment
            </h1>
            <p className="text-xs sm:text-sm text-purple-200/80 max-w-2xl leading-relaxed">
              Assign specific events to door/desk Staff (<code className="px-1.5 py-0.5 bg-black/40 rounded text-purple-300 font-mono text-xs">/staff</code>) and Event Admins (<code className="px-1.5 py-0.5 bg-black/40 rounded text-purple-300 font-mono text-xs">/admin</code>). Super Admins retain global access to all events.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Link
              href="/staff"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 bg-white text-purple-950 hover:bg-purple-50 font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer min-h-[44px]"
            >
              <UsersIcon className="w-4 h-4 text-purple-700" />
              <span>Launch Staff Portal ↗</span>
            </Link>
            <button
              type="button"
              onClick={() => refreshPrograms()}
              disabled={loadingPrograms}
              className="p-2.5 bg-purple-800/60 hover:bg-purple-700/60 border border-purple-600/50 rounded-xl text-white transition-all cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
              title="Refresh Events"
            >
              <RefreshCwIcon className={`w-4 h-4 ${loadingPrograms ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Total Events</span>
            <TicketIcon className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-900">{uniquePrograms.length}</div>
          <p className="text-[11px] text-slate-500 font-medium">All active event records in database</p>
        </div>

        <div className="p-5 bg-gradient-to-br from-emerald-50 to-white border border-emerald-200/80 rounded-2xl shadow-xs space-y-2">
          <div className="flex items-center justify-between text-emerald-700 text-xs font-bold uppercase tracking-wider">
            <span>Assigned to Staff</span>
            <ShieldCheckIcon className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-900">{staffAssignedCount}</div>
          <p className="text-[11px] text-emerald-700 font-medium">Visible at /staff for gate & desk check-in</p>
        </div>

        <div className="p-5 bg-gradient-to-br from-indigo-50 to-white border border-indigo-200/80 rounded-2xl shadow-xs space-y-2">
          <div className="flex items-center justify-between text-indigo-700 text-xs font-bold uppercase tracking-wider">
            <span>Assigned to Admin</span>
            <UsersIcon className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-indigo-900">{adminAssignedCount}</div>
          <p className="text-[11px] text-indigo-700 font-medium">Accessible to Event Admins in admin panel</p>
        </div>

        <div className="p-5 bg-gradient-to-br from-purple-50 to-white border border-purple-200/80 rounded-2xl shadow-xs space-y-2">
          <div className="flex items-center justify-between text-purple-700 text-xs font-bold uppercase tracking-wider">
            <span>Role Boundaries</span>
            <CheckCircleIcon className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-sm font-black text-purple-900 truncate">Scoped Workspaces</div>
          <p className="text-[11px] text-purple-700 font-medium">Protected against data leakage & deletion</p>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-full sm:w-auto overflow-x-auto">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              filterMode === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Events ({uniquePrograms.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('staff')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              filterMode === 'staff'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-emerald-700'
            }`}
          >
            Assigned to Staff ({staffAssignedCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('admin')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              filterMode === 'admin'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-indigo-700'
            }`}
          >
            Assigned to Admin ({adminAssignedCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('unassigned')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              filterMode === 'unassigned'
                ? 'bg-slate-800 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Unassigned
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search event, date, venue..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-purple-600 focus:bg-white transition-all"
          />
        </div>
      </div>

      {/* Events List / Assignment Cards */}
      <div className="space-y-3">
        {filteredPrograms.length === 0 ? (
          <div className="p-12 bg-white border border-slate-200 rounded-2xl text-center space-y-3">
            <TicketIcon className="w-8 h-8 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">No events found matching criteria</h3>
            <p className="text-xs text-slate-500">Try changing your search query or filter options.</p>
          </div>
        ) : (
          filteredPrograms.map((program) => {
            const staffActive = isStaffAssigned(program);
            const adminActive = isAdminAssigned(program);
            const isUpdatingStaff = updatingStaffEventId === program.id;
            const isUpdatingAdmin = updatingAdminEventId === program.id;
            const confirmedCount = program.bookingsCount ?? program.approvedCount ?? 0;

            return (
              <div
                key={program.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                  staffActive && adminActive
                    ? 'bg-white border-emerald-200 shadow-xs'
                    : staffActive || adminActive
                    ? 'bg-white border-indigo-200 shadow-xs'
                    : 'bg-slate-50/70 border-slate-200 opacity-80'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left Event Info */}
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Staff Badge */}
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${
                          staffActive
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${staffActive ? 'bg-emerald-600' : 'bg-slate-400'}`} />
                        {staffActive ? 'Staff: Assigned' : 'Staff: Hidden'}
                      </span>

                      {/* Admin Badge */}
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${
                          adminActive
                            ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${adminActive ? 'bg-indigo-600' : 'bg-amber-500'}`} />
                        {adminActive ? 'Admin: Active' : 'Admin: Hidden'}
                      </span>

                      {program.hasZones && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                          {program.zones?.length || 5} Seating Zones
                        </span>
                      )}

                      {program.isGuinnessAttempt && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          Guinness Record Attempt
                        </span>
                      )}

                      <span className="text-[11px] font-mono text-slate-400">ID: {program.id}</span>
                    </div>

                    <h3 className="text-base font-extrabold text-slate-900 tracking-tight truncate">
                      {program.name}
                    </h3>

                    <div className="flex items-center gap-4 text-xs text-slate-600 flex-wrap">
                      <span className="flex items-center gap-1">
                        <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-semibold text-slate-800">{formatToDDMMYYYY(program.date) || 'TBD'}</span>
                      </span>

                      {program.time && (
                        <span className="flex items-center gap-1">
                          <ClockIcon className="w-3.5 h-3.5 text-slate-400" />
                          <span>{program.time}</span>
                        </span>
                      )}

                      {(program.venue || program.city) && (
                        <span className="flex items-center gap-1 truncate max-w-xs">
                          <MapPinIcon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                          <span className="truncate">{program.venue || program.city}</span>
                        </span>
                      )}

                      <span className="flex items-center gap-1">
                        <UsersIcon className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          <strong className="text-slate-900">{confirmedCount}</strong> / {program.capacity || 0} Couples
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Right Actions & Dual Toggles */}
                  <div className="flex items-center gap-3 self-end lg:self-center flex-wrap">
                    {staffActive && (
                      <Link
                        href={`/staff?eventId=${encodeURIComponent(program.id)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer min-h-[38px]"
                      >
                        <span>Staff View</span>
                        <span className="text-slate-400">↗</span>
                      </Link>
                    )}

                    {/* Staff Portal Toggle */}
                    <button
                      type="button"
                      disabled={isUpdatingStaff}
                      onClick={() => handleToggleStaffVisibility(program)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer min-h-[38px] shadow-xs ${
                        staffActive
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-white hover:bg-slate-100 border border-slate-300 text-slate-700'
                      }`}
                      title={staffActive ? 'Click to remove from Staff Portal' : 'Click to assign to Staff Portal'}
                    >
                      {isUpdatingStaff ? (
                        <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            staffActive ? 'bg-white' : 'bg-slate-400'
                          }`}
                        />
                      )}
                      <span>{staffActive ? 'Staff: Assigned' : 'Staff: Enable'}</span>
                    </button>

                    {/* Admin Portal Toggle */}
                    <button
                      type="button"
                      disabled={isUpdatingAdmin}
                      onClick={() => handleToggleAdminVisibility(program)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer min-h-[38px] shadow-xs ${
                        adminActive
                          ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                          : 'bg-white hover:bg-amber-50 border border-amber-300 text-amber-800'
                      }`}
                      title={adminActive ? 'Click to hide from Event Admins' : 'Click to enable for Event Admins'}
                    >
                      {isUpdatingAdmin ? (
                        <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            adminActive ? 'bg-white' : 'bg-amber-500'
                          }`}
                        />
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
  );
};
