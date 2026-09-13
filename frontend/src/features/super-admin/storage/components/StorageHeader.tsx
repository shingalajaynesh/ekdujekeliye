'use client';

import React from 'react';
import { ArchiveIcon, HourglassIcon, ShieldCheckIcon } from '@/components/Icons';

interface StorageHeaderProps {
  backupNotice: string | null;
  runningBackup: boolean;
  onRunBackup: () => void;
}

export function StorageHeader({
  backupNotice,
  runningBackup,
  onRunBackup
}: StorageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 bg-white border border-slate-200 p-4 sm:p-5 lg:p-6 rounded-2xl shadow-xs min-w-0 w-full">
      <div className="min-w-0 flex-1 w-full">
        <h2 className="text-base sm:text-lg md:text-xl font-extrabold text-slate-900 flex flex-wrap items-center gap-2 leading-tight break-words">
          <ArchiveIcon className="w-5 h-5 text-purple-600 flex-shrink-0" />
          <span>Google Drive Archive &amp; Database Backups</span>
        </h2>
        <p className="text-[11px] sm:text-xs text-slate-500 mt-1 font-medium leading-normal break-words">
          Zero-cost event media archiving directly to Google Drive (5TB) and cryptographic database snapshots.
        </p>
        {backupNotice && (
          <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-xs font-bold break-words">
            <HourglassIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 animate-spin" />
            <span>{backupNotice}</span>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
        <button
          onClick={onRunBackup}
          disabled={runningBackup}
          className="flex-1 sm:flex-none px-4 py-2.5 min-h-[42px] bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap"
        >
          <ShieldCheckIcon className="w-4 h-4 flex-shrink-0" />
          <span>{runningBackup ? 'Generating...' : 'Run Backup Now'}</span>
        </button>
      </div>
    </div>
  );
}
