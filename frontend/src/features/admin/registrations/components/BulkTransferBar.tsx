'use client';

import React from 'react';
import { Program } from '../../../../types';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { formatToDDMMYYYY } from '../../../../utils/dateFormat';

interface BulkTransferBarProps {
  selectedCount: number;
  targetProgramId: string;
  setTargetProgramId: (val: string) => void;
  programs: Program[];
  onBulkMove: () => void;
  onClear: () => void;
}

export const BulkTransferBar: React.FC<BulkTransferBarProps> = ({
  selectedCount,
  targetProgramId,
  setTargetProgramId,
  programs,
  onBulkMove,
  onClear
}) => {
  if (selectedCount === 0) return null;

  return (
    <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
      <div className="text-xs font-bold text-rose-900">
        <span>{selectedCount} registration(s) selected</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
        <div className="w-full sm:w-64 min-w-0">
          <LuxurySelect
            value={targetProgramId}
            onChange={(val) => setTargetProgramId(val)}
            placeholder="-- Target Program Slot --"
            options={programs.map((p) => ({
              value: p.id,
              label: p.name || p.id,
              sublabel: formatToDDMMYYYY(p.date)
            }))}
          />
        </div>
        <button
          onClick={onBulkMove}
          className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer whitespace-nowrap min-h-[38px]"
        >
          Move Selected
        </button>
        <button
          onClick={onClear}
          className="px-3 py-2 bg-white border border-slate-300 text-slate-700 font-bold text-xs rounded-xl cursor-pointer whitespace-nowrap min-h-[38px]"
        >
          Clear
        </button>
      </div>
    </div>
  );
};
