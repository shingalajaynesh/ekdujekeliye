'use client';

import React from 'react';

interface PhotoAdjustmentControlsProps {
  userZoom: number;
  setUserZoom: (v: number) => void;
  userOffsetY: number;
  setUserOffsetY: (v: number) => void;
  setHasAdjusted: (v: boolean) => void;
  handleSaveAdjustments: () => void;
  savingAdjustments: boolean;
  saveSuccessMessage: string;
}

export function PhotoAdjustmentControls({
  userZoom,
  setUserZoom,
  userOffsetY,
  setUserOffsetY,
  setHasAdjusted,
  handleSaveAdjustments,
  savingAdjustments,
  saveSuccessMessage
}: PhotoAdjustmentControlsProps) {
  return (
    <div className="w-full bg-stone-50 border border-stone-200/90 rounded-2xl p-4 space-y-3.5 print:hidden">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-stone-800 uppercase tracking-wider block">
          Adjust Your Photo / ફોટો સરખો કરો
        </span>
        <button
          type="button"
          onClick={handleSaveAdjustments}
          disabled={savingAdjustments}
          className="text-[10px] font-extrabold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-200 transition-all cursor-pointer"
        >
          {savingAdjustments ? 'Saving...' : 'Save Position'}
        </button>
      </div>

      {saveSuccessMessage && (
        <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold rounded-lg text-center">
          ✓ {saveSuccessMessage}
        </div>
      )}

      <div className="space-y-3 text-left">
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-[10px] font-bold text-stone-600 uppercase tracking-wider">
              Zoom (મોટો/નાનો કરો)
            </label>
            <span className="text-[10px] text-stone-500 font-semibold">{userZoom.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="2.0"
            step="0.05"
            value={userZoom}
            onChange={(e) => {
              setHasAdjusted(true);
              setUserZoom(Number(e.target.value));
            }}
            className="w-full h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
          />
        </div>

        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-[10px] font-bold text-stone-600 uppercase tracking-wider">
              Position (ઉપર/નીચે કરો)
            </label>
            <span className="text-[10px] text-stone-500 font-semibold">{userOffsetY}px</span>
          </div>
          <input
            type="range"
            min="-150"
            max="150"
            step="5"
            value={userOffsetY}
            onChange={(e) => {
              setHasAdjusted(true);
              setUserOffsetY(Number(e.target.value));
            }}
            className="w-full h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
          />
        </div>
      </div>
    </div>
  );
}
