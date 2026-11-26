'use client';

import React from 'react';
import { LightbulbIcon } from '../../../components/Icons';

interface PhotoAdjustmentControlsProps {
  userZoom: number;
  setUserZoom: (v: number) => void;
  userOffsetX: number;
  setUserOffsetX: (v: number) => void;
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
  userOffsetX,
  setUserOffsetX,
  userOffsetY,
  setUserOffsetY,
  setHasAdjusted,
  handleSaveAdjustments,
  savingAdjustments,
  saveSuccessMessage
}: PhotoAdjustmentControlsProps) {
  const handleResetAll = () => {
    setHasAdjusted(true);
    setUserZoom(1.0);
    setUserOffsetX(0);
    setUserOffsetY(0);
  };

  return (
    <div className="w-full bg-stone-50 border border-stone-200/90 rounded-2xl p-4 space-y-3.5 print:hidden">
      {/* Header & Save Button */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-bold text-stone-900 block">
            ફોટો એડજસ્ટ કરો (Adjust Photo)
          </span>
          <span className="text-[10px] text-stone-500 font-medium">
            કાઉટઆઉટ ફ્રેમમાં ફોટો પરફેક્ટ સેટ કરો
          </span>
        </div>
        <button
          type="button"
          onClick={handleSaveAdjustments}
          disabled={savingAdjustments}
          className="text-xs font-extrabold text-white bg-rose-600 hover:bg-rose-700 disabled:bg-rose-300 min-h-[40px] px-4 py-2 rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
        >
          {savingAdjustments ? (
            <>
              <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>સેવ થાય છે...</span>
            </>
          ) : (
            <span>Save Position</span>
          )}
        </button>
      </div>

      {saveSuccessMessage && (
        <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl text-center shadow-2xs animate-in fade-in">
          ✓ {saveSuccessMessage}
        </div>
      )}

      {/* Direct Drag Tip */}
      <div className="text-[11px] text-stone-600 bg-white border border-stone-200 rounded-xl px-3 py-2 flex items-center gap-2">
        <LightbulbIcon className="w-4 h-4 text-rose-600 shrink-0" />
        <span>
          <strong>ટીપ:</strong> તમે કાર્ડ પર ફોટોને ટચ અથવા માઉસ વડે <strong>ડ્રેગ (Drag to Pan)</strong> કરીને પણ સેટ કરી શકો છો.
        </span>
      </div>

      <div className="space-y-3 text-left">
        {/* 1. Zoom Control */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-[10px] font-bold text-stone-700 uppercase tracking-wider">
              Zoom (મોટો / નાનો કરો)
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setHasAdjusted(true);
                  setUserZoom(Math.max(0.85, Number((userZoom - 0.05).toFixed(2))));
                }}
                className="min-w-[36px] min-h-[36px] sm:min-w-[32px] sm:min-h-[32px] bg-white border border-stone-200 rounded-lg text-stone-700 font-bold text-sm flex items-center justify-center hover:bg-stone-100 cursor-pointer"
                title="Zoom Out"
              >
                −
              </button>
              <span className="text-[11px] text-stone-700 font-mono font-bold w-12 text-center">
                {userZoom.toFixed(2)}x
              </span>
              <button
                type="button"
                onClick={() => {
                  setHasAdjusted(true);
                  setUserZoom(Math.min(2.5, Number((userZoom + 0.05).toFixed(2))));
                }}
                className="min-w-[36px] min-h-[36px] sm:min-w-[32px] sm:min-h-[32px] bg-white border border-stone-200 rounded-lg text-stone-700 font-bold text-sm flex items-center justify-center hover:bg-stone-100 cursor-pointer"
                title="Zoom In"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => {
                  setHasAdjusted(true);
                  setUserZoom(1.0);
                }}
                className="text-[10px] font-bold text-rose-600 bg-rose-50 min-h-[36px] sm:min-h-[32px] px-2.5 rounded-lg border border-rose-200 hover:bg-rose-100 ml-1 cursor-pointer"
                title="Reset Zoom to 1.0x"
              >
                1x
              </button>
            </div>
          </div>
          <input
            type="range"
            min="0.85"
            max="2.5"
            step="0.01"
            value={userZoom}
            onChange={(e) => {
              setHasAdjusted(true);
              setUserZoom(Number(e.target.value));
            }}
            className="w-full h-2.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-rose-600 touch-pan-y"
          />
        </div>

        {/* 2. Left / Right Pan (X Offset) */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-[10px] font-bold text-stone-700 uppercase tracking-wider">
              ◄ Left / Right ► (ડાબે / જમણે)
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setHasAdjusted(true);
                  setUserOffsetX(userOffsetX - 5);
                }}
                className="min-w-[36px] min-h-[36px] sm:min-w-[32px] sm:min-h-[32px] bg-white border border-stone-200 rounded-lg text-stone-700 font-bold text-xs flex items-center justify-center hover:bg-stone-100 cursor-pointer"
                title="Nudge Left"
              >
                ◄
              </button>
              <span className="text-[11px] text-stone-700 font-mono font-bold w-12 text-center">
                {userOffsetX}px
              </span>
              <button
                type="button"
                onClick={() => {
                  setHasAdjusted(true);
                  setUserOffsetX(userOffsetX + 5);
                }}
                className="min-w-[36px] min-h-[36px] sm:min-w-[32px] sm:min-h-[32px] bg-white border border-stone-200 rounded-lg text-stone-700 font-bold text-xs flex items-center justify-center hover:bg-stone-100 cursor-pointer"
                title="Nudge Right"
              >
                ►
              </button>
              <button
                type="button"
                onClick={() => {
                  setHasAdjusted(true);
                  setUserOffsetX(0);
                }}
                className="text-[10px] font-bold text-stone-600 bg-stone-100 min-h-[36px] sm:min-h-[32px] px-2.5 rounded-lg border border-stone-200 hover:bg-stone-200 ml-1 cursor-pointer"
                title="Center Horizontally"
              >
                0
              </button>
            </div>
          </div>
          <input
            type="range"
            min="-280"
            max="280"
            step="1"
            value={userOffsetX}
            onChange={(e) => {
              setHasAdjusted(true);
              setUserOffsetX(Number(e.target.value));
            }}
            className="w-full h-2.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-rose-600 touch-pan-y"
          />
        </div>

        {/* 3. Up / Down Pan (Y Offset) */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-[10px] font-bold text-stone-700 uppercase tracking-wider">
              ▲ Up / Down ▼ (ઉપર / નીચે)
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setHasAdjusted(true);
                  setUserOffsetY(userOffsetY - 5);
                }}
                className="min-w-[36px] min-h-[36px] sm:min-w-[32px] sm:min-h-[32px] bg-white border border-stone-200 rounded-lg text-stone-700 font-bold text-xs flex items-center justify-center hover:bg-stone-100 cursor-pointer"
                title="Nudge Up"
              >
                ▲
              </button>
              <span className="text-[11px] text-stone-700 font-mono font-bold w-12 text-center">
                {userOffsetY}px
              </span>
              <button
                type="button"
                onClick={() => {
                  setHasAdjusted(true);
                  setUserOffsetY(userOffsetY + 5);
                }}
                className="min-w-[36px] min-h-[36px] sm:min-w-[32px] sm:min-h-[32px] bg-white border border-stone-200 rounded-lg text-stone-700 font-bold text-xs flex items-center justify-center hover:bg-stone-100 cursor-pointer"
                title="Nudge Down"
              >
                ▼
              </button>
              <button
                type="button"
                onClick={() => {
                  setHasAdjusted(true);
                  setUserOffsetY(0);
                }}
                className="text-[10px] font-bold text-stone-600 bg-stone-100 min-h-[36px] sm:min-h-[32px] px-2.5 rounded-lg border border-stone-200 hover:bg-stone-200 ml-1 cursor-pointer"
                title="Center Vertically"
              >
                0
              </button>
            </div>
          </div>
          <input
            type="range"
            min="-280"
            max="280"
            step="1"
            value={userOffsetY}
            onChange={(e) => {
              setHasAdjusted(true);
              setUserOffsetY(Number(e.target.value));
            }}
            className="w-full h-2.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-rose-600 touch-pan-y"
          />
        </div>

        {/* Quick Presets */}
        <div className="pt-1 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold text-stone-500 mr-1">Presets:</span>
          <button
            type="button"
            onClick={() => {
              setHasAdjusted(true);
              setUserOffsetX(0);
              setUserOffsetY(0);
            }}
            className="min-h-[34px] px-2.5 py-1 bg-white hover:bg-stone-100 text-stone-700 font-semibold text-[11px] rounded-lg border border-stone-200 cursor-pointer"
          >
            Center (0,0)
          </button>
          <button
            type="button"
            onClick={() => {
              setHasAdjusted(true);
              setUserZoom(1.0);
            }}
            className="min-h-[34px] px-2.5 py-1 bg-white hover:bg-stone-100 text-stone-700 font-semibold text-[11px] rounded-lg border border-stone-200 cursor-pointer"
          >
            Normal (1.0x)
          </button>
          <button
            type="button"
            onClick={() => {
              setHasAdjusted(true);
              setUserZoom(1.25);
            }}
            className="min-h-[34px] px-2.5 py-1 bg-white hover:bg-stone-100 text-stone-700 font-semibold text-[11px] rounded-lg border border-stone-200 cursor-pointer"
          >
            Face Zoom (1.25x)
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            className="min-h-[34px] px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] rounded-lg border border-rose-200 ml-auto cursor-pointer"
          >
            ↺ Reset All
          </button>
        </div>
      </div>
    </div>
  );
}
