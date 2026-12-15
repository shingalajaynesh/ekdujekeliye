'use client';

import React from 'react';
import { OverviewScannerHealth } from '../hooks/useDashboardMetrics';
import type { IntakeFeedFilter } from './OverviewRecentIntakeSection';
import { useAdmin } from '../../context/AdminContext';

/** Overview section 6: city spread, gate attendance and photo readiness. */
export interface OverviewCityGateSectionProps {
  attendanceRate: number;
  awaitingArrivalCouples: number;
  canViewScanner: boolean;
  cityStats: Array<{ city: string; count: number; percentage: number }>;
  photoCompletionRate: number;
  photosMissing: number;
  photosUploaded: number;
  presentCount: number;
  roleAccentBar: string;
  roleAccentPill: string;
  scannerHealth: OverviewScannerHealth | null;
  setIntakeFilter: React.Dispatch<React.SetStateAction<IntakeFeedFilter>>;
}

export const OverviewCityGateSection: React.FC<OverviewCityGateSectionProps> = ({ attendanceRate, awaitingArrivalCouples, canViewScanner, cityStats, photoCompletionRate, photosMissing, photosUploaded, presentCount, roleAccentBar, roleAccentPill, scannerHealth, setIntakeFilter }) => {
  const { setActiveSection } = useAdmin();
  // 6. Geographic & Gate Attendance Deep Dive (2 Columns)
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Geographic / City Distribution */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div>
            <span className={`text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border ${roleAccentPill}`}>
              Audience Source
            </span>
            <h3 className="text-base font-extrabold text-stone-900 tracking-tight mt-1">
              Regional Distribution Breakdown
            </h3>
          </div>
          <span className="text-xs font-semibold text-stone-400">
            {cityStats.length} Clusters
          </span>
        </div>

        <div className="space-y-3">
          {cityStats.length > 0 ? (
            cityStats.map((c) => (
              <div key={c.city} className="space-y-1">
                <div className="flex justify-between items-baseline text-xs font-bold">
                  <span className="text-stone-800">{c.city}</span>
                  <span className="font-mono text-stone-600">
                    {c.count} couples <span className="text-stone-400 font-normal">({c.percentage}%)</span>
                  </span>
                </div>
                <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${roleAccentBar}`}
                    style={{ width: `${Math.max(4, c.percentage)}%` }}
                  />
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-6 text-xs text-stone-400 font-semibold">
              No city data for this view yet
            </div>
          )}
        </div>
      </div>

      {/* Gate Admission Throughput & Photo Verification */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#047857] bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200">
              Gate Pacing & Readiness
            </span>
            <h3 className="text-base font-extrabold text-stone-900 tracking-tight mt-1">
              Admission Turnstile & Photo Sync
            </h3>
          </div>
          {canViewScanner && (
            <button
              type="button"
              onClick={() => setActiveSection('scanner')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-bold transition-all cursor-pointer"
            >
              <span>Launch QR Scanner</span>
              <svg className="w-3.5 h-3.5 text-stone-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
              </svg>
            </button>
          )}
        </div>

        {/* Gate Attendance Numbers */}
        <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-stone-700">Gate Turnstile Sync</span>
            <span className="text-xs font-black font-mono text-[#15803d]">{presentCount} Admitted</span>
          </div>
          <div className="w-full bg-stone-200 rounded-full h-2.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#15803d] transition-all"
              style={{ width: `${Math.min(100, attendanceRate)}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-semibold text-stone-500">
            <span>{presentCount} couples checked-in</span>
            <span>{awaitingArrivalCouples} couples awaiting arrival</span>
          </div>
          {scannerHealth && (
            <div className="pt-2 border-t border-stone-200/80 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                {scannerHealth.totalStations > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-white border border-stone-200 text-stone-700">
                    Stations Active: <span className="font-mono text-[#15803d]">{scannerHealth.activeStations}/{scannerHealth.totalStations}</span>
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-md bg-white border border-stone-200 text-stone-700">
                  Duplicates Blocked: <span className="font-mono text-amber-700">{scannerHealth.duplicateScans}</span>
                </span>
                {scannerHealth.activeDevices > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-white border border-stone-200 text-stone-700">
                    Live Scanners (30m): <span className="font-mono">{scannerHealth.activeDevices}</span>
                  </span>
                )}
              </div>

              {scannerHealth.recentCheckIns.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400 block">
                    Latest Gate Check-Ins
                  </span>
                  <div className="space-y-1">
                    {scannerHealth.recentCheckIns.map((scan, idx) => (
                      <div
                        key={scan.scanId || scan.inquiryId || `scan-${idx}`}
                        className="flex items-center justify-between gap-2 text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-stone-200/80"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-bold text-stone-900">{scan.coupleName || scan.inquiryId || 'Couple'}</span>
                          <span className="text-stone-400 mx-1">&bull;</span>
                          <span className="text-stone-500">{scan.gate || 'Gate Entrance'}</span>
                        </div>
                        <span className="font-mono text-[10px] text-stone-500 shrink-0">
                          {scan.timestamp
                            ? new Date(scan.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
                            : 'Just now'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Photo Readiness Breakdown */}
        <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-stone-700">Couple Photo Personalization</span>
            <span className="text-xs font-black font-mono text-[#047857]">{photoCompletionRate}% Complete</span>
          </div>
          <div className="w-full bg-stone-200 rounded-full h-2.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#047857] transition-all"
              style={{ width: `${Math.min(100, photoCompletionRate)}%` }}
            />
          </div>
          <div className="flex justify-between items-center text-[11px] font-semibold">
            <span className="text-[#047857]">{photosUploaded} Photos Uploaded</span>
            {photosMissing > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setIntakeFilter('missing_photo');
                  const el = document.getElementById('live-intake-feed');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="text-[#9F1239] font-bold hover:underline cursor-pointer inline-flex items-center gap-1"
                title="Filter live intake feed by missing photos"
              >
                <span>{photosMissing} Missing Photos</span>
                <span className="text-[9px] bg-rose-100 text-[#881337] px-1.5 py-0.5 rounded border border-rose-200 uppercase font-black">
                  Filter Feed ↓
                </span>
              </button>
            ) : (
              <span className="text-[#047857]">All Photos Uploaded</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
