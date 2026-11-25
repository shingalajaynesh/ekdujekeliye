'use client';

import React from 'react';
import { Program } from '../../../../types';
import { RadioIcon } from '../../../../components/Icons';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { ServerGateStats } from '../types';
import { formatToDDMMYYYY } from '../../../../utils/dateFormat';

interface ScannerMeshHeaderProps {
  isOnline: boolean;
  deviceId: string;
  activeEventId: string;
  onSelectEvent: (id: string) => void;
  programs: Program[];
  serverStats: ServerGateStats | null;
  selectedGate?: string;
  onSelectGate?: (gate: string) => void;
}

export const ScannerMeshHeader: React.FC<ScannerMeshHeaderProps> = ({
  isOnline,
  deviceId,
  activeEventId,
  onSelectEvent,
  programs,
  serverStats,
  selectedGate = 'All Gates',
  onSelectGate
}) => {
  const totalConfirmed = serverStats?.totalConfirmed || 0;
  const presentCount = serverStats?.presentCount || 0;
  const turnoutPercent = totalConfirmed > 0 ? ((presentCount / totalConfirmed) * 100).toFixed(1) : '0';
  const activeGateDevices = serverStats?.activeDeviceCount || 1;
  const currentProgram = programs.find((p) => p.id === activeEventId || p.slug === activeEventId);
  const dynamicGates = React.useMemo(() => {
    const zones = currentProgram?.zones || [];
    return Array.from(
      new Set(
        zones
          .map((z) => String(z.gate || '').trim())
          .filter((g) => g && g !== 'All Gates' && g !== 'Gate Other')
      )
    );
  }, [currentProgram]);
  const eventCategories = React.useMemo(() => {
    if (!currentProgram?.hasZones || !Array.isArray(currentProgram.zones)) return [];
    return currentProgram.zones.map((z) => z.name).filter(Boolean);
  }, [currentProgram]);

  return (
    <div className="bg-white border border-stone-200/90 rounded-3xl p-4 sm:p-5 shadow-xs space-y-3.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full shadow-xs ${
              isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
            }`}
          />
          <div className="flex items-center gap-1.5">
            <span className="font-black text-[11px] tracking-wider uppercase text-stone-800">
              {isOnline ? 'Live Gate Online' : 'Offline Mode (Local PWA)'}
            </span>
            {isOnline && (
              <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1">
                <RadioIcon className="w-3 h-3 text-emerald-700 animate-pulse" />
                <span>{activeGateDevices} {activeGateDevices === 1 ? 'Device' : 'Devices'} Connected</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-stone-500 font-bold uppercase">Scanner ID:</span>
          <span className="font-mono text-[10px] text-rose-700 font-bold bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-200/60">
            {deviceId}
          </span>
        </div>
      </div>

      {/* Dynamic Event Gate / Common Entrance Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-bold text-stone-500 uppercase tracking-wider gap-2 flex-wrap">
          <span>{dynamicGates.length > 0 ? 'Scanner Assigned Gate:' : 'Venue Entry Mode:'}</span>
          <span className="text-rose-600 font-extrabold">
            {dynamicGates.length > 0 ? selectedGate : 'Single Common Entry (All Gates)'}
          </span>
        </div>
        {dynamicGates.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {['All Gates', ...dynamicGates].map((gate) => {
              const isCurrent = selectedGate === gate;
              return (
                <button
                  key={gate}
                  type="button"
                  onClick={() => onSelectGate?.(gate)}
                  className={`px-3 py-1.5 text-xs font-black rounded-xl transition-all cursor-pointer text-center ${
                    isCurrent
                      ? 'bg-stone-900 text-white shadow-xs scale-[1.02]'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200/80 hover:text-stone-900'
                  }`}
                >
                  {gate}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-stone-50 border border-stone-200/80 rounded-xl px-3 py-2 flex items-center justify-between flex-wrap gap-1.5 text-[11px]">
            <span className="font-bold text-stone-700">No separate entry gates for this event</span>
            {eventCategories.length > 0 && (
              <span className="text-[10px] font-extrabold text-rose-700">
                Categories: {eventCategories.join(' • ')}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Selected Event Display & LuxurySelect Dropdown */}
      <div className="space-y-1">
        <LuxurySelect
          label="Active Seminar Batch"
          value={activeEventId}
          onChange={(val) => onSelectEvent(val)}
          options={programs.map((p) => ({
            value: p.id,
            label: p.name || p.id,
            sublabel: formatToDDMMYYYY(p.date)
          }))}
        />
      </div>

      {/* Live Attendance Turnout Progress Bar */}
      {totalConfirmed > 0 && (
        <div className="pt-2 border-t border-stone-100 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold text-stone-700">
              Live Attendance Turnout: <span className="text-emerald-700">{turnoutPercent}%</span>
            </span>
            <span className="text-stone-500 font-mono text-[11px]">
              {presentCount} / {totalConfirmed} Couples Checked In
            </span>
          </div>
          <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden border border-stone-200/80">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, Number(turnoutPercent)))}%` }}
            />
          </div>
        </div>
      )}

      {/* Live Attendance Stats Ribbon (4 Metric Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center">
        <div className="bg-emerald-50/80 rounded-xl p-2 border border-emerald-200/70">
          <span className="text-[9px] font-extrabold text-emerald-800 uppercase tracking-wider block">Present</span>
          <span className="text-sm sm:text-base font-black text-emerald-700 font-mono">
            {serverStats?.presentCount ?? '--'}
          </span>
          <span className="text-[8px] text-emerald-600 block font-semibold leading-tight mt-0.5">
            {serverStats?.presentCount ? `${serverStats.presentCount * 2} inside` : 'Couples'}
          </span>
        </div>

        <div className="bg-stone-50 rounded-xl p-2 border border-stone-200">
          <span className="text-[9px] font-extrabold text-stone-600 uppercase tracking-wider block">Remaining</span>
          <span className="text-sm sm:text-base font-black text-stone-700 font-mono">
            {serverStats?.remaining ?? '--'}
          </span>
          <span className="text-[8px] text-stone-500 block font-semibold leading-tight mt-0.5">
            Couples
          </span>
        </div>

        <div className="bg-amber-50/80 rounded-xl p-2 border border-amber-200/70">
          <span className="text-[9px] font-extrabold text-amber-800 uppercase tracking-wider block">Duplicates</span>
          <span className="text-sm sm:text-base font-black text-amber-700 font-mono">
            {serverStats?.duplicateScans ?? '--'}
          </span>
          <span className="text-[8px] text-amber-600 block font-semibold leading-tight mt-0.5">
            Stopped
          </span>
        </div>

        <div className="bg-rose-50/70 rounded-xl p-2 border border-rose-200/60">
          <span className="text-[9px] font-extrabold text-rose-800 uppercase tracking-wider block">Active Gates</span>
          <span className="text-sm sm:text-base font-black text-rose-700 font-mono">
            {activeGateDevices}
          </span>
          <span className="text-[8px] text-rose-600 block font-semibold leading-tight mt-0.5">
            Phones
          </span>
        </div>
      </div>
    </div>
  );
};
