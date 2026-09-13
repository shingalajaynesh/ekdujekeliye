'use client';

import React from 'react';
import { DatabaseStats } from '@/types';

interface StorageMetricsProps {
  resources: any;
  dbStats: DatabaseStats | null;
  jobsSummary: {
    QUEUED: number;
    COPYING: number;
    VERIFIED: number;
    FAILED: number;
    CLEANED_CLOUDINARY?: number;
  };
}

export function StorageMetrics({
  resources,
  dbStats,
  jobsSummary
}: StorageMetricsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
      {/* Cloudinary Quota */}
      <div className="p-4 sm:p-5 lg:p-6 bg-white border border-slate-200 rounded-2xl space-y-1 shadow-xs">
        <div className="flex justify-between items-center">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
            Cloudinary Media
          </span>
          {resources?.cloudinary?.status && (
            <span
              className={`px-2 py-0.5 text-[9px] font-extrabold rounded-md uppercase ${
                resources.cloudinary.status === 'SAFE'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {resources.cloudinary.status}
            </span>
          )}
        </div>
        <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 block truncate">
          {resources?.cloudinary?.creditsUsed !== undefined
            ? `${resources.cloudinary.creditsUsed} / 25`
            : 'Active'}
        </span>
        <span className="text-[10px] sm:text-[11px] text-slate-500 font-medium block truncate">
          {resources?.cloudinary?.cleanedAssetsCount ? (
            <span className="text-emerald-700 font-semibold">
              ✓ {resources.cloudinary.cleanedAssetsCount} old photos purged from Cloudinary
            </span>
          ) : (
            `Credits • ${
              resources?.cloudinary?.storageMB
                ? `${resources.cloudinary.storageMB} MB stored`
                : 'Active'
            }`
          )}
        </span>
      </div>

      {/* Google Drive Status */}
      <div className="p-4 sm:p-5 lg:p-6 bg-white border border-slate-200 rounded-2xl space-y-1 shadow-xs">
        <div className="flex justify-between items-center">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
            Google Drive Archive
          </span>
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
        </div>
        <span className="text-xl sm:text-2xl font-extrabold text-purple-700 block truncate">
          5TB Dedicated
        </span>
        <span className="text-[10px] sm:text-[11px] text-slate-500 font-medium block truncate">
          Apps Script Worker Ready
        </span>
      </div>

      {/* MongoDB Atlas Free Tier */}
      <div className="p-4 sm:p-5 lg:p-6 bg-white border border-slate-200 rounded-2xl space-y-1 shadow-xs">
        <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider block">
          MongoDB Storage
        </span>
        <span className="text-xl sm:text-2xl font-extrabold text-slate-900 block truncate">
          {dbStats
            ? `${Number(dbStats.storageSizeMB ?? dbStats.dataSizeMB ?? 0).toFixed(1)} MB`
            : '...'}
        </span>
        <span className="text-[10px] sm:text-[11px] text-slate-500 font-medium block truncate">
          {dbStats
            ? `${(
                (Number(dbStats.storageSizeMB ?? dbStats.dataSizeMB ?? 0) /
                  Number(dbStats.totalLimitMB || 512)) *
                100
              ).toFixed(1)}% of 512 MB Free Limit`
            : '...'}
        </span>
      </div>

      {/* Archive Queue Health */}
      <div className="p-4 sm:p-5 lg:p-6 bg-white border border-slate-200 rounded-2xl space-y-1 shadow-xs">
        <div className="flex justify-between items-center">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider block">
            Archive Worker Queue
          </span>
          {(jobsSummary.CLEANED_CLOUDINARY || 0) > 0 ||
          (resources?.cloudinary?.cleanedAssetsCount || 0) > 0 ? (
            <span className="px-2 py-0.5 text-[9px] font-extrabold rounded-md uppercase bg-purple-50 text-purple-700 border border-purple-200">
              {jobsSummary.CLEANED_CLOUDINARY || resources?.cloudinary?.cleanedAssetsCount} Purged
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2.5 mt-1">
          <div>
            <span className="text-xl sm:text-2xl font-extrabold text-emerald-600">
              {jobsSummary.VERIFIED || 0}
            </span>
            <span className="text-[9px] sm:text-[10px] text-slate-400 block font-bold">
              VERIFIED
            </span>
          </div>
          <div className="border-l border-slate-200 pl-2.5">
            <span className="text-xl sm:text-2xl font-extrabold text-amber-600">
              {jobsSummary.QUEUED || 0}
            </span>
            <span className="text-[9px] sm:text-[10px] text-slate-400 block font-bold">
              QUEUED
            </span>
          </div>
          <div className="border-l border-slate-200 pl-2.5">
            <span className="text-xl sm:text-2xl font-extrabold text-purple-600">
              {jobsSummary.CLEANED_CLOUDINARY ||
                resources?.cloudinary?.cleanedAssetsCount ||
                0}
            </span>
            <span className="text-[9px] sm:text-[10px] text-slate-400 block font-bold">
              CLEANED
            </span>
          </div>
          {jobsSummary.FAILED > 0 && (
            <div className="border-l border-slate-200 pl-2.5">
              <span className="text-xl sm:text-2xl font-extrabold text-red-600">
                {jobsSummary.FAILED}
              </span>
              <span className="text-[9px] sm:text-[10px] text-slate-400 block font-bold">
                FAILED
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
