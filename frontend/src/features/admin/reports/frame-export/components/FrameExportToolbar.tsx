import React from 'react';
import { SearchIcon, CheckCircleIcon } from '../../../../../components/Icons';
import { LuxurySelect } from '../../../../../components/LuxurySelect';
import { Program } from '../../../../../types/event';
import { PaymentFilter, PrintStatusFilter, TierFilter, TierSummaryItem } from '../types';
import { formatToDDMMYYYY } from '../../../../../utils/dateFormat';

interface FrameExportToolbarProps {
  programs: Program[];
  selectedProgramId: string;
  onSelectProgram: (id: string) => void;
  paymentFilter: PaymentFilter;
  onPaymentFilterChange: (filter: PaymentFilter) => void;
  tierFilter: TierFilter;
  onTierFilterChange: (filter: TierFilter) => void;
  availableTiers: TierSummaryItem[];
  paidCount: number;
  pendingCount: number;
  totalAllCount: number;
  cplSearchQuery: string;
  onSearchChange: (q: string) => void;
  printStatusFilter: PrintStatusFilter;
  onPrintStatusFilterChange: (f: PrintStatusFilter) => void;
  totalCount: number;
  unprintedCount: number;
  modifiedCount: number;
  exportedCount: number;
  onMarkSelectedExported: (status: 'EXPORTED' | 'NOT_EXPORTED') => void;
  selectedCount: number;
  filteredCount: number;
  totalSubmissionsCount: number;
  onSelectAll: () => void;
  onDeselectFiltered: () => void;
  onClearSelection: () => void;
}

