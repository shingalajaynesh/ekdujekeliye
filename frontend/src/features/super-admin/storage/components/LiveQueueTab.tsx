'use client';

import React from 'react';
import { MediaArchiveJob } from '@/types';

interface LiveQueueTabProps {
  jobs: MediaArchiveJob[];
  totalJobs: number;
  jobsPage: number;
  jobsTotalPages: number;
  jobStatusFilter: string;
  onJobStatusFilterChange: (val: string) => void;
  loadingJobs: boolean;
  jobsSummary: any;
  onRetryFailed: () => void;
  onPageChange: (p: number) => void;
}

export function LiveQueueTab({
  jobs,
  totalJobs,
  jobsPage,
  jobsTotalPages,
  jobStatusFilter,
  onJobStatusFilterChange,
  loadingJobs,
  jobsSummary,
  onRetryFailed,
  onPageChange
}: LiveQueueTabProps) {
  return (
    <div className="bg-white border border-slate-200 shadow-xs rounded-2xl overflow-hidden space-y-4 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-extrabold text-slate-900 text-sm">
            Real-Time Media Asset State Machine
          </h3>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Atomic state machine: QUEUED &rarr; COPYING &rarr; VERIFIED &rarr; ARCHIVED
          </p>
        </div>
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <select
            value={jobStatusFilter}
            onChange={(e) => onJobStatusFilterChange(e.target.value)}
            className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900 flex-1 sm:flex-none min-h-[38px]"
          >
            <option value="all">All Statuses</option>
            <option value="QUEUED">QUEUED</option>
            <option value="COPYING">COPYING</option>
            <option value="VERIFIED">VERIFIED</option>
            <option value="FAILED">FAILED</option>
          </select>
          {jobsSummary.FAILED > 0 && (
            <button
              onClick={onRetryFailed}
              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold rounded-xl border border-amber-200 cursor-pointer min-h-[38px] whitespace-nowrap"
            >
              Retry Failed ({jobsSummary.FAILED})
            </button>
          )}
        </div>
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Registration / File</th>
              <th className="px-4 py-3">Drive Original</th>
              <th className="px-4 py-3">Operational Thumbnail</th>
              <th className="px-4 py-3">Cloudinary Original</th>
              <th className="px-4 py-3">Archive Status</th>
              <th className="px-4 py-3">Size</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {loadingJobs && jobs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                  Loading jobs...
                </td>
              </tr>
            ) : jobs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                  No archive jobs recorded.
                </td>
              </tr>
            ) : (
              jobs.map((job) => {
                const isVerifiedDrive = Boolean(
                  job.driveFileId && (job.status === 'VERIFIED' || job.status === 'ARCHIVED')
                );
                const hasThumb = Boolean(job.operationalThumbnailUrl);
                const originalStatus = job.cloudinaryOriginalStatus || 'ACTIVE';

                return (
                  <tr key={job._id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <span className="font-bold text-slate-900 block">{job.filename}</span>
                      <span className="text-[10px] text-purple-700 font-mono font-bold">
                        {job.registrationId || 'N/A'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px]">
                      {isVerifiedDrive ? (
                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                          ✓ Verified{' '}
                          <span className="text-slate-400 font-normal">
                            ({job.driveFileId?.slice(0, 10)}...)
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">Pending Drive archive</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {hasThumb ? (
                        <div className="flex items-center gap-2">
                          <img
                            src={job.operationalThumbnailUrl}
                            alt="Thumb"
                            className="w-8 h-8 rounded-lg object-cover border border-slate-200 shadow-2xs"
                          />
                          <span className="text-emerald-700 font-bold text-[10px]">
                            ✓ Cloudinary
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[10px]">Not generated</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-[9px] font-bold rounded-md uppercase ${
                          originalStatus === 'DELETED'
                            ? 'bg-slate-100 text-slate-600 border border-slate-200'
                            : originalStatus === 'DELETE_READY'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {originalStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-[9px] font-bold rounded-md uppercase ${
                          job.status === 'VERIFIED'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : job.status === 'FAILED'
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : job.status === 'COPYING'
                            ? 'bg-blue-50 text-blue-800 border border-blue-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-[11px]">
                      {job.originalSize ? `${(job.originalSize / 1024).toFixed(1)} KB` : '...'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile & Tablet Card View (< md screens) */}
      <div className="md:hidden space-y-3">
        {loadingJobs && jobs.length === 0 ? (
          <div className="text-center py-12 text-slate-400 font-medium text-xs">
            Loading jobs...
          </div>
        ) : jobs.length === 0 ? (
          <div className="text-center py-12 text-slate-400 font-medium text-xs">
            No archive jobs recorded.
          </div>
        ) : (
          jobs.map((job) => {
            const isVerifiedDrive = Boolean(
              job.driveFileId && (job.status === 'VERIFIED' || job.status === 'ARCHIVED')
            );
            const hasThumb = Boolean(job.operationalThumbnailUrl);

            return (
              <div
                key={job._id}
                className="p-3.5 bg-slate-50/60 border border-slate-200 rounded-xl space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 min-w-0">
                  <div className="flex-1 min-w-0">
                    <span className="font-mono font-bold text-purple-700 text-xs">
                      {job.registrationId || 'N/A'}
                    </span>
                    <span className="font-semibold text-slate-800 text-xs block truncate">
                      {job.filename}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[9px] font-bold rounded-md uppercase whitespace-nowrap shrink-0 ${
                      job.status === 'VERIFIED'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : job.status === 'FAILED'
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : job.status === 'COPYING'
                        ? 'bg-blue-50 text-blue-800 border border-blue-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {job.status}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>Drive: {isVerifiedDrive ? '✓ Verified' : 'Pending'}</span>
                  <span>
                    Size: {job.originalSize ? `${(job.originalSize / 1024).toFixed(1)} KB` : '...'}
                  </span>
                  {hasThumb && <span className="text-emerald-700 font-bold">✓ Thumbnail</span>}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {jobsTotalPages > 1 && (
        <div className="flex justify-between items-center pt-4 border-t border-slate-100 text-xs text-slate-600">
          <span>
            Page {jobsPage} of {jobsTotalPages}
          </span>
          <div className="flex gap-2">
            <button
              disabled={jobsPage <= 1}
              onClick={() => onPageChange(jobsPage - 1)}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg font-bold cursor-pointer"
            >
              Previous
            </button>
            <button
              disabled={jobsPage >= jobsTotalPages}
              onClick={() => onPageChange(jobsPage + 1)}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg font-bold cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
