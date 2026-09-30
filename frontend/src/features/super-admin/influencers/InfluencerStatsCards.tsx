'use client';

import React from 'react';
import { InfluencerStats } from '../../../types/influencer';
import {
  VideoIcon,
  CameraIcon,
  ClockIcon,
  CheckCircleIcon
} from '../../../components/Icons';

interface InfluencerStatsCardsProps {
  stats: InfluencerStats;
}

export const InfluencerStatsCards: React.FC<InfluencerStatsCardsProps> = ({ stats }) => {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* 1. Total Creators */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center flex-shrink-0">
          <VideoIcon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
            Total Creators
          </p>
          <div className="flex items-baseline gap-2">
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {stats.total}
            </h3>
            <span className="text-[10px] text-slate-400 font-semibold truncate hidden sm:inline">
              ઇન્ફ્લુએન્સર્સ
            </span>
          </div>
        </div>
      </div>

      {/* 2. Shoot Stage (Pending / Scheduled) */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center flex-shrink-0">
          <CameraIcon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wider truncate">
            Shoot Stage
          </p>
          <div className="flex items-baseline gap-2">
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {stats.shootPending}
            </h3>
            <span className="text-[10px] text-amber-600 font-semibold truncate">
              શૂટ બાકી/નિયત
            </span>
          </div>
        </div>
      </div>

      {/* 3. Editing Stage (In Progress) */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center flex-shrink-0">
          <ClockIcon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider truncate">
            Editing Stage
          </p>
          <div className="flex items-baseline gap-2">
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {stats.editingPending}
            </h3>
            <span className="text-[10px] text-indigo-600 font-semibold truncate">
              એડિટિંગ ચાલુ
            </span>
          </div>
        </div>
      </div>

      {/* 4. Posted Live */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center flex-shrink-0">
          <CheckCircleIcon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider truncate">
            Live Posted
          </p>
          <div className="flex items-baseline gap-2">
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {stats.postedLive}
            </h3>
            <span className="text-[10px] text-emerald-600 font-semibold truncate">
              {stats.completionRate}% લાઈવ
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
