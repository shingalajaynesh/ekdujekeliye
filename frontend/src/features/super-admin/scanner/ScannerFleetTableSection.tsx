import React from 'react';
import type { ScannerStationData } from '../../admin/scanner/types';
import { ShieldCheckIcon, RefreshCwIcon, CameraIcon, Trash2Icon } from '../../../components/Icons';

export interface ScannerFleetTableSectionProps {
  searchQuery: string;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  setSelectedGateFilter: React.Dispatch<React.SetStateAction<string>>;
  selectedGateFilter: string;
  dynamicGates: string[];
  loading: boolean;
  filteredStations: ScannerStationData[];
  handleOpenAdd: () => void;
  dynamicTierOptions: { id: string; label: string; gate?: string | undefined; }[];
  handleRegenerateStationPin: (station: ScannerStationData) => Promise<void>;
  handleOpenPairing: (station: ScannerStationData) => Promise<void>;
  handleOpenEdit: (station: ScannerStationData) => void;
  handleDeleteStation: (station: ScannerStationData) => Promise<void>;
}

export function ScannerFleetTableSection({ searchQuery, setSearchQuery, setSelectedGateFilter, selectedGateFilter, dynamicGates, loading, filteredStations, handleOpenAdd, dynamicTierOptions, handleRegenerateStationPin, handleOpenPairing, handleOpenEdit, handleDeleteStation }: ScannerFleetTableSectionProps) {
  return (
    <>
      {/* 3. Station Fleet Table & Search Controls */}
      <div className="bg-white border border-stone-200/90 rounded-3xl p-5 shadow-xs space-y-4">
        {/* Search & Gate Filters */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="w-full sm:w-72">
            <input
              type="text"
              placeholder="Search by scanner #, gate, or name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-medium text-stone-900 focus:bg-white focus:outline-rose-600"
            />
          </div>

          {/* Gate Selector Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1">
            <button
              type="button"
              onClick={() => setSelectedGateFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                selectedGateFilter === 'ALL'
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              All Gates
            </button>
            {dynamicGates.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGateFilter(g)}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition-all cursor-pointer ${
                  selectedGateFilter === g
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Fleet Grid */}
        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-stone-500 space-y-2">
            <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <span>Loading Garuda Scanner Fleet...</span>
          </div>
        ) : filteredStations.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mx-auto">
              <ShieldCheckIcon className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-stone-600">No scanner stations found matching your criteria.</p>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-4 py-2 bg-stone-900 text-white font-bold text-xs rounded-xl cursor-pointer"
            >
              Add First Scanner
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredStations.map((st) => {
              const quotaPercent = st.quota > 0 ? Math.min(100, ((st.admittedCount || 0) / st.quota) * 100) : 0;
              const isFull = st.quota > 0 && (st.admittedCount || 0) >= st.quota;
              const isNear = st.quota > 0 && quotaPercent >= 80 && !isFull;

              return (
                <div
                  key={st.stationNumber}
                  className={`border rounded-2xl p-4 transition-all relative flex flex-col justify-between space-y-3 bg-white shadow-xs hover:shadow-md ${
                    isFull
                      ? 'border-rose-400 bg-rose-50/20'
                      : isNear
                      ? 'border-amber-400 bg-amber-50/20'
                      : 'border-stone-200'
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-base font-black text-stone-950 font-mono">
                          #{String(st.stationNumber).padStart(2, '0')}
                        </span>
                        <span className="text-[11px] font-bold text-stone-700 bg-stone-100 px-2 py-0.5 rounded-md border border-stone-200">
                          {st.gate}
                        </span>
                      </div>
                      <span className="text-[10px] text-stone-500 font-bold block truncate max-w-[180px]">
                        {st.name}
                      </span>
                    </div>

                    <span
                      className={`text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider ${
                        st.status === 'PAUSED'
                          ? 'bg-stone-100 text-stone-600'
                          : isFull
                          ? 'bg-rose-100 text-rose-800'
                          : isNear
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {st.status === 'PAUSED' ? 'Paused' : isFull ? 'Quota Full' : isNear ? 'Near Limit' : 'Active'}
                    </span>
                  </div>

                  {/* Quota Progress */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono font-bold">
                      <span className="text-stone-500 text-[10px]">Admitted:</span>
                      <span className="text-stone-900">
                        {st.admittedCount || 0}
                        {st.quota > 0 && (
                          <span className="text-stone-400 text-[10px] font-normal"> / {st.quota}</span>
                        )}
                      </span>
                    </div>

                    {st.quota > 0 && (
                      <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isFull ? 'bg-rose-600' : isNear ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${quotaPercent}%` }}
                        />
                      </div>
                    )}

                    {/* Tiers Badge */}
                    <div className="text-[9px] font-bold text-stone-500 pt-1 truncate">
                      Categories: {st.allowedTiers && st.allowedTiers.length > 0 && !st.allowedTiers.includes('ALL')
                        ? st.allowedTiers.map((tId) => dynamicTierOptions.find((o) => o.id === tId)?.label || tId).join(', ')
                        : 'All Categories'}
                    </div>

                    {/* Station PIN & Guard Details */}
                    <div className="bg-stone-50 border border-stone-200/80 rounded-xl p-2 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-stone-500 font-bold">Station PIN:</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-black text-rose-700 tracking-wider text-xs bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200/50">
                            {st.pin || '----'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRegenerateStationPin(st)}
                            className="text-stone-400 hover:text-stone-700 p-1 transition-colors cursor-pointer"
                            title="Regenerate PIN"
                          >
                            <RefreshCwIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-stone-600 font-bold truncate pt-0.5 border-t border-stone-200/50">
                        <span className="text-stone-400 font-medium">Guard:</span>
                        <span className="truncate max-w-[140px]">
                          {st.operatorPhone ? `${st.operatorName || 'Guard'} (${st.operatorPhone})` : 'Not Paired Yet'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenPairing(st)}
                      className="flex-1 py-1.5 bg-stone-900 hover:bg-stone-800 text-white font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 transition-all shadow-xs cursor-pointer"
                      title="Pair Security Guard Phone via QR"
                    >
                      <CameraIcon className="w-3 h-3 text-rose-400" />
                      <span>Pair Guard</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEdit(st)}
                      className="px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-[11px] transition-all cursor-pointer"
                      title="Edit Quota & Gate"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteStation(st)}
                      className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
                      title="Delete Station"
                    >
                      <Trash2Icon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
