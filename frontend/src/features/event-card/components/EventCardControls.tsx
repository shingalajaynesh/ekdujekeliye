'use client';

import React from 'react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  PlusIcon,
  MinusIcon,
  RefreshCwIcon,
  MoveIcon
} from '../../../components/Icons';

interface EventCardControlsProps {
  userZoom: number;
  setUserZoom: (v: number) => void;
  userOffsetX: number;
  setUserOffsetX: (v: number) => void;
  userOffsetY: number;
  setUserOffsetY: (v: number) => void;
  onReset: () => void;
}

export function EventCardControls({
  userZoom,
  setUserZoom,
  userOffsetX,
  setUserOffsetX,
  userOffsetY,
  setUserOffsetY,
  onReset
}: EventCardControlsProps) {
  const nudge = (dx: number, dy: number) => {
    if (dx !== 0) {
      setUserOffsetX(Math.max(-250, Math.min(250, userOffsetX + dx)));
    }
    if (dy !== 0) {
      setUserOffsetY(Math.max(-250, Math.min(250, userOffsetY + dy)));
    }
  };

  const adjustZoom = (delta: number) => {
    setUserZoom(Math.max(0.5, Math.min(2.5, Number((userZoom + delta).toFixed(2)))));
  };

  return (
    <div className="w-full bg-stone-50 border border-stone-200/90 rounded-2xl p-4 space-y-3.5 print:hidden">
      {/* Header with Title & Reset */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <MoveIcon className="w-3.5 h-3.5 text-stone-600" />
          <span className="text-[11px] font-bold text-stone-800 uppercase tracking-wider block">
            Adjust Photo / ફોટો સેટ કરો
          </span>
        </div>

        <button
          type="button"
          onClick={onReset}
          title="Reset position and zoom"
          className="text-[10px] font-bold text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-100 px-2 py-1 rounded-lg border border-stone-200 transition-all flex items-center gap-1 cursor-pointer"
        >
          <RefreshCwIcon className="w-3 h-3 text-stone-500" />
          <span>Reset</span>
        </button>
      </div>

      {/* 4-way Directional Nudge Pad + Zoom Buttons */}
      <div className="bg-white border border-stone-200 rounded-xl p-3 flex items-center justify-between gap-3">
        {/* Directional Pad */}
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => nudge(0, -15)}
            title="Move Up"
            className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 active:bg-rose-100 text-stone-700 hover:text-stone-900 flex items-center justify-center border border-stone-200 shadow-2xs transition-all cursor-pointer"
          >
            <ArrowUpIcon className="w-3.5 h-3.5" />
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => nudge(-15, 0)}
              title="Move Left"
              className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 active:bg-rose-100 text-stone-700 hover:text-stone-900 flex items-center justify-center border border-stone-200 shadow-2xs transition-all cursor-pointer"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
            </button>
            <div className="w-8 h-8 rounded-lg bg-stone-50 border border-dashed border-stone-300 flex items-center justify-center">
              <MoveIcon className="w-3.5 h-3.5 text-stone-400" />
            </div>
            <button
              type="button"
              onClick={() => nudge(15, 0)}
              title="Move Right"
              className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 active:bg-rose-100 text-stone-700 hover:text-stone-900 flex items-center justify-center border border-stone-200 shadow-2xs transition-all cursor-pointer"
            >
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => nudge(0, 15)}
            title="Move Down"
            className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 active:bg-rose-100 text-stone-700 hover:text-stone-900 flex items-center justify-center border border-stone-200 shadow-2xs transition-all cursor-pointer"
          >
            <ArrowDownIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Quick Zoom In/Out Buttons */}
        <div className="flex flex-col gap-2 flex-1 max-w-[130px]">
          <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider text-center">
            Quick Zoom
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => adjustZoom(0.1)}
              title="Zoom In"
              className="py-2 px-2.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs flex items-center justify-center gap-1 border border-stone-200 shadow-2xs transition-all cursor-pointer"
            >
              <PlusIcon className="w-3 h-3 text-rose-600" />
              <span>In</span>
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(-0.1)}
              title="Zoom Out"
              className="py-2 px-2.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs flex items-center justify-center gap-1 border border-stone-200 shadow-2xs transition-all cursor-pointer"
            >
              <MinusIcon className="w-3 h-3 text-rose-600" />
              <span>Out</span>
            </button>
          </div>
          <p className="text-[9px] text-stone-400 text-center leading-tight">
            Drag photo directly on card to move freely
          </p>
        </div>
      </div>

      {/* Precision Sliders */}
      <div className="space-y-2.5 text-left pt-1">
        {/* Zoom Slider */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-[10px] font-bold text-stone-600 uppercase tracking-wider">
              Zoom Scale (મોટો / નાનો કરો)
            </label>
            <span className="text-[10px] text-stone-500 font-semibold font-mono">
              {userZoom.toFixed(2)}x
            </span>
          </div>
          <input
            type="range"
            min="0.5"
            max="2.5"
            step="0.05"
            value={userZoom}
            onChange={(e) => setUserZoom(Number(e.target.value))}
            className="w-full h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
          />
        </div>

        {/* Horizontal Slider (Left / Right) */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-[10px] font-bold text-stone-600 uppercase tracking-wider">
              Left / Right (ડાબે / જમણે)
            </label>
            <span className="text-[10px] text-stone-500 font-semibold font-mono">
              {userOffsetX > 0 ? `+${userOffsetX}` : userOffsetX}px
            </span>
          </div>
          <input
            type="range"
            min="-200"
            max="200"
            step="5"
            value={userOffsetX}
            onChange={(e) => setUserOffsetX(Number(e.target.value))}
            className="w-full h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
          />
        </div>

        {/* Vertical Slider (Up / Down) */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-[10px] font-bold text-stone-600 uppercase tracking-wider">
              Up / Down (ઉપર / નીચે)
            </label>
            <span className="text-[10px] text-stone-500 font-semibold font-mono">
              {userOffsetY > 0 ? `+${userOffsetY}` : userOffsetY}px
            </span>
          </div>
          <input
            type="range"
            min="-200"
            max="200"
            step="5"
            value={userOffsetY}
            onChange={(e) => setUserOffsetY(Number(e.target.value))}
            className="w-full h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
          />
        </div>
      </div>
    </div>
  );
}
