'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '../context/AdminContext';
import { cityLeadsAdminApi } from '../../../services/admin/cityLeadsAdminApi';
import { LuxurySelect, SelectOption } from '../../../components/LuxurySelect';
import {
  AdminCityLeadsOverviewResponse,
  CityLeadRecord,
  CityLeadStatus
} from '../../../types/cityLeads';
import {
  CheckCircleIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  MapPinIcon,
  PhoneIcon,
  RefreshCwIcon,
  SearchIcon,
  TrashIcon,
  UsersIcon,
  WhatsappIcon,
  XIcon
} from '../../../components/Icons';

const STATUS_LABELS: Record<CityLeadStatus, { label: string; badgeClass: string }> = {
  new: {
    label: 'New Lead',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200'
  },
  contacted: {
    label: 'Contacted',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200'
  },
  converted: {
    label: 'Registered',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  archived: {
    label: 'Archived',
    badgeClass: 'bg-stone-100 text-stone-600 border-stone-200'
  }
};

function formatIstDate(dateInput?: string): string {
  if (!dateInput) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(new Date(dateInput));
  } catch {
    return dateInput;
  }
}

export function CityLeadsAdminPage() {
  const { role, hasFeature } = useAdmin();
  const isSuperAdmin = role === 'superadmin';
  const canExport = hasFeature('export_data');

  const [stateFilter, setStateFilter] = useState<string>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const limit = 25;

  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);
  const [data, setData] = useState<AdminCityLeadsOverviewResponse | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Notes edit modal state
  const [editingNoteLead, setEditingNoteLead] = useState<CityLeadRecord | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [savingNote, setSavingNote] = useState<boolean>(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await cityLeadsAdminApi.getOverview({
        state: stateFilter,
        city: cityFilter,
        status: statusFilter,
        search: debouncedSearch,
        page,
        limit
      });
      setData(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      toast.error(msg || 'Failed to load city & state leads.');
    } finally {
      setLoading(false);
    }
  }, [stateFilter, cityFilter, statusFilter, debouncedSearch, page]);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const handleStateSelect = (nextState: string) => {
    setStateFilter(nextState);
    setCityFilter('all');
    setPage(1);
  };

  const handleCitySelect = (nextCity: string, stateForCity?: string) => {
    if (stateForCity && stateFilter === 'all') {
      setStateFilter(stateForCity);
    }
    setCityFilter((prev) => (prev === nextCity ? 'all' : nextCity));
    setPage(1);
  };

  const handleResetFilters = () => {
    setStateFilter('all');
    setCityFilter('all');
    setStatusFilter('all');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  };

  const handleCopyPublicUrl = async () => {
    const publicUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/request-show`
        : 'https://www.ekdujekeliye.in/request-show';
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      toast.success('Public /request-show link copied!');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      toast.error('Unable to copy URL');
    }
  };

  const handleStatusChange = async (leadId: string, nextStatus: CityLeadStatus) => {
    setUpdatingId(leadId);
    try {
      await cityLeadsAdminApi.updateLead(leadId, { status: nextStatus });
      toast.success(`Status updated to ${STATUS_LABELS[nextStatus]?.label || nextStatus}`);
      await fetchOverview();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      toast.error(msg || 'Failed to update status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNoteLead) return;
    setSavingNote(true);
    try {
      await cityLeadsAdminApi.updateLead(editingNoteLead._id, { adminNotes: noteDraft });
      toast.success('Internal notes updated.');
      setEditingNoteLead(null);
      await fetchOverview();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      toast.error(msg || 'Failed to save notes.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteLead = async (lead: CityLeadRecord) => {
    if (!isSuperAdmin) return;
    const confirmed = window.confirm(
      `Delete lead for ${lead.husbandName} & ${lead.wifeName} (${lead.city}, ${lead.state})?`
    );
    if (!confirmed) return;

    setUpdatingId(lead._id);
    try {
      await cityLeadsAdminApi.deleteLead(lead._id);
      toast.success('City lead deleted.');
      await fetchOverview();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      toast.error(msg || 'Failed to delete lead.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await cityLeadsAdminApi.exportCsv({
        state: stateFilter,
        city: cityFilter,
        status: statusFilter,
        search: debouncedSearch
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stateSlug = stateFilter === 'all' ? 'all_states' : stateFilter.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const citySlug = cityFilter === 'all' ? 'all_cities' : cityFilter.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      a.href = url;
      a.download = `city_leads_${stateSlug}_${citySlug}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success('CSV exported successfully!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      toast.error(msg || 'Failed to export CSV.');
    } finally {
      setExporting(false);
    }
  };

  const summary = data?.summary;
  const leads = data?.leads || [];
  const pagination = data?.pagination || { page: 1, limit, total: 0, totalPages: 1 };
  const byState = useMemo(() => summary?.byState || [], [summary?.byState]);
  const byCity = useMemo(() => summary?.byCity || [], [summary?.byCity]);

  const stateDropdownOptions: SelectOption[] = useMemo(() => {
    const opts: SelectOption[] = [
      {
        value: 'all',
        label: `All States (${summary?.totalLeads ?? 0})`
      }
    ];
    for (const s of byState) {
      opts.push({
        value: s.stateNormalized,
        label: s.state,
        badge: `${s.totalLeads}`
      });
    }
    return opts;
  }, [byState, summary?.totalLeads]);

  const cityDropdownOptions: SelectOption[] = useMemo(() => {
    const opts: SelectOption[] = [
      {
        value: 'all',
        label: `All Cities (${byCity.reduce((acc, c) => acc + c.totalLeads, 0)})`
      }
    ];
    for (const c of byCity) {
      opts.push({
        value: c.cityNormalized,
        label: c.city,
        sublabel: stateFilter === 'all' ? c.state : undefined,
        badge: `${c.totalLeads}`
      });
    }
    return opts;
  }, [byCity, stateFilter]);

  const hasActiveFilters =
    stateFilter !== 'all' ||
    cityFilter !== 'all' ||
    statusFilter !== 'all' ||
    Boolean(debouncedSearch);

  return (
    <div className="space-y-6 pb-8">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
              <MapPinIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                City &amp; State Lead Inquiries
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                Track demand across states &amp; cities before launching new shows ({'/request-show'})
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyPublicUrl}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedLink ? <CheckIcon className="w-4 h-4 text-emerald-600" /> : <CopyIcon className="w-4 h-4" />}
            <span>{copiedLink ? 'Copied' : 'Copy Public Link'}</span>
          </button>

          <a
            href="/request-show"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Open Form</span>
            <ExternalLinkIcon className="w-3.5 h-3.5" />
          </a>

          {canExport && (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exporting || loading}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <DownloadIcon className="w-4 h-4" />
              <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void fetchOverview()}
            disabled={loading}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RefreshCwIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Inquiries</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            {summary?.statusCounts?.all ?? 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            New: <strong className="text-sky-700">{summary?.statusCounts?.new ?? 0}</strong> • Contacted:{' '}
            <strong className="text-amber-700">{summary?.statusCounts?.contacted ?? 0}</strong>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">States Covered</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-rose-700 mt-1">
            {summary?.uniqueStatesCount ?? 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Unique states with demand</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            {stateFilter === 'all' ? 'Active Cities' : 'Cities in State'}
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            {summary?.uniqueCitiesCount ?? 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            {stateFilter === 'all' ? 'Across all states' : `Filtered state view`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Filtered Selection</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-1">
            {summary?.filteredTotal ?? 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Couples matching current filter</p>
        </div>
      </div>

      {/* State-Wise Breakdown Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              1. State-Wise Inquiry Counts
            </h2>
            <p className="text-xs text-slate-500">
              Select a State pill below to drill down into city-level lead counts
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-bold text-rose-700 hover:text-rose-900 underline cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>

        {byState.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">No state inquiries recorded yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleStateSelect('all')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-2 ${
                stateFilter === 'all'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>All States</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                  stateFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
                }`}
              >
                {summary?.totalLeads ?? 0}
              </span>
            </button>

            {byState.map((st) => {
              const isSelected = stateFilter === st.stateNormalized;
              return (
                <button
                  key={st.stateNormalized}
                  type="button"
                  onClick={() => handleStateSelect(isSelected ? 'all' : st.stateNormalized)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-2 ${
                    isSelected
                      ? 'bg-rose-700 text-white border-rose-700 shadow-xs'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-rose-300 hover:bg-rose-50/50'
                  }`}
                >
                  <span>{st.state}</span>
                  <span className="text-[10px] opacity-75">({st.cityCount} cities)</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                      isSelected ? 'bg-white/25 text-white' : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {st.totalLeads}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* City-Wise Breakdown Selector */}
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-800">
              2. City-Wise Inquiry Counts
              {stateFilter !== 'all' ? ` (${byState.find((s) => s.stateNormalized === stateFilter)?.state || stateFilter})` : ' (All States)'}
            </h3>
            <span className="text-[11px] font-semibold text-slate-500">
              Sorted by highest demand
            </span>
          </div>

          {byCity.length === 0 ? (
            <p className="text-xs text-slate-500 py-1">No city leads matching current state/status.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {byCity.map((c) => {
                const isSelected = cityFilter === c.cityNormalized;
                return (
                  <button
                    key={`${c.stateNormalized}:${c.cityNormalized}`}
                    type="button"
                    onClick={() => handleCitySelect(c.cityNormalized, c.stateNormalized)}
                    className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-rose-700 text-white border-rose-700 shadow-sm'
                        : 'bg-slate-50/80 hover:bg-rose-50/60 text-slate-900 border-slate-200 hover:border-rose-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold truncate">{c.city}</p>
                      <p className={`text-[10px] truncate ${isSelected ? 'text-rose-100' : 'text-slate-500'}`}>
                        {c.state}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${
                        isSelected ? 'bg-white text-rose-800' : 'bg-white border border-slate-200 text-slate-900'
                      }`}
                    >
                      {c.totalLeads}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <LuxurySelect
              label="State Filter"
              value={stateFilter}
              onChange={handleStateSelect}
              options={stateDropdownOptions}
              searchable
              variant="outline"
              size="sm"
            />
          </div>

          <div>
            <LuxurySelect
              label="City Filter"
              value={cityFilter}
              onChange={(val) => {
                setCityFilter(val);
                setPage(1);
              }}
              options={cityDropdownOptions}
              searchable
              variant="outline"
              size="sm"
            />
          </div>

          <div>
            <LuxurySelect
              label="Lead Status"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              options={[
                { value: 'all', label: `All Status (${summary?.statusCounts?.all ?? 0})` },
                { value: 'new', label: `New Lead (${summary?.statusCounts?.new ?? 0})` },
                { value: 'contacted', label: `Contacted (${summary?.statusCounts?.contacted ?? 0})` },
                { value: 'converted', label: `Registered (${summary?.statusCounts?.converted ?? 0})` },
                { value: 'archived', label: `Archived (${summary?.statusCounts?.archived ?? 0})` }
              ]}
              variant="outline"
              size="sm"
            />
          </div>

          <div>
            <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
              Search Name / Phone / City
            </label>
            <div className="relative">
              <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search couple, mobile, city..."
                className="w-full min-h-[40px] pl-9 pr-3 py-2 bg-white border border-slate-200 focus:border-rose-500 rounded-xl text-xs sm:text-sm font-medium text-slate-900 outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Leads List */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
        {loading && !data ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-7 h-7 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-500">Loading city &amp; state leads...</p>
          </div>
        ) : leads.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <UsersIcon className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-800">No leads found for this selection.</p>
            <p className="text-xs text-slate-500">
              Try clearing filters or share your <code className="bg-slate-100 px-1.5 py-0.5 rounded">/request-show</code> link to collect leads.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Couple Details</th>
                    <th className="py-3.5 px-4">Mobile &amp; WhatsApp</th>
                    <th className="py-3.5 px-4">City &amp; State</th>
                    <th className="py-3.5 px-4">Submitted (IST)</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {leads.map((lead) => {
                    const waHref = `https://wa.me/91${lead.phoneNumber}?text=${encodeURIComponent(
                      `નમસ્તે ${lead.husbandName} & ${lead.wifeName} ${lead.surname}! 'એક દૂજે કે લિયે' (${lead.city}) શો અંગે સંપર્ક.`
                    )}`;
                    return (
                      <tr key={lead._id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-bold text-slate-900">
                            {lead.husbandName} &amp; {lead.wifeName} {lead.surname}
                          </div>
                          {lead.adminNotes && (
                            <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                              Note: {lead.adminNotes}
                            </p>
                          )}
                          {lead.submissionCount > 1 && (
                            <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-extrabold">
                              Submitted {lead.submissionCount}x
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <div className="font-mono font-bold text-slate-800 flex items-center gap-1.5">
                            <PhoneIcon className="w-3.5 h-3.5 text-slate-400" />
                            <span>+91 {lead.phoneNumber}</span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            {lead.whatsappOptIn ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                <CheckCircleIcon className="w-3 h-3" />
                                WA Opt-In
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold text-stone-500 bg-stone-100 border border-stone-200 px-2 py-0.5 rounded-full">
                                No WA Opt-In
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold">
                            <MapPinIcon className="w-3 h-3 shrink-0" />
                            <span>{lead.city}</span>
                          </span>
                          <div className="text-[11px] font-semibold text-slate-500 mt-1">
                            {lead.state}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top text-xs text-slate-600 whitespace-nowrap">
                          {formatIstDate(lead.lastSubmittedAt || lead.createdAt)}
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <select
                            value={lead.status}
                            disabled={updatingId === lead._id}
                            onChange={(e) => void handleStatusChange(lead._id, e.target.value as CityLeadStatus)}
                            className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border outline-none cursor-pointer ${
                              STATUS_LABELS[lead.status]?.badgeClass || 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <option value="new">New Lead</option>
                            <option value="contacted">Contacted</option>
                            <option value="converted">Registered</option>
                            <option value="archived">Archived</option>
                          </select>
                        </td>

                        <td className="py-3.5 px-4 align-top text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Message on WhatsApp"
                              className="p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors"
                            >
                              <WhatsappIcon className="w-4 h-4" />
                            </a>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteLead(lead);
                                setNoteDraft(lead.adminNotes || '');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
                            >
                              Note
                            </button>

                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteLead(lead)}
                                disabled={updatingId === lead._id}
                                title="Delete Lead"
                                className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer transition-colors"
                              >
                                <TrashIcon className="w-4 h-4" />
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

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {leads.map((lead) => {
                const waHref = `https://wa.me/91${lead.phoneNumber}?text=${encodeURIComponent(
                  `નમસ્તે ${lead.husbandName} & ${lead.wifeName} ${lead.surname}! 'એક દૂજે કે લિયે' (${lead.city}) શો અંગે સંપર્ક.`
                )}`;
                return (
                  <div key={lead._id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900">
                          {lead.husbandName} &amp; {lead.wifeName} {lead.surname}
                        </p>
                        <p className="text-xs font-mono font-bold text-slate-600 mt-0.5">
                          +91 {lead.phoneNumber}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold shrink-0">
                        <MapPinIcon className="w-3 h-3" />
                        <span>
                          {lead.city}, {lead.state}
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500">
                        {formatIstDate(lead.lastSubmittedAt || lead.createdAt)}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          lead.whatsappOptIn
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-stone-100 text-stone-600 border-stone-200'
                        }`}
                      >
                        {lead.whatsappOptIn ? 'WA Opt-In' : 'No WA Opt-In'}
                      </span>
                    </div>

                    {lead.adminNotes && (
                      <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2 border border-slate-200">
                        {lead.adminNotes}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <select
                        value={lead.status}
                        disabled={updatingId === lead._id}
                        onChange={(e) => void handleStatusChange(lead._id, e.target.value as CityLeadStatus)}
                        className={`text-xs font-bold px-2.5 py-2 rounded-lg border outline-none ${
                          STATUS_LABELS[lead.status]?.badgeClass || 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <option value="new">New Lead</option>
                        <option value="contacted">Contacted</option>
                        <option value="converted">Registered</option>
                        <option value="archived">Archived</option>
                      </select>

                      <div className="flex items-center gap-1.5">
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <WhatsappIcon className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteLead(lead);
                            setNoteDraft(lead.adminNotes || '');
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold"
                        >
                          Note
                        </button>
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteLead(lead)}
                            disabled={updatingId === lead._id}
                            className="min-h-[36px] p-2 rounded-lg bg-rose-50 text-rose-700 border border-rose-200"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination Footer */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs font-bold text-slate-600">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} leads)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeftIcon className="w-4 h-4" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Internal Note Modal */}
      {editingNoteLead && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingNoteLead(null)}
        >
          <form
            onSubmit={handleSaveNotes}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Internal Lead Notes</h3>
                <p className="text-xs text-slate-500">
                  {editingNoteLead.husbandName} &amp; {editingNoteLead.wifeName} ({editingNoteLead.city})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingNoteLead(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={4}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              maxLength={1000}
              placeholder="Add follow-up note or preferred month/tier details..."
              className="w-full px-3.5 py-2.5 border border-slate-300 focus:border-rose-500 rounded-xl text-sm outline-none resize-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingNoteLead(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingNote}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {savingNote ? 'Saving...' : 'Save Note'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
