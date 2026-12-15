import type { Team100Stats } from '../../../types/team100';
import { UsersIcon, CheckCircleIcon, TrendingUpIcon, AwardIcon } from '../../../components/Icons';

export interface Team100StatsCardsProps {
  isSuperAdmin: boolean;
  stats: Team100Stats;
  totalRevenueSum: number;
  totalAllocatedSeats: number;
}

export function Team100StatsCards({ isSuperAdmin, stats, totalRevenueSum, totalAllocatedSeats }: Team100StatsCardsProps) {
  return (
    <>
      {/* KPI Stats Overview Cards */}
      <div className={`grid grid-cols-2 md:grid-cols-3 ${isSuperAdmin ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3.5`}>
        {/* Total Ambassadors */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Ambassadors
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <UsersIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{stats.totalMembers}</span>
            <span className="text-[11px] font-semibold text-slate-500">/ 100 Goal</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Appointed ambassadors</p>
        </div>

        {/* Active Members */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
              Active Ambassadors
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <CheckCircleIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-700">{stats.activeMembers}</span>
            <span className="text-[11px] font-semibold text-emerald-600">સક્રિય સભ્યો</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Actively sharing links</p>
        </div>

        {/* Confirmed Couples */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">
              Confirmed Couples
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
              <UsersIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-rose-700">{stats.totalCouples}</span>
            <span className="text-[11px] font-semibold text-rose-600">યુગલો નોંધાયા</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Cash &amp; confirmed</p>
        </div>

        {/* Total Revenue Generated (Super Admin / Krishna Only) */}
        {isSuperAdmin && (
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">
                Total Revenue (કુલ આવક)
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                <TrendingUpIcon className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
              <span className="text-xl sm:text-2xl font-black text-emerald-800">
                ₹{totalRevenueSum.toLocaleString('en-IN')}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1">Ambassador cash &amp; passes</p>
          </div>
        )}

        {/* Total Allocated Seats Quota */}
        <div className={`bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs relative overflow-hidden ${isSuperAdmin ? 'col-span-2 md:col-span-1' : ''}`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">
              Seat Quota (Allocated)
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <AwardIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{totalAllocatedSeats}</span>
            <span className="text-[11px] font-semibold text-slate-500">Seats</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Option C confirmed limit</p>
        </div>
      </div>
    </>
  );
}
