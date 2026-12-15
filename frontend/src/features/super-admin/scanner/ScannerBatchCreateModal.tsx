import React from 'react';
import type { Program } from '../../../types/event';
import { XIcon } from '../../../components/Icons';

export interface ScannerBatchCreateModalProps {
  showBatchModal: boolean;
  setShowBatchModal: React.Dispatch<React.SetStateAction<boolean>>;
  currentProgram: Program;
  isMegaEvent: boolean;
  batchPreset: "OCT25_STANDARD" | "DYNAMIC_SPLIT" | "UNIFORM";
  setBatchPreset: React.Dispatch<React.SetStateAction<"OCT25_STANDARD" | "DYNAMIC_SPLIT" | "UNIFORM">>;
  dynamicGates: string[];
  dynamicTierOptions: { id: string; label: string; gate?: string | undefined; }[];
  batchCount: string;
  setBatchCount: React.Dispatch<React.SetStateAction<string>>;
  handleBatchGenerate: () => Promise<void>;
}

export function ScannerBatchCreateModal({ showBatchModal, setShowBatchModal, currentProgram, isMegaEvent, batchPreset, setBatchPreset, dynamicGates, dynamicTierOptions, batchCount, setBatchCount, handleBatchGenerate }: ScannerBatchCreateModalProps) {
  return (
    <>
      {/* MODAL 3: 1-Click Batch Create Modal */}
      {showBatchModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowBatchModal(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl flex flex-col my-auto max-h-[90vh] overflow-hidden animate-in fade-in-50 duration-150 border border-stone-200">
            <div className="flex items-center justify-between border-b border-stone-100 px-5 sm:px-6 py-4 flex-shrink-0 bg-stone-50/50">
              <h3 className="text-base font-black text-stone-900 uppercase">
                1-Click Batch Provisioning
              </h3>
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1.5 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs p-5 sm:px-6 py-4 overflow-y-auto flex-1">
              <p className="text-stone-600 leading-relaxed">
                Provision scanner stations configured for <strong>{currentProgram?.name || 'the selected event'}</strong>.
              </p>

              <div>
                <label className="font-black text-stone-700 block mb-1">Configuration Preset:</label>
                <div className="space-y-2">
                  {isMegaEvent ? (
                    <label className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-300 rounded-2xl cursor-pointer">
                      <input
                        type="radio"
                        name="preset"
                        checked={batchPreset === 'OCT25_STANDARD'}
                        onChange={() => setBatchPreset('OCT25_STANDARD')}
                        className="mt-0.5"
                      />
                      <div>
                        <span className="font-black text-rose-950 block">October 25 Event Gates (Recommended)</span>
                        <span className="text-[10px] text-rose-800">
                          Stations 1-6 (Gate Privilege), 7-14 (Gate C Lower), 15-22 (Gate D Lower), 23-28 (Gate C Upper), 29-34 (Gate D Upper), 35-40 (Gate A & B).
                        </span>
                      </div>
                    </label>
                  ) : (
                    <>
                      <label className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-300 rounded-2xl cursor-pointer">
                        <input
                          type="radio"
                          name="preset"
                          checked={batchPreset === 'UNIFORM'}
                          onChange={() => setBatchPreset('UNIFORM')}
                          className="mt-0.5"
                        />
                        <div>
                          <span className="font-black text-rose-950 block">
                            Common Entry / All Categories (Recommended)
                          </span>
                          <span className="text-[10px] text-rose-800">
                            {dynamicGates.length > 0
                              ? `Accepts all categories at ${dynamicGates[0]} / All Gates.`
                              : `Accepts all ${dynamicTierOptions.filter(t => t.id !== 'ALL').map(t => t.label).join(' & ') || 'event'} passes from single entry.`}
                          </span>
                        </div>
                      </label>

                      {dynamicTierOptions.length > 2 && (
                        <label className="flex items-start gap-2 p-3 bg-stone-50 border border-stone-200 rounded-2xl cursor-pointer">
                          <input
                            type="radio"
                            name="preset"
                            checked={batchPreset === 'DYNAMIC_SPLIT'}
                            onChange={() => setBatchPreset('DYNAMIC_SPLIT')}
                            className="mt-0.5"
                          />
                          <div>
                            <span className="font-black text-stone-900 block">
                              Split Stations Across Event Categories
                            </span>
                            <span className="text-[10px] text-stone-600">
                              Distributes stations evenly across: {dynamicTierOptions.filter(t => t.id !== 'ALL').map(t => t.label).join(', ')}.
                            </span>
                          </div>
                        </label>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div>
                <label className="font-black text-stone-700 block mb-1">Total Scanner Stations to Provision:</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={batchCount}
                  onChange={(e) => setBatchCount(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-bold focus:bg-white focus:outline-rose-600"
                />
              </div>
            </div>

            <div className="px-5 sm:px-6 py-3.5 border-t border-stone-100 flex items-center justify-end gap-2.5 flex-shrink-0 bg-stone-50/80">
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBatchGenerate}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl text-xs transition-all shadow-sm cursor-pointer"
              >
                Generate {batchCount} Stations Now
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
