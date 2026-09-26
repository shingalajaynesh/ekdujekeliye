'use client';

import React from 'react';
import { RefreshCwIcon, CheckIcon, ExternalLinkIcon } from '@/components/Icons';
import { BackupRecordItem } from '@/types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';

interface DatabaseBackupsTabProps {
  backups: BackupRecordItem[];
  loadingBackups: boolean;
  onRefreshBackups: () => void;
}

export function DatabaseBackupsTab({
  backups,
  loadingBackups,
  onRefreshBackups
}: DatabaseBackupsTabProps) {
  return (
    <div className="space-y-6">
      {/* Automation Dashboard Card */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white rounded-3xl p-4 sm:p-6 shadow-xl border border-slate-700/50 space-y-5">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-700/60 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <h3 className="text-base font-extrabold tracking-wide">
                Production Backup Automation Architecture
              </h3>
            </div>
            <p className="text-xs text-slate-300 font-medium mt-1">
              Autonomous Google Apps Script cloud orchestrator with deterministic period idempotency.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-[10px] sm:text-[11px] font-bold">
            <span className="px-3 py-1 bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 rounded-xl whitespace-nowrap">
              Scheduler: Apps Script (11 PM IST)
            </span>
            <span className="px-3 py-1 bg-slate-700/60 border border-slate-600 text-slate-300 rounded-xl whitespace-nowrap">
              Backend Cron: Disabled
            </span>
            <span className="px-3 py-1 bg-purple-500/20 border border-purple-400/40 text-purple-300 rounded-xl whitespace-nowrap">
              Laptop Required: NO
            </span>
          </div>
        </div>

        {/* Tier Status Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Daily Tier */}
          {(() => {
            const daily = backups.find((b) => b.type === 'daily');
            const isV = daily?.status === 'verified';
            return (
              <div className="bg-slate-800/80 border border-slate-700/60 rounded-2xl p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Daily Tier
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[9px] font-extrabold rounded-md uppercase ${
                      isV
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {isV ? '✓ Drive Verified' : daily ? daily.status.toUpperCase() : 'Pending'}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-100">
                  Period: <span className="font-mono text-indigo-300">{daily?.periodKey || '2026-08-28'}</span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono truncate">
                  {daily ? daily.backupId : 'No scheduled run yet'}
                </div>
                <div className="text-[10px] text-slate-400">
                  Frequency: Every calendar night (Asia/Kolkata)
                </div>
              </div>
            );
          })()}

          {/* Weekly Tier */}
          {(() => {
            const weekly = backups.find((b) => b.type === 'weekly');
            const isV = weekly?.status === 'verified';
            return (
              <div className="bg-slate-800/80 border border-slate-700/60 rounded-2xl p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Weekly Tier
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[9px] font-extrabold rounded-md uppercase ${
                      isV
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {isV ? '✓ Drive Verified' : weekly ? weekly.status.toUpperCase() : 'Pending'}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-100">
                  Period: <span className="font-mono text-indigo-300">{weekly?.periodKey || '2026-W35'}</span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono truncate">
                  {weekly ? weekly.backupId : 'Sunday night cascade'}
                </div>
                <div className="text-[10px] text-slate-400">
                  Frequency: Every Sunday night IST
                </div>
              </div>
            );
          })()}

          {/* Monthly Tier */}
          {(() => {
            const monthly = backups.find((b) => b.type === 'monthly');
            const isV = monthly?.status === 'verified';
            return (
              <div className="bg-slate-800/80 border border-slate-700/60 rounded-2xl p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Monthly Tier
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[9px] font-extrabold rounded-md uppercase ${
                      isV
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {isV ? '✓ Drive Verified' : monthly ? monthly.status.toUpperCase() : 'Pending'}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-100">
                  Period: <span className="font-mono text-indigo-300">{monthly?.periodKey || '2026-08'}</span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono truncate">
                  {monthly ? monthly.backupId : '1st of month cascade'}
                </div>
                <div className="text-[10px] text-slate-400">
                  Frequency: 1st of every calendar month IST
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Database Backups Table & Card View */}
      <div className="bg-white border border-slate-200 shadow-xs rounded-2xl overflow-hidden space-y-4 p-4 sm:p-6">
        <div className="flex justify-between items-center border-b border-slate-100 pb-4">
          <div>
            <h3 className="font-extrabold text-slate-900 text-sm">
              Database Snapshots &amp; Cryptographic Manifests
            </h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Every snapshot is compressed via gzip and verified with SHA-256 hashes before Drive archival.
            </p>
          </div>
          <button
            onClick={onRefreshBackups}
            className="p-2 text-slate-500 hover:text-slate-700 bg-slate-100 rounded-xl cursor-pointer"
          >
            <RefreshCwIcon className={`w-4 h-4 ${loadingBackups ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Backup ID / Timestamp</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">SHA-256 Checksum</th>
                <th className="px-4 py-3">Drive Sync</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loadingBackups && backups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    Loading backups...
                  </td>
                </tr>
              ) : backups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    No backup records found.
                  </td>
                </tr>
              ) : (
                backups.map((b) => {
                  const isVerified = b.status === 'verified' && Boolean(b.driveFileId);
                  const isSyncing = b.status === 'pending' || b.status === 'syncing';
                  const isFailed = b.status === 'failed' || b.status === 'sync_failed';

                  return (
                    <tr key={b._id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <span className="font-bold text-slate-900 block font-mono text-[11px]">
                          {b.backupId}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(b.startedAt).toLocaleString()}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase rounded-md bg-purple-50 text-purple-800 border border-purple-200">
                          {b.type}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 text-[9px] font-extrabold uppercase rounded-md border ${
                            isVerified
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : isSyncing
                              ? 'bg-sky-50 text-sky-800 border-sky-200 animate-pulse'
                              : isFailed
                              ? 'bg-red-50 text-red-800 border-red-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {isVerified
                            ? 'DRIVE VERIFIED'
                            : isSyncing
                            ? 'SYNCING'
                            : isFailed
                            ? 'SYNC FAILED'
                            : 'LOCAL ONLY'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {b.size ? `${(b.size / 1024).toFixed(1)} KB` : '...'}
                      </td>
                      <td className="px-4 py-3 font-mono text-[10px] text-slate-500">
                        {b.checksum ? `${b.checksum.slice(0, 14)}...` : 'N/A'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {isVerified ? (
                            <>
                              <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                                <CheckIcon className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                                <span>Google Drive Verified</span>
                              </span>
                              {b.driveFolderId && (
                                <a
                                  href={`https://drive.google.com/drive/folders/${b.driveFolderId}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[10px] font-bold text-purple-700 hover:text-purple-900 underline inline-flex items-center gap-1"
                                >
                                  <span>Open Drive Folder</span>
                                  <ExternalLinkIcon className="w-3 h-3" />
                                </a>
                              )}
                            </>
                          ) : isSyncing ? (
                            <span className="text-[10px] text-sky-600 font-medium">
                              Syncing snapshot to Drive...
                            </span>
                          ) : isFailed ? (
                            <span className="text-[10px] text-red-600 font-medium">
                              Drive sync failed ({b.lastError || 'Error'})
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-medium">
                              Drive sync pending
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile & Tablet Backup Cards */}
        <div className="md:hidden space-y-3">
          {loadingBackups && backups.length === 0 ? (
            <div className="text-center py-12 text-slate-400 font-medium text-xs">
              Loading backups...
            </div>
          ) : backups.length === 0 ? (
            <div className="text-center py-12 text-slate-400 font-medium text-xs">
              No backup records found.
            </div>
          ) : (
            backups.map((b) => {
              const isVerified = b.status === 'verified' && Boolean(b.driveFileId);

              return (
                <div
                  key={b._id}
                  className="p-3.5 bg-slate-50/60 border border-slate-200 rounded-xl space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase rounded-md bg-purple-50 text-purple-800 border border-purple-200">
                      {b.type}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[9px] font-extrabold uppercase rounded-md border inline-flex items-center gap-1 ${
                        isVerified
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {isVerified ? (
                        <>
                          <CheckIcon className="w-3 h-3 text-emerald-600" />
                          <span>Verified</span>
                        </>
                      ) : (
                        b.status.toUpperCase()
                      )}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <span className="font-mono font-bold text-slate-900 text-xs block truncate">
                      {b.backupId}
                    </span>
                    <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                      <span>Size: {b.size ? `${(b.size / 1024).toFixed(1)} KB` : '...'}</span>
                      <span>{formatToDDMMYYYY(b.startedAt)}</span>
                    </div>
                  </div>

                  {isVerified && b.driveFolderId && (
                    <div className="pt-1 border-t border-slate-100">
                      <a
                        href={`https://drive.google.com/drive/folders/${b.driveFolderId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-bold text-purple-700 hover:text-purple-900 underline inline-flex items-center gap-1"
                      >
                        <span>Open in Google Drive</span>
                        <ExternalLinkIcon className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
