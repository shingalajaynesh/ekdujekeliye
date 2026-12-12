'use client';

import React from 'react';
import { SearchIcon, DownloadIcon, CameraIcon } from '../../../../components/Icons';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { LuxuryDateRangePicker } from '../../../../components/LuxuryDateRangePicker';
import { EntryTypeFilter } from '../types';

interface RegistrationsFilterBarProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onOpenAddModal: () => void;
  onOpenExportModal: () => void;
  onOpenPhotoLinksModal?: () => void;
  entryTypeFilter: EntryTypeFilter;
  setEntryTypeFilter: (val: EntryTypeFilter) => void;
  statusFilter: string;
  setStatusFilter: (val: string) => void;
  paymentFilter: string;
  setPaymentFilter: (val: string) => void;
  attendanceFilter: string;
  setAttendanceFilter: (val: string) => void;
  tierFilter?: string;
  setTierFilter?: (val: string) => void;
  tierOptions?: Array<{ value: string; label: string; badge?: string }>;
  photoFilter?: string;
  setPhotoFilter?: (val: string) => void;
  dateRangeFilter?: string;
  setDateRangeFilter?: (val: string) => void;
  startDateFilter?: string;
  setStartDateFilter?: (val: string) => void;
  endDateFilter?: string;
  setEndDateFilter?: (val: string) => void;
  pageSize: number;
  setPageSize: (val: number) => void;
  isStaff?: boolean;
  canExport?: boolean;
  canAdd?: boolean;
  isSearching?: boolean;
}

