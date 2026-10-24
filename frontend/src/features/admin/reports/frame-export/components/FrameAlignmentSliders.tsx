import React from 'react';
import { Submission } from '../../../../../types';
import { CoordField } from '../types';

interface FrameAlignmentSlidersProps {
  sub: Submission;
  onUpdateCoord: (inquiryId: string, field: CoordField, val: number) => void;
  isAlignOpen: boolean;
}

export const FrameAlignmentSliders: React.FC<FrameAlignmentSlidersProps> = React.memo(({
  sub,
  onUpdateCoord,
  isAlignOpen
}) => {
  const zoomVal = sub.photoZoom ?? 1.0;
  const offsetValX = sub.photoOffsetX ?? 0;
  const offsetValY = sub.photoOffsetY ?? 0;

  return (
    <div className={`flex-1 w-full space-y-2.5 ${isAlignOpen ? 'block' : 'hidden sm:block'}`}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* 1. Zoom Slider Card */}
        <div className="bg-gradient-to-b from-amber-50/70 to-white p-2.5 sm:p-3 rounded-2xl border border-amber-200/80 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-extrabold text-amber-950 uppercase tracking-wider">
                Zoom
              </span>
              <span className="text-[10px] font-black px-1.5 py-0.2 rounded-md bg-amber-200 text-amber-900">
                {zoomVal.toFixed(2)}x
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  onUpdateCoord(
                    sub.inquiryId,
                    'photoZoom',
                    Math.max(0.5, Number((zoomVal - 0.05).toFixed(2)))
                  )
                }
                className="w-6 h-6 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-black text-xs flex items-center justify-center cursor-pointer shadow-2xs transition-all active:scale-95"
                title="Zoom Out (-0.05)"
              >
                −
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateCoord(
                    sub.inquiryId,
                    'photoZoom',
                    Math.min(2.5, Number((zoomVal + 0.05).toFixed(2)))
                  )
                }
                className="w-6 h-6 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-black text-xs flex items-center justify-center cursor-pointer shadow-2xs transition-all active:scale-95"
                title="Zoom In (+0.05)"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => onUpdateCoord(sub.inquiryId, 'photoZoom', 1.0)}
                className="px-1.5 h-6 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-800 font-bold text-[10px] flex items-center justify-center cursor-pointer shadow-2xs transition-all active:scale-95"
                title="Reset Zoom to 1.0x"
              >
                1x
              </button>
            </div>
          </div>
          <input
            type="range"
            min="0.5"
            max="2.5"
            step="0.05"
            value={zoomVal}
            onChange={(e) => onUpdateCoord(sub.inquiryId, 'photoZoom', Number(e.target.value))}
            className="w-full h-2 bg-amber-100 rounded-lg appearance-none cursor-pointer accent-amber-600"
          />
        </div>

        {/* 2. Left / Right Slider Card */}
        <div className="bg-gradient-to-b from-sky-50/70 to-white p-2.5 sm:p-3 rounded-2xl border border-sky-200/80 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-extrabold text-sky-950 uppercase tracking-wider">
                ◄ Left / Right ►
              </span>
              <span className="text-[10px] font-black px-1.5 py-0.2 rounded-md bg-sky-200 text-sky-900 font-mono">
                {offsetValX > 0 ? `+${offsetValX}` : offsetValX}px
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onUpdateCoord(sub.inquiryId, 'photoOffsetX', offsetValX - 10)}
                className="w-6 h-6 rounded-lg bg-white border border-sky-300 hover:bg-sky-100 text-sky-900 font-black text-xs flex items-center justify-center cursor-pointer shadow-2xs transition-all active:scale-95"
                title="Shift Left (-10px)"
              >
                ◄
              </button>
              <button
                type="button"
                onClick={() => onUpdateCoord(sub.inquiryId, 'photoOffsetX', offsetValX + 10)}
                className="w-6 h-6 rounded-lg bg-white border border-sky-300 hover:bg-sky-100 text-sky-900 font-black text-xs flex items-center justify-center cursor-pointer shadow-2xs transition-all active:scale-95"
                title="Shift Right (+10px)"
              >
                ►
              </button>
              <button
                type="button"
                onClick={() => onUpdateCoord(sub.inquiryId, 'photoOffsetX', 0)}
                className="px-1.5 h-6 rounded-lg bg-white border border-sky-300 hover:bg-sky-100 text-sky-800 font-bold text-[10px] flex items-center justify-center cursor-pointer shadow-2xs transition-all active:scale-95"
                title="Center Horizontally (0px)"
              >
                0
              </button>
            </div>
          </div>
          <input
            type="range"
            min="-300"
            max="300"
            step="5"
            value={offsetValX}
            onChange={(e) => onUpdateCoord(sub.inquiryId, 'photoOffsetX', Number(e.target.value))}
            className="w-full h-2 bg-sky-100 rounded-lg appearance-none cursor-pointer accent-sky-600"
          />
        </div>

        {/* 3. Up / Down Slider Card */}
        <div className="bg-gradient-to-b from-rose-50/70 to-white p-2.5 sm:p-3 rounded-2xl border border-rose-200/80 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-extrabold text-rose-950 uppercase tracking-wider">
                ▲ Up / Down ▼
              </span>
              <span className="text-[10px] font-black px-1.5 py-0.2 rounded-md bg-rose-200 text-rose-900 font-mono">
                {offsetValY > 0 ? `+${offsetValY}` : offsetValY}px
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onUpdateCoord(sub.inquiryId, 'photoOffsetY', offsetValY - 10)}
                className="w-6 h-6 rounded-lg bg-white border border-rose-300 hover:bg-rose-100 text-rose-900 font-black text-xs flex items-center justify-center cursor-pointer shadow-2xs transition-all active:scale-95"
                title="Move Up (-10px)"
              >
                ▲
              </button>
              <button
                type="button"
                onClick={() => onUpdateCoord(sub.inquiryId, 'photoOffsetY', offsetValY + 10)}
                className="w-6 h-6 rounded-lg bg-white border border-rose-300 hover:bg-rose-100 text-rose-900 font-black text-xs flex items-center justify-center cursor-pointer shadow-2xs transition-all active:scale-95"
                title="Move Down (+10px)"
              >
                ▼
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateCoord(sub.inquiryId, 'photoZoom', 1.0);
                  onUpdateCoord(sub.inquiryId, 'photoOffsetX', 0);
                  onUpdateCoord(sub.inquiryId, 'photoOffsetY', 0);
                  onUpdateCoord(sub.inquiryId, 'photoRotate', 0);
                }}
                className="px-1.5 h-6 rounded-lg bg-white border border-rose-300 hover:bg-rose-100 text-rose-800 font-bold text-[10px] flex items-center justify-center cursor-pointer shadow-2xs transition-all active:scale-95"
                title="Reset All Coordinates & Rotation"
              >
                ↺
              </button>
            </div>
          </div>
          <input
            type="range"
            min="-300"
            max="300"
            step="5"
            value={offsetValY}
            onChange={(e) => onUpdateCoord(sub.inquiryId, 'photoOffsetY', Number(e.target.value))}
            className="w-full h-2 bg-rose-100 rounded-lg appearance-none cursor-pointer accent-rose-600"
          />
        </div>
      </div>

      {/* Quick Presets Bar: AI Smart Fit, Center, Nudge, Face Zoom */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200/70">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mr-0.5">
            Presets:
          </span>

          <button
            type="button"
            onClick={() => onUpdateCoord(sub.inquiryId, 'photoZoom', 0.85)}
            className="px-2 py-0.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md text-[10px] font-bold cursor-pointer transition-all"
            title="Zoom out if couple is too big or close-up"
          >
            Zoom Out (0.85x)
          </button>

          <button
            type="button"
            onClick={() => {
              onUpdateCoord(sub.inquiryId, 'photoOffsetX', 0);
              onUpdateCoord(sub.inquiryId, 'photoOffsetY', 0);
            }}
            className="px-2 py-0.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md text-[10px] font-bold cursor-pointer transition-all"
          >
            Center (0,0)
          </button>

          <button
            type="button"
            onClick={() => onUpdateCoord(sub.inquiryId, 'photoOffsetY', offsetValY - 25)}
            className="px-2 py-0.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md text-[10px] font-bold cursor-pointer transition-all"
          >
            Nudge Up (-25px)
          </button>

          <button
            type="button"
            onClick={() => onUpdateCoord(sub.inquiryId, 'photoOffsetY', offsetValY + 25)}
            className="px-2 py-0.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md text-[10px] font-bold cursor-pointer transition-all"
          >
            Nudge Down (+25px)
          </button>

          <button
            type="button"
            onClick={() => onUpdateCoord(sub.inquiryId, 'photoZoom', 1.25)}
            className="px-2 py-0.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md text-[10px] font-bold cursor-pointer transition-all"
          >
            Face Zoom (1.25x)
          </button>

          <button
            type="button"
            onClick={() => {
              onUpdateCoord(sub.inquiryId, 'photoZoom', 1.0);
              onUpdateCoord(sub.inquiryId, 'photoOffsetX', 0);
              onUpdateCoord(sub.inquiryId, 'photoOffsetY', 0);
              onUpdateCoord(sub.inquiryId, 'photoRotate', 0);
            }}
            className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300 rounded-md text-[10px] font-bold cursor-pointer transition-all"
          >
            ↺ Reset All
          </button>
        </div>
      </div>
    </div>
  );
});

FrameAlignmentSliders.displayName = 'FrameAlignmentSliders';
