'use client';

import React from 'react';
import { SearchIcon, DownloadIcon } from '../../../../components/Icons';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { EntryTypeFilter } from '../types';

interface RegistrationsFilterBarProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onOpenAddModal: () => void;
  onOpenExportModal: () => void;
  entryTypeFilter: EntryTypeFilter;
  setEntryTypeFilter: (val: EntryTypeFilter) => void;
  statusFilter: string;
  setStatusFilter: (val: string) => void;
  paymentFilter: string;
  setPaymentFilter: (val: string) => void;
  attendanceFilter: string;
  setAttendanceFilter: (val: string) => void;
  pageSize: number;
  setPageSize: (val: number) => void;
  isStaff?: boolean;
}

export const RegistrationsFilterBar: React.FC<RegistrationsFilterBarProps> = ({
  searchQuery,
  setSearchQuery,
  onOpenAddModal,
  onOpenExportModal,
  entryTypeFilter,
  setEntryTypeFilter,
  statusFilter,
  setStatusFilter,
  paymentFilter,
  setPaymentFilter,
  attendanceFilter,
  setAttendanceFilter,
  pageSize,
  setPageSize,
  isStaff = false
}) => {
  return (
    <div className="bg-white border border-slate-200 shadow-xs rounded-2xl p-3 sm:p-4 md:p-5 space-y-4 w-full min-w-0">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between w-full min-w-0">
        <div className="relative flex-1 flex items-center bg-slate-50 border border-slate-300 focus-within:bg-white focus-within:border-rose-500 rounded-xl px-3 sm:px-4 py-2.5 transition-all min-w-0">
          <SearchIcon className="w-4 h-4 text-slate-500 flex-shrink-0 mr-2 sm:mr-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by token ID, name, or phone..."
            className="w-full min-w-0 bg-transparent border-none text-slate-900 placeholder-slate-400 focus:outline-none text-xs sm:text-sm font-medium"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="text-xs text-slate-400 hover:text-slate-600 font-bold ml-2 p-1 cursor-pointer shrink-0"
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

          {!isStaff && (
            <button
              type="button"
              onClick={onOpenExportModal}
              className="w-full sm:w-auto px-4 py-2.5 min-h-[42px] bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap active:scale-95"
              title="Open Custom Dynamic Export Center"
            >
              <DownloadIcon className="w-4 h-4 flex-shrink-0" />
              <span>Export Center</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Dropdowns with LuxurySelect */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <LuxurySelect
          label="Entry Type"
          value={entryTypeFilter}
          onChange={(val) => setEntryTypeFilter(val as any)}
          options={[
            { value: 'all', label: 'All Entries (Public + VIP)', badge: 'ALL' },
            { value: 'regular', label: 'Public Registrations', badge: 'PUBLIC' },
            { value: 'vip', label: 'VIP Guest Passes', badge: 'VIP' }
          ]}
        />

        <LuxurySelect
          label="Registration Status"
          value={statusFilter}
          onChange={(val) => setStatusFilter(val)}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'pending', label: 'Pending', badge: 'Review' },
            { value: 'approved', label: 'Approved', badge: 'Verified' },
            { value: 'rejected', label: 'Rejected' }
          ]}
        />

        <LuxurySelect
          label="Payment Status"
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
          label="Gate Attendance"
          value={attendanceFilter}
          onChange={(val) => setAttendanceFilter(val)}
          options={[
            { value: 'all', label: 'All Attendance' },
            { value: 'present', label: 'Present Only', badge: 'ENTERED' },
            { value: 'absent', label: 'Absent Only' },
            { value: 'unmarked', label: 'Unmarked Only' }
          ]}
        />

        <LuxurySelect
          label="Page Size"
          value={pageSize}
          onChange={(val) => setPageSize(Number(val))}
          options={[
            { value: '25', label: '25 per page' },
            { value: '50', label: '50 per page' },
            { value: '100', label: '100 per page' }
          ]}
        />
      </div>
    </div>
  );
};
