'use client';

import React from 'react';
import { MediaStorageSummary } from '@/types';

interface StorageMediaEngineMonitorProps {
  mediaSummary: MediaStorageSummary | null;
}

export function StorageMediaEngineMonitor({
  mediaSummary
}: StorageMediaEngineMonitorProps) {
  if (!mediaSummary) return null;

  return (
    <div className="bg-gradient-to-r from-purple-900 to-indigo-900 text-white rounded-2xl p-5 shadow-xs space-y-3">
      <div className="flex flex-wrap justify-between items-center gap-2 border-b border-purple-700/50 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <h3 className="font-extrabold text-sm uppercase tracking-wider text-purple-100">
            Media Storage Engine &amp; Recovery Monitor
          </h3>
        </div>
        <span className="text-[11px] font-mono text-purple-200">
          Protected Active Assets: <strong>{mediaSummary.protectedActiveAssets}</strong> (EK06, EK07, EK08)
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 pt-1 text-center">
        <div className="bg-purple-950/40 rounded-xl p-2.5 border border-purple-700/30">
          <span className="text-[10px] text-purple-300 font-bold block uppercase">Cloudinary Active</span>
          <span className="text-xl font-extrabold text-white">{mediaSummary.cloudinaryActiveEvents} Events</span>
        </div>
        <div className="bg-purple-950/40 rounded-xl p-2.5 border border-purple-700/30">
          <span className="text-[10px] text-purple-300 font-bold block uppercase">Total Cloudinary</span>
          <span className="text-xl font-extrabold text-amber-300">{mediaSummary.cloudinaryAssetCount} Assets</span>
        </div>
        <div className="bg-purple-950/40 rounded-xl p-2.5 border border-purple-700/30">
          <span className="text-[10px] text-amber-300 font-bold block uppercase">Cloudflare R2 Active</span>
          <span className="text-xl font-extrabold text-amber-400">{mediaSummary.totalR2ActiveAssets || 0} Assets</span>
        </div>
        <div className="bg-purple-950/40 rounded-xl p-2.5 border border-purple-700/30">
          <span className="text-[10px] text-purple-300 font-bold block uppercase">Drive Archived</span>
          <span className="text-xl font-extrabold text-white">{mediaSummary.driveArchivedEvents} Events</span>
        </div>
        <div className="bg-purple-950/40 rounded-xl p-2.5 border border-purple-700/30">
          <span className="text-[10px] text-purple-300 font-bold block uppercase">Verified in Drive</span>
          <span className="text-xl font-extrabold text-emerald-400">{mediaSummary.verifiedArchiveCount} Files</span>
        </div>
        <div className="bg-purple-950/40 rounded-xl p-2.5 border border-purple-700/30">
          <span className="text-[10px] text-purple-300 font-bold block uppercase">Pending Archive</span>
          <span className="text-xl font-extrabold text-sky-300">{mediaSummary.pendingArchiveCount}</span>
        </div>
        <div className="bg-purple-950/40 rounded-xl p-2.5 border border-purple-700/30">
          <span className="text-[10px] text-purple-300 font-bold block uppercase">Failed Archive</span>
          <span className="text-xl font-extrabold text-rose-400">{mediaSummary.failedArchiveCount}</span>
        </div>
        <div className="bg-purple-950/40 rounded-xl p-2.5 border border-purple-700/30">
          <span className="text-[10px] text-purple-300 font-bold block uppercase">Cleanup Eligible</span>
          <span className="text-xl font-extrabold text-emerald-300">{mediaSummary.cleanupEligibleCount}</span>
        </div>
      </div>
    </div>
  );
}
