import React from 'react';
import type { Program } from '../../../types/event';
import { AlertTriangleIcon, XIcon, RefreshCwIcon } from '../../../components/Icons';

export interface ScannerResetModalProps {
  showResetModal: boolean;
  resetting: boolean;
  setShowResetModal: React.Dispatch<React.SetStateAction<boolean>>;
  currentProgram: Program;
  activeEventId: string;
  handleResetAllStatus: () => Promise<void>;
}

export function ScannerResetModal({ showResetModal, resetting, setShowResetModal, currentProgram, activeEventId, handleResetAllStatus }: ScannerResetModalProps) {
  return (
    <>
      {/* MODAL 5: Reset Scanner & Pass Status Confirmation (Krishna Only) */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !resetting) setShowResetModal(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-stone-200 space-y-4 animate-in fade-in-50 duration-150 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2 text-rose-600">
                <AlertTriangleIcon className="w-5 h-5 flex-shrink-0" />
                <h3 className="font-black text-sm tracking-wide text-stone-900 uppercase">
                  Reset All Pass &amp; Scanner Status
                </h3>
              </div>
              <button
                type="button"
                disabled={resetting}
                onClick={() => setShowResetModal(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-all cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-stone-600">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-1 text-amber-900">
                <p className="font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  Target Event: {currentProgram?.name || activeEventId}
                </p>
                <p className="text-[11px] text-amber-800">
                  This reset strictly applies to this selected event and returns all passes to clean unadmitted status.
                </p>
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3.5 space-y-2">
                <p className="font-bold text-stone-800 uppercase tracking-wider text-[11px]">
                  What will be reset:
                </p>
                <ul className="space-y-1 list-disc list-inside text-[11px] text-stone-600">
                  <li>All passes reset to <strong>unmarked</strong> (scan count zeroed, first scan timestamp cleared)</li>
                  <li>All scanner stations reset to <strong>0 admitted, 0 duplicates</strong></li>
                  <li>Cross-gate live admission ticker logs cleared</li>
                </ul>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-emerald-900 font-semibold text-[11px]">
                ✓ Safe Operational Guarantee: Attendee registrations, inquiry IDs, tickets, and mobile numbers will <strong>NOT</strong> be deleted. Only gate scanner attendance markers are reset.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 border border-stone-200 text-stone-600 font-bold rounded-xl text-xs hover:bg-stone-50 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetAllStatus}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer disabled:opacity-50"
              >
                {resetting ? (
                  <>
                    <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                    <span>Resetting Status...</span>
                  </>
                ) : (
                  <>
                    <AlertTriangleIcon className="w-3.5 h-3.5" />
                    <span>Yes, Reset Status</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
