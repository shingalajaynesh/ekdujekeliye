import React from 'react';
import { CoordPatch } from '../types';

interface FrameAlignmentSlidersProps {
  inquiryId: string;
  photoZoom: number;
  photoOffsetX: number;
  photoOffsetY: number;
  onUpdateCoords: (inquiryId: string, patch: CoordPatch) => void;
  isAlignOpen: boolean;
}

export const FrameAlignmentSliders: React.FC<FrameAlignmentSlidersProps> = React.memo(({
  inquiryId,
  photoZoom,
  photoOffsetX,
  photoOffsetY,
  onUpdateCoords,
  isAlignOpen
}) => {
  return (
    <div className={`flex-1 w-full min-w-0 space-y-2.5 ${isAlignOpen ? 'block' : 'hidden sm:block'}`}>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
        {/* 1. Zoom Slider */}
        <div className="bg-gradient-to-b from-amber-50/70 to-white p-2.5 rounded-xl border border-amber-200/80 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[11px] font-extrabold text-amber-950 uppercase tracking-wider shrink-0">
                Zoom
              </span>
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-200 text-amber-900 font-mono shrink-0">
                {photoZoom.toFixed(2)}x
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onUpdateCoords(inquiryId, { photoZoom: Math.max(0.5, Number((photoZoom - 0.05).toFixed(2))) })
                }
                className="min-w-[34px] min-h-[34px] lg:min-w-[26px] lg:min-h-[26px] px-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95"
                title="Zoom Out (-0.05)"
                aria-label={`Zoom out ${inquiryId}`}
              >
                −
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateCoords(inquiryId, { photoZoom: Math.min(2.5, Number((photoZoom + 0.05).toFixed(2))) })
                }
                className="min-w-[34px] min-h-[34px] lg:min-w-[26px] lg:min-h-[26px] px-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95"
                title="Zoom In (+0.05)"
                aria-label={`Zoom in ${inquiryId}`}
              >
                +
              </button>
              <button
                type="button"
                onClick={() => onUpdateCoords(inquiryId, { photoZoom: 1.0 })}
                className="px-2 min-h-[34px] lg:min-h-[26px] rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-800 font-bold text-[10px] flex items-center justify-center cursor-pointer active:scale-95"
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
            step="0.02"
            value={photoZoom}
            onChange={(e) => onUpdateCoords(inquiryId, { photoZoom: Number(e.target.value) })}
            className="w-full h-2.5 lg:h-2 bg-amber-100 rounded-lg appearance-none cursor-pointer accent-amber-600 touch-pan-x"
          />
        </div>

        {/* 2. Left / Right Slider */}
        <div className="bg-gradient-to-b from-sky-50/70 to-white p-2.5 rounded-xl border border-sky-200/80 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[11px] font-extrabold text-sky-950 uppercase tracking-wider shrink-0">
                ◄ X ►
              </span>
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-sky-200 text-sky-900 font-mono shrink-0">
                {photoOffsetX > 0 ? `+${photoOffsetX}` : photoOffsetX}px
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onUpdateCoords(inquiryId, { photoOffsetX: Math.max(-300, photoOffsetX - 10) })}
                className="min-w-[34px] min-h-[34px] lg:min-w-[26px] lg:min-h-[26px] px-1 rounded-lg bg-white border border-sky-300 hover:bg-sky-100 text-sky-900 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95"
                title="Shift Left (-10px)"
                aria-label={`Shift left ${inquiryId}`}
              >
                ◄
              </button>
              <button
                type="button"
                onClick={() => onUpdateCoords(inquiryId, { photoOffsetX: Math.min(300, photoOffsetX + 10) })}
                className="min-w-[34px] min-h-[34px] lg:min-w-[26px] lg:min-h-[26px] px-1 rounded-lg bg-white border border-sky-300 hover:bg-sky-100 text-sky-900 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95"
                title="Shift Right (+10px)"
                aria-label={`Shift right ${inquiryId}`}
              >
                ►
              </button>
              <button
                type="button"
                onClick={() => onUpdateCoords(inquiryId, { photoOffsetX: 0 })}
                className="px-2 min-h-[34px] lg:min-h-[26px] rounded-lg bg-white border border-sky-300 hover:bg-sky-100 text-sky-800 font-bold text-[10px] flex items-center justify-center cursor-pointer active:scale-95"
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
            step="2"
            value={photoOffsetX}
            onChange={(e) => onUpdateCoords(inquiryId, { photoOffsetX: Number(e.target.value) })}
            className="w-full h-2.5 lg:h-2 bg-sky-100 rounded-lg appearance-none cursor-pointer accent-sky-600 touch-pan-x"
          />
        </div>

        {/* 3. Up / Down Slider */}
        <div className="bg-gradient-to-b from-rose-50/70 to-white p-2.5 rounded-xl border border-rose-200/80 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[11px] font-extrabold text-rose-950 uppercase tracking-wider shrink-0">
                ▲ Y ▼
              </span>
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-rose-200 text-rose-900 font-mono shrink-0">
                {photoOffsetY > 0 ? `+${photoOffsetY}` : photoOffsetY}px
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onUpdateCoords(inquiryId, { photoOffsetY: Math.max(-300, photoOffsetY - 10) })}
                className="min-w-[34px] min-h-[34px] lg:min-w-[26px] lg:min-h-[26px] px-1 rounded-lg bg-white border border-rose-300 hover:bg-rose-100 text-rose-900 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95"
                title="Move Up (-10px)"
                aria-label={`Move up ${inquiryId}`}
              >
                ▲
              </button>
              <button
                type="button"
                onClick={() => onUpdateCoords(inquiryId, { photoOffsetY: Math.min(300, photoOffsetY + 10) })}
                className="min-w-[34px] min-h-[34px] lg:min-w-[26px] lg:min-h-[26px] px-1 rounded-lg bg-white border border-rose-300 hover:bg-rose-100 text-rose-900 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95"
                title="Move Down (+10px)"
                aria-label={`Move down ${inquiryId}`}
              >
                ▼
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateCoords(inquiryId, {
                    photoZoom: 1.0,
                    photoOffsetX: 0,
                    photoOffsetY: 0,
                    photoRotate: 0
                  })
                }
                className="px-2 min-h-[34px] lg:min-h-[26px] rounded-lg bg-white border border-rose-300 hover:bg-rose-100 text-rose-800 font-bold text-[10px] flex items-center justify-center cursor-pointer active:scale-95"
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
            step="2"
            value={photoOffsetY}
            onChange={(e) => onUpdateCoords(inquiryId, { photoOffsetY: Number(e.target.value) })}
            className="w-full h-2.5 lg:h-2 bg-rose-100 rounded-lg appearance-none cursor-pointer accent-rose-600 touch-pan-x"
          />
        </div>
      </div>

      {/* Quick Presets Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200/70">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mr-0.5">
            Presets:
          </span>

          <button
            type="button"
            onClick={() => onUpdateCoords(inquiryId, { photoZoom: 0.85 })}
            className="px-2.5 py-1.5 min-h-[30px] sm:min-h-0 sm:py-0.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md text-[10px] font-bold cursor-pointer"
          >
            Zoom Out (0.85x)
          </button>

          <button
            type="button"
            onClick={() => onUpdateCoords(inquiryId, { photoOffsetX: 0, photoOffsetY: 0 })}
            className="px-2.5 py-1.5 min-h-[30px] sm:min-h-0 sm:py-0.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md text-[10px] font-bold cursor-pointer"
          >
            Center (0,0)
          </button>

          <button
            type="button"
            onClick={() => onUpdateCoords(inquiryId, { photoZoom: 1.25 })}
            className="px-2.5 py-1.5 min-h-[30px] sm:min-h-0 sm:py-0.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md text-[10px] font-bold cursor-pointer"
          >
            Face Zoom (1.25x)
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateCoords(inquiryId, {
                photoZoom: 1.0,
                photoOffsetX: 0,
                photoOffsetY: 0,
                photoRotate: 0
              })
            }
            className="px-2.5 py-1.5 min-h-[30px] sm:min-h-0 sm:py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-md text-[10px] font-bold cursor-pointer"
          >
            ↺ Reset All
          </button>
        </div>

        <span className="text-[10px] text-slate-400 font-medium hidden sm:inline">
          Tip: Drag directly on the preview photo to pan
        </span>
      </div>
    </div>
  );
});

FrameAlignmentSliders.displayName = 'FrameAlignmentSliders';