export const FrameExportToolbar: React.FC<FrameExportToolbarProps> = ({
  programs,
  selectedProgramId,
  onSelectProgram,
  paymentFilter,
  onPaymentFilterChange,
  tierFilter,
  onTierFilterChange,
  availableTiers,
  paidCount,
  pendingCount,
  totalAllCount,
  cplSearchQuery,
  onSearchChange,
  printStatusFilter,
  onPrintStatusFilterChange,
  totalCount,
  unprintedCount,
  modifiedCount,
  exportedCount,
  onMarkSelectedExported,
  selectedCount,
  filteredCount,
  totalSubmissionsCount,
  onSelectAll,
  onDeselectFiltered,
  onClearSelection
}) => {
  return (
    <div className="p-3 sm:p-4 border-b border-slate-100 bg-slate-50/80 space-y-2.5 shrink-0">
      {/* Responsive Selector Grid: Session, Payment, Tier Select, Search */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
        {/* Program Session Selector */}
        <div className="sm:col-span-3">
          <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
            Event Session Slot
          </label>
          <LuxurySelect
            value={selectedProgramId}
            onChange={(val) => onSelectProgram(val)}
            options={programs.map((p) => ({
              value: p.id,
              label: `${p.name} (${formatToDDMMYYYY(p.date) || 'TBA'})`
            }))}
            variant="outline"
          />
        </div>

        {/* Payment Filter */}
        <div className="sm:col-span-2">
          <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
            Payment Type
          </label>
          <LuxurySelect
            value={paymentFilter}
            onChange={(val) => onPaymentFilterChange(val as PaymentFilter)}
            options={[
              { value: 'PAID', label: 'Paid / Approved', badge: String(paidCount) },
              { value: 'PENDING', label: 'Pending Payment', badge: String(pendingCount) },
              { value: 'ALL', label: 'All Cohort', badge: String(totalAllCount) }
            ]}
            variant="outline"
          />
        </div>

        {/* Tier Pass Category Selector */}
        <div className="sm:col-span-3">
          <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
            Pass Tier / Category
          </label>
          <LuxurySelect
            value={tierFilter}
            onChange={(val) => onTierFilterChange(val)}
            options={availableTiers.map((t) => ({
              value: t.id,
              label: t.name + (t.price ? ` (₹${t.price})` : ''),
              badge: String(t.count)
            }))}
            variant="outline"
          />
        </div>

        {/* Token / Name Search */}
        <div className="sm:col-span-4">
          <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
            Search / Filter Tokens
          </label>
          <div className="relative flex items-center bg-white border border-slate-300 rounded-xl px-2.5 sm:px-3 py-1.5 focus-within:border-rose-500 focus-within:ring-2 focus-within:ring-rose-500/10 transition-all">
            <SearchIcon className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
            <input
              type="text"
              value={cplSearchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Paste tokens, couple name, phone..."
              className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 outline-none font-medium"
            />
            {cplSearchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="text-xs text-slate-400 hover:text-slate-600 p-0.5 font-bold cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tier Quick Pills Bar (Strict Check) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar pt-0.5">
        <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider shrink-0 mr-0.5">
          Tier Filter:
        </span>
        {availableTiers.map((tier) => {
          const isSelected = tierFilter === tier.id;
          const isFrameEligible = tier.hasPhotoFrame;
          return (
            <button
              key={tier.id}
              type="button"
              onClick={() => onTierFilterChange(tier.id)}
              className={`px-2.5 py-1 rounded-xl font-bold transition-all text-xs cursor-pointer shrink-0 flex items-center gap-1.5 active:scale-95 ${
                isSelected
                  ? isFrameEligible
                    ? 'bg-gradient-to-r from-amber-600 to-rose-600 text-white shadow-xs'
                    : 'bg-slate-900 text-white shadow-xs'
                  : isFrameEligible
                  ? 'bg-rose-50/90 hover:bg-rose-100 text-rose-900 border border-rose-200'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
              }`}
              title={tier.badge || tier.name}
            >
              <span>{tier.name}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : isFrameEligible
                    ? 'bg-rose-200 text-rose-900'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {tier.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Print Status Filter Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1.5 border-t border-slate-200/70">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
          <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider shrink-0 mr-0.5">
            Print Status:
          </span>

          <button
            type="button"
            onClick={() => onPrintStatusFilterChange('ALL')}
            className={`px-2.5 py-1 rounded-xl font-bold transition-all text-xs cursor-pointer shrink-0 ${
              printStatusFilter === 'ALL'
                ? 'bg-slate-800 text-white shadow-xs'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
            }`}
          >
            All ({totalCount})
          </button>

          <button
            type="button"
            onClick={() => onPrintStatusFilterChange('UNPRINTED')}
            className={`px-2.5 py-1 rounded-xl font-bold transition-all text-xs cursor-pointer shrink-0 flex items-center gap-1.5 ${
              printStatusFilter === 'UNPRINTED'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200'
            }`}
          >
            <span>New / Unprinted</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                printStatusFilter === 'UNPRINTED' ? 'bg-rose-700 text-white' : 'bg-rose-200 text-rose-800'
              }`}
            >
              {unprintedCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onPrintStatusFilterChange('MODIFIED')}
            className={`px-2.5 py-1 rounded-xl font-bold transition-all text-xs cursor-pointer shrink-0 flex items-center gap-1.5 ${
              printStatusFilter === 'MODIFIED'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
            }`}
          >
            <span>Adjusted</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                printStatusFilter === 'MODIFIED' ? 'bg-amber-700 text-white' : 'bg-amber-200 text-amber-800'
              }`}
            >
              {modifiedCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onPrintStatusFilterChange('EXPORTED')}
            className={`px-2.5 py-1 rounded-xl font-bold transition-all text-xs cursor-pointer shrink-0 flex items-center gap-1.5 ${
              printStatusFilter === 'EXPORTED'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
            }`}
          >
            <span>Already Printed</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                printStatusFilter === 'EXPORTED' ? 'bg-emerald-700 text-white' : 'bg-emerald-200 text-emerald-800'
              }`}
            >
              {exportedCount}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onMarkSelectedExported('EXPORTED')}
            disabled={selectedCount === 0}
            className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 text-emerald-800 border border-emerald-200 rounded-lg font-bold text-xs cursor-pointer flex items-center gap-1"
            title="Manually mark selected as printed"
          >
            <CheckCircleIcon className="w-3 h-3" />
            <span>Mark Printed</span>
          </button>
          <button
            type="button"
            onClick={() => onMarkSelectedExported('NOT_EXPORTED')}
            disabled={selectedCount === 0}
            className="px-2 py-1 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 border border-slate-300 rounded-lg font-bold text-xs cursor-pointer flex items-center gap-1"
            title="Reset selected to unprinted status"
          >
            <span>Reset Status</span>
          </button>
        </div>
      </div>

      {/* Selection Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={onSelectAll}
            className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl font-bold transition-all text-xs cursor-pointer shadow-2xs"
          >
            Select All ({filteredCount})
          </button>
          <button
            type="button"
            onClick={onDeselectFiltered}
            className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl font-bold transition-all text-xs cursor-pointer shadow-2xs"
          >
            Deselect
          </button>
          <button
            type="button"
            onClick={onClearSelection}
            className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-xl font-bold transition-all text-xs cursor-pointer"
          >
            Clear
          </button>
        </div>

        <div className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
          <span>
            Selected: <strong className="text-rose-700">{selectedCount}</strong> / {filteredCount}
          </span>
          {filteredCount !== totalSubmissionsCount && (
            <span className="text-[10px] text-slate-400">({totalSubmissionsCount} total)</span>
          )}
        </div>
      </div>
    </div>
  );
};
