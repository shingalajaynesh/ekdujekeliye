import React from 'react';
import type { Program } from '../../../types/event';
import { AlertTriangleIcon, PlusIcon, RefreshCwIcon, CameraIcon, RadioIcon } from '../../../components/Icons';
import { LuxurySelect } from '../../../components/LuxurySelect';

export interface ScannerManagementHeaderProps {
  isKrishna: boolean;
  setShowResetModal: React.Dispatch<React.SetStateAction<boolean>>;
  handleOpenAdd: () => void;
  setShowBatchModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowTestCamera: React.Dispatch<React.SetStateAction<boolean>>;
  activeEventId: string;
  setSelectedProgramId: (id: string) => void;
  programs: Program[];
}

export function ScannerManagementHeader({ isKrishna, setShowResetModal, handleOpenAdd, setShowBatchModal, setShowTestCamera, activeEventId, setSelectedProgramId, programs }: ScannerManagementHeaderProps) {
  return (
    <>
      {/* 1. Header & Controls Strip */}
      <div className="bg-white border border-stone-200/90 rounded-3xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h1 className="text-xl sm:text-2xl font-black tracking-tight uppercase">
                Garuda Gate Security Fleet
              </h1>
            </div>
            <p className="text-xs text-stone-500 font-medium">
              Dynamic Security Guard Scanner Provisioning, Gate Quotas, and Real-Time Admission Control
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isKrishna && (
              <button
                type="button"
                onClick={() => setShowResetModal(true)}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer border border-rose-700 hover:shadow-md"
                title="Reset all scanned pass statuses and station counters for this event (Krishna Only)"
              >
                <AlertTriangleIcon className="w-3.5 h-3.5 text-white" />
                <span>Reset All Pass Status</span>
                <span className="text-[10px] bg-rose-800/90 px-1.5 py-0.5 rounded font-black uppercase tracking-wider text-rose-100 ml-1 border border-rose-500/40">
                  Krishna Only
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>Add Scanner</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBatchModal(true)}
              className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-extrabold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCwIcon className="w-3.5 h-3.5" />
              <span>1-Click Batch (1 to N)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTestCamera(true)}
              className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <CameraIcon className="w-3.5 h-3.5 text-rose-600" />
              <span>Test Viewfinder</span>
            </button>
          </div>
        </div>

        {/* Event Switcher */}
        <div className="pt-2 border-t border-stone-100 flex items-center justify-between flex-wrap gap-3">
          <div className="w-full sm:w-80">
            <LuxurySelect
              label="Active Event Scope"
              value={activeEventId}
              onChange={(val) => setSelectedProgramId(val)}
              options={programs.map((p) => ({
                value: p.id,
                label: p.name,
                caption: p.date
              }))}
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-stone-500 font-bold">
            <RadioIcon className="w-4 h-4 text-emerald-600 animate-pulse" />
            <span>Live Mesh Synchronized &bull; Auto-refreshing every 3s</span>
          </div>
        </div>
      </div>
    </>
  );
}
