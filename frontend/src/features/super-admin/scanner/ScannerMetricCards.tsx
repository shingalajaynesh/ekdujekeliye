import type { ScannerStationData } from '../../admin/scanner/types';
import { CheckCircleIcon, AlertTriangleIcon } from '../../../components/Icons';

export interface ScannerMetricCardsProps {
  totalAdmittedAll: number;
  eventPresentCount: number;
  activeCount: number;
  stations: ScannerStationData[];
  totalDuplicatesAll: number;
}

export function ScannerMetricCards({ totalAdmittedAll, eventPresentCount, activeCount, stations, totalDuplicatesAll }: ScannerMetricCardsProps) {
  return (
    <>
      {/* 2. Top Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Admitted */}
        <div className="bg-white border border-stone-200 rounded-3xl p-4 shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
            Total Attendees Admitted
          </span>
          <div className="text-2xl sm:text-3xl font-black font-mono text-stone-900">
            {Math.max(totalAdmittedAll, eventPresentCount).toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
            <CheckCircleIcon className="w-3.5 h-3.5" />
            <span>Live across all gates</span>
          </span>
        </div>

        {/* Active Guard Stations */}
        <div className="bg-white border border-stone-200 rounded-3xl p-4 shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
            Active Guard Stations
          </span>
          <div className="text-2xl sm:text-3xl font-black font-mono text-stone-900">
            {activeCount} <span className="text-sm font-normal text-stone-400">/ {stations.length}</span>
          </div>
          <span className="text-[11px] text-stone-600 font-bold">
            {stations.length - activeCount === 0 ? 'All stations active' : `${stations.length - activeCount} paused`}
          </span>
        </div>

        {/* Duplicates Blocked */}
        <div className="bg-white border border-stone-200 rounded-3xl p-4 shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
            Duplicate Attempts Blocked
          </span>
          <div className="text-2xl sm:text-3xl font-black font-mono text-amber-700">
            {totalDuplicatesAll}
          </div>
          <span className="text-[11px] text-amber-800 font-bold flex items-center gap-1">
            <AlertTriangleIcon className="w-3.5 h-3.5" />
            <span>Yellow warnings caught</span>
          </span>
        </div>

        {/* Rapid Deployment */}
        <div className="bg-white border border-stone-200 rounded-3xl p-4 shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
            Temporary Guard Portal
          </span>
          <div className="text-sm font-black font-mono text-purple-900 truncate">
            /0703/garuda
          </div>
          <p className="text-[10px] text-stone-500 font-medium">
            Guards connect via QR code with zero passwords or admin access.
          </p>
        </div>
      </div>
    </>
  );
}
