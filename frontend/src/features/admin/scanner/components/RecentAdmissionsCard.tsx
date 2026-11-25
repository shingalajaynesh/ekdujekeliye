'use client';

import React from 'react';
import { ScanDisplayResult } from '../types';
import { resolveDisplayImageUrl } from '../../../../utils/mediaPresets';

interface RecentAdmissionsCardProps {
  recentScans: ScanDisplayResult[];
  emptyMessage?: string;
}

/**
 * Shared Recent Gate Admissions feed used across Admin Scanner & Garuda Guard views.
 */
export const RecentAdmissionsCard: React.FC<RecentAdmissionsCardProps> = ({
  recentScans,
  emptyMessage = 'No gate admissions recorded yet.'
}) => {
  return (
    <div className="bg-white border border-stone-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-2.5">
      <div className="flex items-center justify-between border-b border-stone-100 pb-2">
        <div className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              recentScans.length > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-stone-300'
            }`}
          />
          <h3 className="text-xs font-black text-stone-900 uppercase tracking-wider">
            Recent Gate Admissions ({recentScans.length})
          </h3>
        </div>
        <span className="text-[10px] text-stone-400 font-bold">Latest First</span>
      </div>

      {recentScans.length === 0 ? (
        <p className="text-[11px] text-stone-400 italic py-3 text-center">{emptyMessage}</p>
      ) : (
        <div className="space-y-2 max-h-[220px] overflow-y-auto divide-y divide-stone-100">
          {recentScans.map((scan, idx) => {
            const thumbSrc = scan.couplePhoto ? resolveDisplayImageUrl(scan.couplePhoto, 'thumbnail') : '';
            const isOffline = scan.type === 'VALID_OFFLINE';
            return (
              <div key={scan.passId || scan.inquiryId || idx} className="pt-2 first:pt-0 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={scan.coupleName || 'Couple'}
                      className="w-8 h-8 rounded-full object-cover border border-stone-200 flex-shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs font-black flex-shrink-0">
                      ✓
                    </div>
                  )}
                  <div className="min-w-0">
                    <span className="text-xs font-black text-stone-900 truncate block">
                      {scan.coupleName || 'Couple Guest'}
                    </span>
                    <div className="flex items-center gap-1.5 text-[10px] text-stone-500">
                      <span className="font-mono font-bold text-stone-700">
                        {scan.inquiryId || scan.passId}
                      </span>
                      {scan.zoneName && (
                        <>
                          <span>•</span>
                          <span className="text-rose-700 font-bold truncate max-w-[100px]">{scan.zoneName}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end flex-shrink-0">
                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded border ${
                      isOffline
                        ? 'text-amber-800 bg-amber-50 border-amber-200/70'
                        : 'text-emerald-700 bg-emerald-50 border-emerald-200/60'
                    }`}
                  >
                    {isOffline ? 'OFFLINE' : 'ADMITTED'}
                  </span>
                  <span className="text-[9px] text-stone-400 font-mono mt-0.5">
                    {scan.timestamp}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
