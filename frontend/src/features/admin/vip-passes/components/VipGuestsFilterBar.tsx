'use client';

import React from 'react';
import { SearchIcon, XIcon } from '@/components/Icons';
import { LuxurySelect } from '@/components/LuxurySelect';
import { VipLinkItem } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { buildDynamicTierOptions } from '@/utils/eventTiers';
import { Submission } from '@/types';

interface VipGuestsFilterBarProps {
  approvalFilter: 'all' | 'approved' | 'pending';
  setApprovalFilter: (f: 'all' | 'approved' | 'pending') => void;
  totalVipCount: number;
  approvedVipCount: number;
  pendingApprovalCount: number;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedProgramId: string;
  onSelectProgram: (val: string) => void;
  sponsorFilter: string;
  setSponsorFilter: (val: string) => void;
  tierFilter: string;
  setTierFilter: (val: string) => void;
  attendanceFilter: string;
  setAttendanceFilter: (val: string) => void;
  programs: Array<{ id: string; slug?: string; name?: string; date?: string; zones?: any[] }>;
  vipLinks: VipLinkItem[];
  vipGuests?: Array<Partial<Submission>>;
}

export function VipGuestsFilterBar({
  approvalFilter,
  setApprovalFilter,
  totalVipCount,
  approvedVipCount,
  pendingApprovalCount,
  searchQuery,
  setSearchQuery,
  selectedProgramId,
  onSelectProgram,
  sponsorFilter,
  setSponsorFilter,
  tierFilter,
  setTierFilter,
  attendanceFilter,
  setAttendanceFilter,
  programs,
  vipLinks,
  vipGuests = []
}: VipGuestsFilterBarProps) {
  const selectedEvent = programs.find(
    (p) => p.id === selectedProgramId || p.slug === selectedProgramId
  );
  const tierOptions = React.useMemo(
    () => buildDynamicTierOptions(selectedEvent, vipGuests),
    [selectedEvent, vipGuests]
  );
  return (
    <div className="space-y-4">
      {/* Approval Status Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold w-fit">
        <button
          type="button"
          onClick={() => setApprovalFilter('all')}
          className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
            approvalFilter === 'all'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          All VIPs ({totalVipCount})
        </button>
        <button
          type="button"
          onClick={() => setApprovalFilter('approved')}
          className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
            approvalFilter === 'approved'
              ? 'bg-white text-emerald-700 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          Approved Passes ({approvedVipCount})
        </button>
        <button
          type="button"
          onClick={() => setApprovalFilter('pending')}
          className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
            approvalFilter === 'pending'
              ? 'bg-white text-amber-900 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Pending Approval ({pendingApprovalCount})</span>
          {pendingApprovalCount > 0 && (
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
          )}
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by VIP name, phone, or Pass ID (e.g. EK06-IP-01)..."
            className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-amber-500 font-medium"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
          <div className="w-full sm:w-56 min-w-0">
            <LuxurySelect
              label="Filter Event Slot"
              value={selectedProgramId}
              onChange={(val) => onSelectProgram(val)}
              options={[
                { value: 'all', label: 'All Event Slots' },
                ...programs.map((p) => ({
                  value: p.id,
                  label: p.name || p.id,
                  sublabel: formatToDDMMYYYY(p.date)
                }))
              ]}
            />
          </div>

          <div className="w-full sm:w-48 min-w-0">
            <LuxurySelect
              label="VIP Sponsor / Link"
              value={sponsorFilter}
              onChange={(val) => setSponsorFilter(val)}
              options={[
                { value: 'all', label: 'All VIP Links' },
                { value: 'TITLE_SPONSOR', label: 'Title Sponsors' },
                { value: 'POWERED_BY', label: 'Powered By' },
                { value: 'CO_POWERED_BY', label: 'Co-Powered By' },
                { value: 'SUPPORTED_BY', label: 'Supported By' },
                { value: 'VIP_GUEST', label: 'VIP Guests' },
                ...vipLinks.map((l) => ({
                  value: l.code,
                  label: l.name,
                  sublabel: l.sponsorName || l.category
                }))
              ]}
            />
          </div>

          <div className="w-full sm:w-44 min-w-0">
            <LuxurySelect
              label="Tier / Zone"
              value={tierFilter}
              onChange={(val) => setTierFilter(val)}
              options={tierOptions}
            />
          </div>

          <div className="w-full sm:w-44 min-w-0">
            <LuxurySelect
              label="Gate Attendance"
              value={attendanceFilter}
              onChange={(val) => setAttendanceFilter(val)}
              options={[
                { value: 'all', label: 'All Attendance' },
                { value: 'present', label: 'Present (Checked In)' },
                { value: 'unmarked', label: 'Unmarked' },
                { value: 'absent', label: 'Absent' }
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
