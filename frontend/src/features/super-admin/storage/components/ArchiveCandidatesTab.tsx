'use client';

import React from 'react';
import {
  RefreshCwIcon,
  CameraIcon,
  CheckIcon,
  ShieldCheckIcon,
  HourglassIcon,
  CogIcon,
  XIcon
} from '@/components/Icons';
import { ArchiveCandidate } from '@/types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';

interface ArchiveCandidatesTabProps {
  candidates: ArchiveCandidate[];
  loadingCandidates: boolean;
  operatingEventId: string | null;
  onRefreshCandidates: () => void;
  onStartArchive: (eventId: string) => void;
  onPauseArchive: (eventId: string) => void;
  onResumeArchive: (eventId: string) => void;
}

export function ArchiveCandidatesTab({
  candidates,
  loadingCandidates,
  operatingEventId,
  onRefreshCandidates,
  onStartArchive,
  onPauseArchive,
  onResumeArchive
}: ArchiveCandidatesTabProps) {
  return (
    <div className="bg-white border border-slate-200 shadow-xs rounded-2xl p-4 sm:p-6 space-y-4">
      <div className="flex justify-between items-center border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-extrabold text-slate-900 text-sm">
            Completed &amp; Historical Event Candidates
          </h3>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Manage Google Drive archive lifecycle and verified Cloudinary storage recovery.
          </p>
        </div>
        <button
          onClick={onRefreshCandidates}
          className="p-2 text-slate-500 hover:text-slate-700 bg-slate-100 rounded-xl cursor-pointer"
        >
          <RefreshCwIcon className={`w-4 h-4 ${loadingCandidates ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="divide-y divide-slate-100">
        {candidates.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">No event records found.</p>
        ) : (
          candidates.map((cand) => {
            const isArchiving = cand.archiveStatus === 'ARCHIVING';
            const isPaused = cand.archiveStatus === 'PAUSED';
            const isCompletedArchive =
              cand.archiveStatus === 'COMPLETED' ||
              (cand.archivedAssets >= cand.eligibleCouplePhotos &&
                cand.eligibleCouplePhotos > 0 &&
                (cand.queuedAssets || 0) === 0 &&
                (cand.copyingAssets || 0) === 0);

            return (
              <div
                key={cand.id}
                className={`py-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-4 rounded-xl transition-colors border ${
                  isArchiving
                    ? 'bg-purple-50/40 border-purple-200'
                    : isCompletedArchive
                    ? 'bg-emerald-50/20 border-emerald-100'
                    : 'hover:bg-slate-50/60 border-slate-100'
                }`}
              >
                <div className="space-y-1.5 flex-1 min-w-0 w-full">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 text-sm truncate">{cand.name}</span>
                    <span className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-700 font-bold rounded-md uppercase">
                      {cand.city} &bull; {formatToDDMMYYYY(cand.date)}
                    </span>
                    {cand.isProtected && (
                      <span className="text-[10px] px-2 py-0.5 bg-blue-100 text-blue-800 font-extrabold rounded-md uppercase tracking-wider border border-blue-200 inline-flex items-center gap-1">
                        <ShieldCheckIcon className="w-3 h-3 text-blue-700" />
                        <span>ACTIVE EVENT</span>
                      </span>
                    )}
                    {cand.r2ActiveAssets !== undefined && cand.r2ActiveAssets > 0 && (
                      <span className="text-[10px] px-2 py-0.5 bg-amber-100 text-amber-900 font-extrabold rounded-md uppercase tracking-wider border border-amber-300">
                        R2 ACTIVE ({cand.r2ActiveAssets}/{cand.eligibleCouplePhotos})
                      </span>
                    )}
                    {/* Historical Viewer Indicator */}
                    <span
                      className={`text-[10px] px-2 py-0.5 font-extrabold rounded-md uppercase whitespace-nowrap ${
                        cand.historicalViewer === 'DRIVE'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : cand.r2ActiveAssets && cand.r2ActiveAssets > 0
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : 'bg-purple-100 text-purple-800 border border-purple-300'
                      }`}
                    >
                      Viewer:{' '}
                      {cand.r2ActiveAssets && cand.r2ActiveAssets > 0
                        ? 'R2 STANDARD'
                        : cand.historicalViewer || 'CLOUDINARY'}
                    </span>
                    {/* Cleanup Status Badge */}
                    <span
                      className={`text-[10px] px-2 py-0.5 font-extrabold rounded-md uppercase whitespace-nowrap ${
                        cand.cleanupStatus === 'PROTECTED'
                          ? 'bg-blue-50 text-blue-700 border border-blue-300'
                          : cand.cleanupStatus === 'READY'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                          : cand.cleanupStatus === 'REVIEW_REQUIRED'
                          ? 'bg-rose-50 text-rose-800 border border-rose-300'
                          : 'bg-amber-50 text-amber-800 border border-amber-300'
                      }`}
                    >
                      Cleanup: {cand.cleanupStatus || (cand.isProtected ? 'PROTECTED' : 'READY')}
                    </span>
                    {isArchiving && (
                      <span className="text-[10px] px-2.5 py-0.5 bg-purple-600 text-white font-extrabold rounded-full uppercase tracking-wider animate-pulse whitespace-nowrap">
                        CURRENT ARCHIVE
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-500 flex items-center gap-4 flex-wrap">
                    {cand.r2ActiveAssets !== undefined && cand.r2ActiveAssets > 0 && (
                      <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                        R2 Active: <strong>{cand.r2ActiveAssets} assets</strong>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <CameraIcon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      Cloudinary:{' '}
                      <strong>
                        {cand.cloudinaryAssetsCount ?? cand.eligibleCouplePhotos} assets (~
                        {cand.estimatedSizeMB} MB)
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CheckIcon className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                      Drive: <strong className="text-emerald-700">{cand.archivedAssets} verified</strong>
                    </span>
                    {cand.cleanupEligible !== undefined && cand.cleanupEligible > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheckIcon className="w-3.5 h-3.5 text-purple-600 flex-shrink-0" />
                        Eligible Deletes:{' '}
                        <strong className="text-purple-700">{cand.cleanupEligible}</strong>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <HourglassIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" /> Queued:{' '}
                      <strong className="text-amber-700">{cand.queuedAssets}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CogIcon className="w-3.5 h-3.5 text-sky-600 flex-shrink-0" /> Copying:{' '}
                      <strong className="text-sky-700">{cand.copyingAssets || 0}</strong>
                    </span>
                    {cand.failedAssets !== undefined && cand.failedAssets > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <XIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" /> Failed:{' '}
                        <strong className="text-rose-700">{cand.failedAssets}</strong>
                      </span>
                    )}
                  </div>

                  {/* R2 Migration Progress for Protected/Active Events */}
                  {cand.isProtected && cand.eligibleCouplePhotos > 0 && (
                    <div className="w-full max-w-md pt-1">
                      <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                        <span className="text-amber-800">R2 Active Migration Progress</span>
                        <span className="text-amber-900 font-extrabold">
                          {cand.r2ActiveAssets || 0} / {cand.eligibleCouplePhotos} (
                          {cand.r2ProgressPercent || 0}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-amber-200">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
                          style={{ width: `${cand.r2ProgressPercent || 0}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Google Drive Archive Progress for Historical Events */}
                  {!cand.isProtected && cand.eligibleCouplePhotos > 0 && (
                    <div className="w-full max-w-md pt-1">
                      <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                        <span>Archive Progress</span>
                        <span>
                          {cand.archivedAssets} / {cand.eligibleCouplePhotos} (
                          {cand.progressPercent ||
                            Math.min(
                              100,
                              Math.round((cand.archivedAssets / cand.eligibleCouplePhotos) * 100)
                            )}
                          %)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-purple-600 to-emerald-500 transition-all duration-300"
                          style={{
                            width: `${
                              cand.progressPercent ||
                              Math.min(
                                100,
                                Math.round((cand.archivedAssets / cand.eligibleCouplePhotos) * 100)
                              )
                            }%`
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 self-end md:self-center flex-wrap">
                  {!cand.isCompleted ? (
                    <span className="px-3 py-1.5 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold">
                      Upcoming Event
                    </span>
                  ) : isCompletedArchive ? (
                    <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-extrabold flex items-center gap-1 whitespace-nowrap">
                      ✓ Drive Archive Complete
                    </span>
                  ) : isArchiving ? (
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1.5 bg-purple-100 text-purple-700 rounded-xl text-xs font-extrabold animate-pulse">
                        Archiving...
                      </span>
                      <button
                        onClick={() => onPauseArchive(cand.id)}
                        disabled={operatingEventId === cand.id}
                        className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl text-xs font-bold border border-amber-200 cursor-pointer"
                      >
                        Pause
                      </button>
                    </div>
                  ) : isPaused ? (
                    <button
                      onClick={() => onResumeArchive(cand.id)}
                      disabled={operatingEventId === cand.id}
                      className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
                    >
                      Resume Archive
                    </button>
                  ) : (
                    <button
                      onClick={() => onStartArchive(cand.id)}
                      disabled={operatingEventId === cand.id}
                      className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer whitespace-nowrap"
                    >
                      Start Drive Archive
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
