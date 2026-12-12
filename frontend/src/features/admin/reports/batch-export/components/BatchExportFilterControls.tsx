import React from 'react';
import { SearchIcon } from '../../../../../components/Icons';
import { LuxurySelect } from '../../../../../components/LuxurySelect';
import { Program } from '../../../../../types/event';
import { ExportType } from '../types';
import { formatToDDMMYYYY } from '../../../../../utils/dateFormat';

interface BatchExportFilterControlsProps {
  programs: Program[];
  searchQuery: string;
  onSearchChange: (val: string) => void;
  exportProgramId: string;
  onProgramChange: (val: string) => void;
  exportStatus: string;
  onStatusChange: (val: string) => void;
  exportPaymentStatus: string;
  onPaymentStatusChange: (val: string) => void;
  exportAttendance: string;
  onAttendanceChange: (val: string) => void;
  exportType: ExportType;
  onTypeChange: (val: ExportType) => void;
}

export const BatchExportFilterControls: React.FC<BatchExportFilterControlsProps> = ({
  programs,
  searchQuery,
  onSearchChange,
  exportProgramId,
  onProgramChange,
  exportStatus,
  onStatusChange,
  exportPaymentStatus,
  onPaymentStatusChange,
  exportAttendance,
  onAttendanceChange,
  exportType,
  onTypeChange
}) => {
  return (
    <div className="space-y-3 pt-1">
      <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-wider">
        2. Customize Export Scope &amp; Categories
      </label>

      {/* Search Box */}
      <div className="relative">
        <SearchIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Filter by name, phone, or Token ID..."
          className="w-full min-h-[42px] pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-base md:text-xs text-slate-900 focus:outline-none focus:border-rose-500 font-medium"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* Program Slot Selector */}
        <LuxurySelect
          label="Seminar Event Batch"
          value={exportProgramId}
          onChange={(val) => onProgramChange(val)}
          options={[
            { value: '', label: 'All Seminar Slots' },
            ...programs.map((p) => ({
              value: p.id,
              label: p.name,
              sublabel: formatToDDMMYYYY(p.date)
            }))
          ]}
        />

        {/* Registration Status */}
        <LuxurySelect
          label="Registration Status"
          value={exportStatus}
          onChange={(val) => onStatusChange(val)}
          options={[
            { value: 'all', label: 'All Registrations' },
            { value: 'approved', label: 'Approved Passes Only', badge: 'PASS' },
            { value: 'pending', label: 'Pending Verification', badge: 'REVIEW' },
            { value: 'rejected', label: 'Rejected Only' }
          ]}
        />

        {/* Payment Status */}
        <LuxurySelect
          label="Payment Status"
          value={exportPaymentStatus}
          onChange={(val) => onPaymentStatusChange(val)}
          options={[
            { value: 'all', label: 'All Payment States' },
            { value: 'paid', label: 'Paid (Captured)', badge: 'PAID' },
            { value: 'pending', label: 'Pending Payment', badge: 'DUE' },
            { value: 'failed', label: 'Failed / Cancelled' }
          ]}
        />

        {/* Gate Attendance */}
        <LuxurySelect
          label="Gate Attendance"
          value={exportAttendance}
          onChange={(val) => onAttendanceChange(val)}
          options={[
            { value: 'all', label: 'All Attendance' },
            { value: 'present', label: 'Present (Checked In)', badge: 'IN' },
            { value: 'absent', label: 'Absent' },
            { value: 'unmarked', label: 'Unmarked' }
          ]}
        />

        {/* Pass Category / VIP Scope */}
        <div className="sm:col-span-2">
          <LuxurySelect
            label="Pass Category Scope"
            value={exportType}
            onChange={(val) => onTypeChange(val as ExportType)}
            options={[
              { value: 'all', label: 'All Passes (Public Online + VIP Guests)' },
              { value: 'regular', label: 'Online Paid Couples Only', badge: 'PUBLIC' },
              { value: 'vip', label: 'VIP Honorary Guests Only (IP-)', badge: 'VIP' }
            ]}
          />
        </div>
      </div>
    </div>
  );
};
