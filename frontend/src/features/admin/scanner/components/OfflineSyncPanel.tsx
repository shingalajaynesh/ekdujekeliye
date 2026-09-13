'use client';

import React from 'react';
import {
  ShieldCheckIcon,
  CheckIcon,
  RefreshCwIcon
} from '../../../../components/Icons';
import { PreparedEventData } from '../../../../services/scannerDb';

interface OfflineSyncPanelProps {
  preparedEvent: PreparedEventData | null;
  isPrepping: boolean;
  isOnline: boolean;
  prepSuccessMessage: string | null;
  pendingCount: number;
  syncedCount: number;
  conflictCount: number;
  isSyncing: boolean;
  onPrepareOffline: () => void;
  onSyncScans: () => void;
}

export const OfflineSyncPanel: React.FC<OfflineSyncPanelProps> = ({
  preparedEvent,
  isPrepping,
  isOnline,
  prepSuccessMessage,
  pendingCount,
  syncedCount,
  conflictCount,
  isSyncing,
  onPrepareOffline,
  onSyncScans
}) => {
  return (
    <div className="bg-white border border-stone-200/90 rounded-3xl p-4 sm:p-5 shadow-xs space-y-3.5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h4 className="text-xs font-extrabold text-stone-800 uppercase tracking-wider">
            Offline Gate Readiness
          </h4>
          <p className="text-[11px] text-stone-500 mt-0.5 font-medium">
            {preparedEvent ? `Cached: ${preparedEvent.eventName}` : 'No offline roster cached'}
          </p>
        </div>
        <button
          type="button"
          onClick={onPrepareOffline}
          disabled={isPrepping || !isOnline}
          className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 border border-stone-300 disabled:opacity-40 text-stone-800 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
        >
          <ShieldCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
          <span>{isPrepping ? 'Preparing...' : 'Prepare Offline'}</span>
        </button>
      </div>

      {prepSuccessMessage && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs p-2.5 rounded-xl font-bold flex items-center gap-1.5">
          <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
          <span>{prepSuccessMessage}</span>
        </div>
      )}

      {/* Sync Status Bar */}
      <div className="flex items-center justify-between pt-3 border-t border-stone-100 text-xs flex-wrap gap-2">
        <div className="space-y-0.5">
          <span className="font-bold text-stone-700 block">
            Pending Scans: <strong className="text-amber-700 font-mono">{pendingCount}</strong>
          </span>
          <span className="text-[10px] text-stone-400">
            Synced: {syncedCount} &bull; Conflicts: {conflictCount}
          </span>
        </div>

        <button
          type="button"
          onClick={onSyncScans}
          disabled={isSyncing || pendingCount === 0 || !isOnline}
          className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
        >
          <RefreshCwIcon className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? 'Syncing...' : `Sync Batch (${pendingCount})`}</span>
        </button>
      </div>
    </div>
  );
};
