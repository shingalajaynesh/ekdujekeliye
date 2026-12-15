'use client';

import React from 'react';

const ChartBarIcon = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" x2="12" y1="20" y2="10" />
    <line x1="18" x2="18" y1="20" y2="4" />
    <line x1="6" x2="6" y1="20" y2="16" />
  </svg>
);

const ListRowsIcon = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" x2="21" y1="6" y2="6" />
    <line x1="8" x2="21" y1="12" y2="12" />
    <line x1="8" x2="21" y1="18" y2="18" />
    <line x1="3" x2="3.01" y1="6" y2="6" />
    <line x1="3" x2="3.01" y1="12" y2="12" />
    <line x1="3" x2="3.01" y1="18" y2="18" />
  </svg>
);

const TrendArrowIcon = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </svg>
);

const CalendarDaysIcon = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
    <line x1="16" x2="16" y1="2" y2="6" />
    <line x1="8" x2="8" y1="2" y2="6" />
    <line x1="3" x2="21" y1="10" y2="10" />
  </svg>
);

const formatDisplayDate = (dateStr: string) => {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parts[0];
      const monthIdx = parseInt(parts[1], 10) - 1;
      const day = parts[2];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${day} ${months[monthIdx] || parts[1]} ${year}`;
    }
  } catch (_) { }
  return dateStr;
};

const formatAxisDate = (dateStr: string) => {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const monthIdx = parseInt(parts[1], 10) - 1;
      const day = parts[2];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${day} ${months[monthIdx] || parts[1]}`;
    }
  } catch (_) { }
  return dateStr.slice(5);
};
/** Overview section 5: daily intake chart and table, with its own day picker and view mode. */
export interface OverviewIntakeVelocitySectionProps {
  dateRange: string;
  isSuperAdmin: boolean;
  roleAccentPill: string;
  timeline: Array<{ date: string; total: number; approved: number }>;
}

