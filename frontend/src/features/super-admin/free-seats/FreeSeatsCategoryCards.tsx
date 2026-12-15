import type { FreeSeatStats } from '../../../types/freeSeats';
import type { Program } from '../../../types/event';
import { LinkIcon, UsersIcon } from '../../../components/Icons';

export interface FreeSeatsCategoryCardsProps {
  stats: FreeSeatStats;
  activeEvent: Program | undefined;
}

export function FreeSeatsCategoryCards({ stats, activeEvent }: FreeSeatsCategoryCardsProps) {
  return (
    <>
      {/* Dynamic Category Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-slate-500/10 via-slate-50 to-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
              Active Links
            </span>
            <LinkIcon className="w-4 h-4 text-slate-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
            {stats.totalLinks}
          </div>
          <p className="text-[11px] text-slate-600 font-medium">
            {activeEvent ? activeEvent.name : 'પસંદ કરેલ ઇવેન્ટની લિંક્સ'}
          </p>
        </div>

        {(stats.zoneBreakdown || []).map((zStat) => (
          <div
            key={zStat.key}
            className="bg-gradient-to-br from-blue-500/10 via-blue-50/40 to-white p-4 sm:p-5 rounded-2xl border border-blue-200 shadow-xs space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-800 bg-blue-100 px-2 py-0.5 rounded-full truncate">
                {zStat.label}
              </span>
              {zStat.price !== null && zStat.price > 0 && (
                <span className="text-xs font-bold text-blue-950 shrink-0">
                  ₹{Number(zStat.price).toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <div className="text-2xl sm:text-3xl font-black text-blue-950 font-mono">
              {zStat.linkCount}
            </div>
            <p className="text-[11px] text-blue-700 font-medium">
              Claimed: <strong>{zStat.claimedSeats}</strong> couple passes
            </p>
          </div>
        ))}

        <div className="bg-gradient-to-br from-rose-500/10 via-rose-50 to-white p-4 sm:p-5 rounded-2xl border border-rose-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-800 bg-rose-100 px-2 py-0.5 rounded-full">
              Total Claimed
            </span>
            <UsersIcon className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-950 font-mono">
            {stats.totalClaimedSeats}
          </div>
          <p className="text-[11px] text-rose-700 font-medium">
            કુલ રજીસ્ટર્ડ ફ્રી કપલ પાસ
          </p>
        </div>
      </div>
    </>
  );
}
