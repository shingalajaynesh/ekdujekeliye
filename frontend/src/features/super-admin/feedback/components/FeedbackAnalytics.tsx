'use client';

import React from 'react';
import { FeedbackStats } from '@/types/feedback';
import { CONNECTION_LABELS, TAKEAWAY_LABELS } from '../constants';

interface FeedbackAnalyticsProps {
  stats: FeedbackStats;
}

export function FeedbackAnalytics({ stats }: FeedbackAnalyticsProps) {
  if (!stats || stats.totalSubmitted <= 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Marital Connection & Bond Impact */}
      <div className="p-5 bg-white border border-slate-200/90 rounded-2xl shadow-2xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <span className="text-xs font-extrabold text-slate-900">
            Marital Connection &amp; Bond Impact (સંબંધ પર પ્રભાવ)
          </span>
          <span className="text-[11px] text-slate-400 font-medium">
            {stats.totalSubmitted} total couples
          </span>
        </div>

        <div className="space-y-2">
          {Object.entries(CONNECTION_LABELS).map(([key, label]) => {
            const count = stats.connectionBreakdown[key] || 0;
            const pct =
              stats.totalSubmitted > 0
                ? Math.round((count / stats.totalSubmitted) * 100)
                : 0;
            return (
              <div key={key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    {label.eng}{' '}
                    <span className="text-[11px] text-slate-400 font-normal">
                      ({label.guj})
                    </span>
                  </span>
                  <span className="font-extrabold text-slate-700">
                    {count} <span className="text-slate-400 text-[10px]">({pct}%)</span>
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-rose-800 h-2 rounded-full transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Takeaways Valued by Couples */}
      <div className="p-5 bg-white border border-slate-200/90 rounded-2xl shadow-2xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <span className="text-xs font-extrabold text-slate-900">
            Most Valued Takeaways (મુખ્ય મુદ્દાઓ)
          </span>
          <span className="text-[11px] text-slate-400 font-medium">Frequency Count</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {Object.entries(TAKEAWAY_LABELS).map(([key, label]) => {
            const freq = stats.takeawaysFrequency[key] || 0;
            return (
              <div
                key={key}
                className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-800 block truncate">
                    {label.eng}
                  </span>
                  <span className="text-[10px] text-slate-500 block truncate">
                    {label.guj}
                  </span>
                </div>
                <span className="px-2 py-0.5 text-xs font-extrabold bg-white border border-slate-200 rounded-lg text-slate-800 flex-shrink-0 shadow-2xs">
                  {freq}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
