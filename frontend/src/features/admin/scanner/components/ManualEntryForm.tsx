'use client';

import React from 'react';

interface ManualEntryFormProps {
  manualCode: string;
  setManualCode: (val: string) => void;
  manualLoading: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export const ManualEntryForm: React.FC<ManualEntryFormProps> = ({
  manualCode,
  setManualCode,
  manualLoading,
  onSubmit
}) => {
  return (
    <div className="bg-white border border-stone-200/90 rounded-2xl sm:rounded-3xl p-3 sm:p-4 shadow-xs space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-[10px] sm:text-[11px] font-black text-stone-700 uppercase tracking-wider block">
          Fast Gate Entry Lookup
        </label>
        <span className="text-[9px] font-bold text-stone-400">Phone / Pass ID</span>
      </div>
      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          type="text"
          value={manualCode}
          onChange={(e) => setManualCode(e.target.value)}
          placeholder="Mobile No / Pass ID / Inquiry ID"
          className="flex-1 bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-base sm:text-xs font-bold text-stone-900 placeholder:text-stone-400 focus:bg-white focus:ring-2 focus:ring-rose-500 focus:border-rose-500 focus:outline-none font-mono"
        />
        <button
          type="submit"
          disabled={manualLoading || !manualCode.trim()}
          className="h-10 px-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-2xs flex-shrink-0 flex items-center justify-center"
        >
          {manualLoading ? 'Checking...' : 'Verify'}
        </button>
      </form>
    </div>
  );
};
