'use client';

import React from 'react';
import { ViewMode } from '../types';

interface ViewModeSwitcherProps {
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  totalSubmissions: number;
}

export const ViewModeSwitcher: React.FC<ViewModeSwitcherProps> = ({
  viewMode,
  setViewMode,
  totalSubmissions
}) => {
  return (
    <div className="flex bg-slate-200/70 p-1.5 rounded-2xl gap-2 shadow-inner">
      <button
        onClick={() => setViewMode('all')}
        className={`flex-1 py-2.5 text-center rounded-xl text-xs font-bold transition-all cursor-pointer ${
          viewMode === 'all' ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        All Registrations ({totalSubmissions})
      </button>
      <button
        onClick={() => setViewMode('duplicates')}
        className={`flex-1 py-2.5 text-center rounded-xl text-xs font-bold transition-all cursor-pointer ${
          viewMode === 'duplicates' ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        Duplicate Inquiries
      </button>
      <button
        onClick={() => setViewMode('trash')}
        className={`flex-1 py-2.5 text-center rounded-xl text-xs font-bold transition-all cursor-pointer ${
          viewMode === 'trash' ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        Trash Bin
      </button>
    </div>
  );
};