export const OverviewIntakeVelocitySection: React.FC<OverviewIntakeVelocitySectionProps> = ({ dateRange, isSuperAdmin, roleAccentPill, timeline }) => {
  // Highest volume day in timeline
  const peakIntakeDay = React.useMemo(() => {
    if (!timeline || timeline.length === 0) return null;
    return [...timeline].sort((a, b) => b.total - a.total)[0];
  }, [timeline]);

  // Max value for timeline chart scaling
  const maxTimelineVal = React.useMemo(() => {
    if (!timeline || timeline.length === 0) return 10;
    const maxVal = Math.max(...timeline.map((t) => t.total), 1);
    return Math.ceil(maxVal * 1.2);
  }, [timeline]);

  // Total timeline intake
  const totalTimelineIntake = React.useMemo(() => {
    return (timeline || []).reduce((acc, t) => acc + t.total, 0);
  }, [timeline]);

  const avgDailyIntake = React.useMemo(() => {
    if (!timeline || timeline.length === 0) return '0.0';
    return (totalTimelineIntake / timeline.length).toFixed(1);
  }, [timeline, totalTimelineIntake]);

  // Mobile & Desktop interactive day inspection & view mode
  const [selectedTimelineDate, setSelectedTimelineDate] = React.useState<string | null>(null);
  const [timelineViewMode, setTimelineViewMode] = React.useState<'chart' | 'table'>('chart');

  // Currently inspected day (defaults to latest entry in timeline)
  const activeTimelineDay = React.useMemo(() => {
    if (!timeline || !Array.isArray(timeline) || timeline.length === 0) return null;
    const valid = timeline.filter(Boolean);
    if (selectedTimelineDate) {
      const found = valid.find((t) => t.date === selectedTimelineDate);
      if (found) return found;
    }
    return valid[valid.length - 1];
  }, [timeline, selectedTimelineDate]);

  // 5. Intake Velocity: Mobile-Engineered Dual-Mode Section
  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
      {/* Header: Title, Scope, Stats & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
        <div>
          <div className="flex items-center gap-2">
            <span className={`text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border whitespace-nowrap ${roleAccentPill}`}>
              Intake Velocity
            </span>
            <span className="text-xs font-semibold text-stone-500 whitespace-nowrap">
              {dateRange === '30d' ? 'Past 30 Days' : dateRange === '7d' ? 'Past 7 Days' : dateRange === 'this_month' ? 'This Month' : 'Daily Volume'}
            </span>
          </div>
          <h2 className="text-lg font-extrabold text-stone-900 tracking-tight mt-1">
            Daily Registration & Approval Volume
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Segmented View Mode Toggle: Chart vs Daily Breakdown */}
          <div className="flex items-center bg-stone-100 p-0.5 rounded-xl border border-stone-200">
            <button
              type="button"
              onClick={() => setTimelineViewMode('chart')}
              className={`px-3 py-1.5 text-xs rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${timelineViewMode === 'chart'
                  ? 'bg-white text-stone-900 shadow-2xs font-extrabold'
                  : 'text-stone-500 hover:text-stone-900 font-bold'
                }`}
            >
              <ChartBarIcon className="w-3.5 h-3.5 text-stone-700" />
              <span>Chart</span>
            </button>
            <button
              type="button"
              onClick={() => setTimelineViewMode('table')}
              className={`px-3 py-1.5 text-xs rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${timelineViewMode === 'table'
                  ? 'bg-white text-stone-900 shadow-2xs font-extrabold'
                  : 'text-stone-500 hover:text-stone-900 font-bold'
                }`}
            >
              <ListRowsIcon className="w-3.5 h-3.5 text-stone-700" />
              <span>Daily Breakdown</span>
              <span className="text-[10px] bg-stone-200 px-1.5 py-0.2 rounded font-mono text-stone-800 font-black">
                {timeline ? timeline.length : 0}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Legend & Summary Stats Row (Original Executive Typography) */}
      <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-bold pt-0.5">
        <span className="flex items-center gap-1.5 text-stone-700 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#9F1239]" /> Daily Inquiries
        </span>
        <span className="flex items-center gap-1.5 text-stone-700 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#047857]" /> Approved Passes
        </span>
        <span className="text-stone-300 hidden sm:inline">|</span>
        <span className="text-stone-600 font-mono whitespace-nowrap">
          Avg: <span className="font-black text-stone-900">{avgDailyIntake}</span> / day
        </span>
        {peakIntakeDay && (
          <span className="text-stone-600 font-mono whitespace-nowrap">
            Peak: <span className="font-black text-[#881337]">{peakIntakeDay.total}</span>
          </span>
        )}
        <span className="text-stone-300 hidden sm:inline">|</span>
        <span className="text-stone-600 font-mono whitespace-nowrap">
          Total: <span className="font-black text-stone-900">{totalTimelineIntake}</span>
        </span>
      </div>

      {/* Selected Day Inspector Strip (Interactive Mobile Tap & Desktop Click) */}
      {activeTimelineDay && (
        <div className="bg-stone-50 border border-stone-200/90 rounded-2xl p-3 sm:p-4">
          <div className="flex items-center justify-between pb-2 border-b border-stone-200/80">
            <div className="flex items-center gap-2">
              <CalendarDaysIcon className="w-4 h-4 text-stone-500 flex-shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold font-mono text-stone-900">
                {formatDisplayDate(activeTimelineDay.date)}
              </span>
            </div>
            {peakIntakeDay && activeTimelineDay.date === peakIntakeDay.date ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg bg-rose-50 text-[#881337] border border-rose-200">
                <TrendArrowIcon className="w-3 h-3 text-[#9F1239]" />
                Peak Volume
              </span>
            ) : (
              <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Selected Day</span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2.5">
            <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-stone-200/90 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9F1239] flex-shrink-0" />
                <span>Inquiries</span>
              </div>
              <div className="text-base sm:text-lg font-black font-mono text-[#881337] mt-1">
                {activeTimelineDay.total}
              </div>
            </div>

            <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-stone-200/90 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                <span className="w-1.5 h-1.5 rounded-full bg-[#047857] flex-shrink-0" />
                <span>Approved</span>
              </div>
              <div className="text-base sm:text-lg font-black font-mono text-[#047857] mt-1">
                {activeTimelineDay.approved}
              </div>
            </div>

            <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-stone-200/90 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                <span>Conversion</span>
              </div>
              <div className="text-base sm:text-lg font-black font-mono text-stone-900 mt-1">
                {activeTimelineDay.total > 0
                  ? `${((activeTimelineDay.approved / activeTimelineDay.total) * 100).toFixed(1)}%`
                  : '0.0%'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Mode 1: Interactive Touch Column Chart */}
      {timelineViewMode === 'chart' && (
        <div className="pt-2">
          {timeline && timeline.length > 0 ? (
            <div className="overflow-x-auto -mx-1 px-1 pb-2 scrollbar-thin" style={{ WebkitOverflowScrolling: 'touch' }}>
              <div className={timeline.length <= 6 ? 'w-full' : 'min-w-[420px] sm:min-w-full'}>
                {/* Bars & Columns Container */}
                <div
                  className={`h-48 sm:h-56 flex items-end px-1 border-b border-stone-200 ${timeline.length <= 6
                      ? 'justify-center gap-3 sm:gap-6'
                      : 'justify-between gap-1.5 sm:gap-2'
                    }`}
                >
                  {timeline.map((item) => {
                    const totalHeightPct = item.total > 0
                      ? Math.max(14, Math.min(100, Math.round((item.total / maxTimelineVal) * 100)))
                      : 0;
                    const approvedHeightPct = item.approved > 0
                      ? Math.max(12, Math.min(100, Math.round((item.approved / maxTimelineVal) * 100)))
                      : 0;
                    const isSelected = activeTimelineDay?.date === item.date;

                    return (
                      <button
                        key={item.date}
                        type="button"
                        onClick={() => setSelectedTimelineDate(item.date)}
                        className={`group flex flex-col items-center h-full justify-end transition-all cursor-pointer focus:outline-none rounded-xl px-1 sm:px-2 pb-1.5 ${timeline.length <= 6 ? 'w-20 sm:w-28' : 'flex-1 min-w-[38px] max-w-[92px]'
                          } ${isSelected
                            ? `bg-stone-100 ring-2 ${isSuperAdmin ? 'ring-purple-700' : 'ring-stone-800'} shadow-xs`
                            : 'hover:bg-stone-50/80'
                          }`}
                        aria-label={`${formatDisplayDate(item.date)}: ${item.total} inquiries, ${item.approved} approved`}
                      >
                        {/* Bars Area */}
                        <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 flex-1 pb-1">
                          {/* Total Inquiries Bar */}
                          <div
                            className="w-3.5 sm:w-4.5 bg-[#9F1239] rounded-t-sm transition-all"
                            style={{ height: `${totalHeightPct}%` }}
                            title={`Inquiries: ${item.total}`}
                          />
                          {/* Approved Passes Bar (Forest Emerald #047857) */}
                          <div
                            className="w-3.5 sm:w-4.5 bg-[#047857] rounded-t-sm transition-all"
                            style={{ height: `${approvedHeightPct}%` }}
                            title={`Approved: ${item.approved}`}
                          />
                        </div>

                        {/* Date Label under Bar */}
                        <span
                          className={`mt-1 font-mono text-center transition-colors whitespace-nowrap block ${isSelected
                              ? 'text-[10px] sm:text-[11px] font-extrabold text-stone-900 bg-stone-200/90 px-1.5 py-0.5 rounded-md'
                              : 'text-[10px] sm:text-[11px] font-bold text-stone-500 group-hover:text-stone-800'
                            }`}
                        >
                          {formatAxisDate(item.date)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-10 text-xs text-stone-400 font-semibold">
              No timeline records available for this period.
            </div>
          )}
        </div>
      )}

      {/* View Mode 2: Clean Professional Table Breakdown */}
      {timelineViewMode === 'table' && (
        <div className="pt-1">
          {timeline && timeline.length > 0 ? (
            <div className="border border-stone-200 rounded-xl overflow-hidden">
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                      <th className="py-2.5 px-3 sm:px-4">Date</th>
                      <th className="py-2.5 px-2 sm:px-3 text-right">Inquiries</th>
                      <th className="py-2.5 px-2 sm:px-3 text-right">Approved</th>
                      <th className="py-2.5 px-2 sm:px-3 text-right">Conversion</th>
                      <th className="py-2.5 px-3 sm:px-4 text-right hidden sm:table-cell">Distribution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-xs">
                    {[...timeline].reverse().map((item) => {
                      const isSelected = activeTimelineDay?.date === item.date;
                      const convRate = item.total > 0 ? ((item.approved / item.total) * 100).toFixed(1) : '0.0';
                      const isPeak = peakIntakeDay && item.date === peakIntakeDay.date;
                      const approvedPct = item.total > 0 ? Math.min(100, (item.approved / item.total) * 100) : 0;
                      const pendingPct = 100 - approvedPct;

                      return (
                        <tr
                          key={item.date}
                          onClick={() => setSelectedTimelineDate(item.date)}
                          className={`cursor-pointer transition-colors ${isSelected ? 'bg-stone-100/90 font-bold' : 'hover:bg-stone-50/80 font-medium'
                            }`}
                        >
                          <td className="py-2.5 px-3 sm:px-4 font-mono font-bold text-stone-900 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span>{item.date}</span>
                              {isPeak && (
                                <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded-md bg-rose-100 text-[#881337] border border-rose-200">
                                  Peak
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-2.5 px-2 sm:px-3 text-right font-mono font-black text-[#881337] whitespace-nowrap">
                            {item.total}
                          </td>

                          <td className="py-2.5 px-2 sm:px-3 text-right font-mono font-black text-[#047857] whitespace-nowrap">
                            {item.approved}
                          </td>

                          <td className="py-2.5 px-2 sm:px-3 text-right font-mono font-extrabold text-stone-800 whitespace-nowrap">
                            {convRate}%
                          </td>

                          <td className="py-2.5 px-3 sm:px-4 text-right hidden sm:table-cell">
                            <div className="w-28 ml-auto bg-stone-100 rounded-sm h-2 overflow-hidden flex">
                              <div className="bg-[#047857] h-full" style={{ width: `${approvedPct}%` }} />
                              <div className="bg-[#9F1239] h-full" style={{ width: `${pendingPct}%` }} />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="text-center py-10 text-xs text-stone-400 font-medium">
              No timeline records available.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
