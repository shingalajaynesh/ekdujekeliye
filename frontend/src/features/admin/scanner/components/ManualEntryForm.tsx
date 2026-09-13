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
    <div className="bg-white border border-stone-200/90 rounded-3xl p-4 sm:p-5 shadow-xs space-y-2.5">
      <label className="text-[11px] font-extrabold text-stone-700 uppercase tracking-wider block">
        Fast Gate Entry: Mobile No / Pass ID / Inquiry Lookup
      </label>
      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          type="text"
          value={manualCode}
          onChange={(e) => setManualCode(e.target.value)}
          placeholder="Mobile No (e.g. 9876543210), Inquiry ID, or Pass ID"
          className="flex-1 bg-stone-50 border border-stone-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-stone-900 placeholder:text-stone-400 focus:ring-2 focus:ring-rose-500 focus:border-rose-500 focus:outline-none font-mono"
        />
        <button
          type="submit"
          disabled={manualLoading || !manualCode.trim()}
          className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow-sm flex-shrink-0"
        >
          {manualLoading ? 'Checking...' : 'Verify'}
        </button>
      </form>
    </div>
  );
};