export const RegistrationsFilterBar: React.FC<RegistrationsFilterBarProps> = ({
  searchQuery,
  setSearchQuery,
  onOpenAddModal,
  onOpenExportModal,
  onOpenPhotoLinksModal,
  entryTypeFilter,
  setEntryTypeFilter,
  statusFilter,
  setStatusFilter,
  paymentFilter,
  setPaymentFilter,
  attendanceFilter,
  setAttendanceFilter,
  tierFilter = 'all',
  setTierFilter,
  tierOptions = [{ value: 'all', label: 'All Tiers / Zones', badge: 'ALL' }],
  photoFilter = 'all',
  setPhotoFilter,
  dateRangeFilter = 'all',
  setDateRangeFilter,
  startDateFilter = '',
  setStartDateFilter,
  endDateFilter = '',
  setEndDateFilter,
  pageSize,
  setPageSize,
  isStaff = false,
  canExport,
  canAdd = true,
  isSearching = false
}) => {
  const [localQuery, setLocalQuery] = React.useState(searchQuery);
  const debounceTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    setLocalQuery(searchQuery);
  }, [searchQuery]);

  React.useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    const trimmed = localQuery.trim();
    // Skip 1-character queries to avoid heavy full-DB regex scans while still allowing instant clear
    if (trimmed.length === 1) {
      return;
    }
    debounceTimerRef.current = setTimeout(() => {
      if (trimmed !== searchQuery.trim()) {
        setSearchQuery(trimmed);
      }
    }, 400);
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [localQuery, searchQuery, setSearchQuery]);

  const hasActiveFilters = Boolean(
    (statusFilter && statusFilter !== 'all') ||
    (paymentFilter && paymentFilter !== 'all') ||
    (attendanceFilter && attendanceFilter !== 'all') ||
    (entryTypeFilter && entryTypeFilter !== 'all') ||
    (tierFilter && tierFilter !== 'all') ||
    (photoFilter && photoFilter !== 'all') ||
    (dateRangeFilter && dateRangeFilter !== 'all') ||
    startDateFilter ||
    endDateFilter ||
    localQuery
  );

  const handleClearAllFilters = () => {
    setLocalQuery('');
    setSearchQuery('');
    setStatusFilter('all');
    setPaymentFilter('all');
    setAttendanceFilter('all');
    setEntryTypeFilter('all');
    if (setTierFilter) setTierFilter('all');
    if (setPhotoFilter) setPhotoFilter('all');
    if (setDateRangeFilter) setDateRangeFilter('all');
    if (setStartDateFilter) setStartDateFilter('');
    if (setEndDateFilter) setEndDateFilter('');
  };

  return (
    <div className="bg-white border border-stone-200/90 shadow-xs rounded-2xl p-3 sm:p-4 md:p-5 space-y-4 w-full min-w-0">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between w-full min-w-0">
        <div className="relative flex-1 flex items-center bg-stone-50 border border-stone-200 focus-within:bg-white focus-within:border-[#881337] focus-within:ring-2 focus-within:ring-[#881337]/10 rounded-xl px-3 sm:px-4 py-2.5 transition-all min-w-0">
          <SearchIcon className="w-4 h-4 text-stone-500 flex-shrink-0 mr-2 sm:mr-3" />
          <input
            type="text"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
                setSearchQuery(localQuery.trim());
              }
            }}
            placeholder="Search by name, husband/wife mobile, email, or token ID..."
            className="w-full min-w-0 bg-transparent border-none text-stone-900 placeholder-stone-400 focus:outline-none text-base md:text-sm font-medium"
          />
          {isSearching && (
            <span className="w-4 h-4 border-2 border-[#881337]/30 border-t-[#881337] rounded-full animate-spin ml-2 shrink-0" aria-label="Searching" />
          )}
          {localQuery && (
            <button
              onClick={() => {
                if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
                setLocalQuery('');
                setSearchQuery('');
              }}
              className="text-xs text-stone-400 hover:text-stone-600 font-bold ml-2 p-1 cursor-pointer shrink-0"
              aria-label="Clear search"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>

        {/* Unified Actions: Add Registration & Export Center */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto shrink-0">
          {canAdd && (
            <button
              type="button"
              onClick={onOpenAddModal}
              className="w-full sm:w-auto px-4 py-2.5 min-h-[42px] bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap active:scale-95"
              title="Manually Add a Couple Registration"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>+ Add Registration</span>
            </button>
          )}

          {onOpenPhotoLinksModal && (
            <button
              type="button"
              onClick={onOpenPhotoLinksModal}
              className="w-full sm:w-auto px-3.5 py-2.5 min-h-[42px] bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-extrabold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap active:scale-95"
              title="View, copy, or export photo upload links for couples with missing photos"
            >
              <CameraIcon className="w-4 h-4 flex-shrink-0 text-amber-700" />
              <span>Photo Links</span>
            </button>
          )}

          {(canExport !== undefined ? canExport : !isStaff) && (
            <button
              type="button"
              onClick={onOpenExportModal}
              className="w-full sm:w-auto px-4 py-2.5 min-h-[42px] bg-[#881337] hover:bg-[#70102E] text-white font-extrabold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap active:scale-95"
              title="Open Custom Dynamic Export Center"
            >
              <DownloadIcon className="w-4 h-4 flex-shrink-0" />
              <span>Export Center</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Dropdowns & Date Range Picker with Responsive Mobile/Laptop/Desktop Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8 gap-2 sm:gap-2.5">
        <LuxurySelect
          label="Entry Type"
          value={entryTypeFilter}
          onChange={(val) => setEntryTypeFilter(val as any)}
          options={[
            { value: 'all', label: 'All Entries (Public + VIP + Team 100)', badge: 'ALL' },
            { value: 'regular', label: 'Public Registrations', badge: 'PUBLIC' },
            { value: 'vip', label: 'VIP Guest Passes', badge: 'VIP' },
            { value: 'team100', label: 'Team 100 Ambassador', badge: 'TEAM 100' }
          ]}
        />

        {setTierFilter && (
          <LuxurySelect
            label="Ticket Tier"
            value={tierFilter}
            onChange={(val) => setTierFilter(val)}
            options={tierOptions}
          />
        )}

        <LuxurySelect
          label="Status"
          value={statusFilter}
          onChange={(val) => setStatusFilter(val)}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'inquiry', label: 'Inquiry Leads', badge: 'Lead' },
            { value: 'pending', label: 'Pending', badge: 'Review' },
            { value: 'approved', label: 'Approved', badge: 'Verified' },
            { value: 'rejected', label: 'Rejected' }
          ]}
        />

        <LuxurySelect
          label="Payment"
          value={paymentFilter}
          onChange={(val) => setPaymentFilter(val)}
          options={[
            { value: 'all', label: 'All Payments' },
            { value: 'paid', label: 'Paid (Captured)', badge: 'PAID' },
            { value: 'pending', label: 'Pending Payment', badge: 'DUE' },
            { value: 'failed', label: 'Failed / Cancelled' }
          ]}
        />

        <LuxurySelect
          label="Attendance"
          value={attendanceFilter}
          onChange={(val) => setAttendanceFilter(val)}
          options={[
            { value: 'all', label: 'All Attendance' },
            { value: 'present', label: 'Present Only', badge: 'ENTERED' },
            { value: 'absent', label: 'Absent Only' },
            { value: 'unmarked', label: 'Unmarked Only' }
          ]}
        />

        {setPhotoFilter && (
          <LuxurySelect
            label="Photo"
            value={photoFilter}
            onChange={(val) => setPhotoFilter(val)}
            options={[
              { value: 'all', label: 'All Photos' },
              { value: 'uploaded', label: 'Uploaded Only', badge: 'OK' },
              { value: 'missing', label: 'Missing Photo', badge: 'ALERT' }
            ]}
          />
        )}

        {setDateRangeFilter && (
          <LuxuryDateRangePicker
            label="Date Period"
            dateRange={dateRangeFilter}
            startDate={startDateFilter}
            endDate={endDateFilter}
            onRangeChange={(range, start, end) => {
              setDateRangeFilter(range);
              if (setStartDateFilter) setStartDateFilter(start || '');
              if (setEndDateFilter) setEndDateFilter(end || '');
            }}
          />
        )}

        <LuxurySelect
          label="Per Page"
          value={pageSize}
          onChange={(val) => setPageSize(Number(val))}
          options={[
            { value: '25', label: '25 per page' },
            { value: '50', label: '50 per page' },
            { value: '100', label: '100 per page' }
          ]}
        />
      </div>

      {/* Active Filter Indicators with 1-Tap Reset */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone-100 text-xs">
          <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider mr-1">Active:</span>
          {statusFilter !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold">
              Status: {statusFilter.toUpperCase()}
              <button onClick={() => setStatusFilter('all')} className="hover:text-rose-950 font-black cursor-pointer">×</button>
            </span>
          )}
          {attendanceFilter !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[#047857] text-[11px] font-bold">
              Attendance: {attendanceFilter.toUpperCase()}
              <button onClick={() => setAttendanceFilter('all')} className="hover:text-emerald-950 font-black cursor-pointer">×</button>
            </span>
          )}
          {tierFilter !== 'all' && setTierFilter && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-stone-100 border border-stone-200 text-stone-800 text-[11px] font-bold">
              Tier: {tierFilter}
              <button onClick={() => setTierFilter('all')} className="hover:text-stone-950 font-black cursor-pointer">×</button>
            </span>
          )}
          {photoFilter !== 'all' && setPhotoFilter && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
              Photo: {photoFilter === 'missing' ? 'Missing Photos' : 'Uploaded'}
              <button onClick={() => setPhotoFilter('all')} className="hover:text-amber-950 font-black cursor-pointer">×</button>
            </span>
          )}
          {(dateRangeFilter !== 'all' || startDateFilter || endDateFilter) && setDateRangeFilter && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-stone-100 border border-stone-200 text-stone-800 text-[11px] font-bold">
              Date: {dateRangeFilter === 'today' ? 'Today' : dateRangeFilter === 'yesterday' ? 'Yesterday' : dateRangeFilter === '7d' ? 'Last 7 Days' : dateRangeFilter === '30d' ? 'Last 30 Days' : dateRangeFilter === 'this_month' ? 'This Month' : startDateFilter && endDateFilter ? `${startDateFilter} → ${endDateFilter}` : 'Custom'}
              <button onClick={() => { setDateRangeFilter('all'); if (setStartDateFilter) setStartDateFilter(''); if (setEndDateFilter) setEndDateFilter(''); }} className="hover:text-stone-950 font-black cursor-pointer">×</button>
            </span>
          )}
          {paymentFilter !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-stone-100 border border-stone-200 text-stone-800 text-[11px] font-bold">
              Payment: {paymentFilter.toUpperCase()}
              <button onClick={() => setPaymentFilter('all')} className="hover:text-stone-950 font-black cursor-pointer">×</button>
            </span>
          )}
          {entryTypeFilter !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-stone-100 border border-stone-200 text-stone-800 text-[11px] font-bold">
              Type: {entryTypeFilter === 'team100' ? 'TEAM 100' : entryTypeFilter.toUpperCase()}
              <button onClick={() => setEntryTypeFilter('all')} className="hover:text-stone-950 font-black cursor-pointer">×</button>
            </span>
          )}
          <button
            type="button"
            onClick={handleClearAllFilters}
            className="text-[11px] font-extrabold text-[#881337] hover:underline ml-auto cursor-pointer"
          >
            Clear All
          </button>
        </div>
      )}
    </div>
  );
};
