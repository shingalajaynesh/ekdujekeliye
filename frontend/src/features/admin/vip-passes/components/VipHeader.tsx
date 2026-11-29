'use client';

import React from 'react';
import { SparklesIcon, DownloadIcon } from '@/components/Icons';

interface VipHeaderProps {
  onOpenIssueModal: () => void;
  onOpenExportModal: () => void;
  canIssue?: boolean;
  canExport?: boolean;
}

export function VipHeader({
  onOpenIssueModal,
  onOpenExportModal,
  canIssue = true,
  canExport = true
}: VipHeaderProps) {
  return (
    <div className="bg-white border border-slate-200/90 shadow-xs rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <SparklesIcon className="w-5 h-5 text-amber-500 flex-shrink-0" />
            <span>VIP &amp; Honorary Guest Passes</span>
          </h2>
          <span className="px-2.5 py-0.5 bg-amber-50 text-amber-900 border border-amber-300 text-[10px] font-extrabold rounded-full uppercase tracking-wider">
            VIP Admission
          </span>
        </div>
        <p className="text-slate-500 text-xs mt-1 font-medium">
          Manage honorary guests, invitees, and special passes with instant digital pass issuance and gate verification.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 w-full sm:w-auto">
        {canIssue && (
          <button
            onClick={onOpenIssueModal}
            className="flex-1 sm:flex-none px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-extrabold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95"
          >
            <span>+ Issue New VIP Pass</span>
          </button>
        )}
        {canExport && (
          <button
            onClick={onOpenExportModal}
            className="flex-1 sm:flex-none px-4 py-2.5 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-extrabold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95"
            title="Open Master Export Center for VIP Passes"
          >
            <DownloadIcon className="w-4 h-4 flex-shrink-0" />
            <span>Export Center</span>
          </button>
        )}
      </div>
    </div>
  );
}
