import { PhotoItem } from '../types';

interface AdjustmentPanelProps {
  activePhoto: PhotoItem | null;
  totalPhotos: number;
  onUpdateAdjustments: (adjustments: Partial<PhotoItem['adjustments']>) => void;
  onResetAdjustments: () => void;
  onApplyToAllPhotos: () => void;
  onDownloadSingle: (format: 'png' | 'jpeg') => void;
  onOpenBatchExportModal: () => void;
  isDownloadingSingle?: boolean;
}

export function AdjustmentPanel({
  activePhoto,
  totalPhotos,
  onUpdateAdjustments,
  onResetAdjustments,
  onApplyToAllPhotos,
  onDownloadSingle,
  onOpenBatchExportModal,
  isDownloadingSingle = false
}: AdjustmentPanelProps) {
  if (!activePhoto) {
    return (
      <div className="w-full bg-white rounded-2xl border border-stone-200/90 shadow-xs p-5 text-center text-stone-400">
        <p className="text-xs">કંટ્રોલ માટે ફોટો સિલેક્ટ કરો (Select a photo to adjust)</p>
      </div>
    );
  }

  const { zoom, offsetX, offsetY, rotation, flipH, flipV, fitMode } = activePhoto.adjustments;

  return (
    <div className="w-full bg-white rounded-2xl border border-stone-200/90 shadow-xs p-4 sm:p-5 flex flex-col gap-4">
      {/* Title */}
      <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
        <div>
          <h3 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
            <span>૩-એક્સિસ એડજસ્ટમેન્ટ (3-Axis Alignment)</span>
          </h3>
          <p className="text-[11px] text-stone-500">
            ફોટો પોઝિશન, ઝૂમ, રોટેશન અને પરફેક્ટ ફ્રેમિંગ સેટ કરો
          </p>
        </div>

        <button
          type="button"
          onClick={onResetAdjustments}
          className="text-[11px] font-bold text-stone-600 hover:text-rose-700 hover:bg-stone-100 px-2.5 py-1 rounded-lg border border-stone-200 transition-colors"
        >
          રીસેટ (Reset)
        </button>
      </div>

      {/* 1. Zoom Control */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs font-semibold text-stone-700">
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5 text-stone-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
            </svg>
            <span>ઝૂમ (Zoom Scale)</span>
          </span>
          <span className="font-mono text-stone-900 bg-stone-100 px-2 py-0.5 rounded text-[11px]">
            {Math.round(zoom * 100)}%
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUpdateAdjustments({ zoom: Math.max(0.2, parseFloat((zoom - 0.05).toFixed(2))) })}
            className="w-7 h-7 flex items-center justify-center rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs"
            title="Zoom Out"
          >
            -
          </button>
          <input
            type="range"
            min="0.2"
            max="3.5"
            step="0.02"
            value={zoom}
            onChange={(e) => onUpdateAdjustments({ zoom: parseFloat(e.target.value) })}
            className="flex-1 accent-rose-700 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => onUpdateAdjustments({ zoom: Math.min(3.5, parseFloat((zoom + 0.05).toFixed(2))) })}
            className="w-7 h-7 flex items-center justify-center rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs"
            title="Zoom In"
          >
            +
          </button>
        </div>
      </div>

      {/* 2. Pan X (Left / Right) */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs font-semibold text-stone-700">
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5 text-stone-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            <span>ડાબે / જમણે (Left / Right - Pan X)</span>
          </span>
          <span className="font-mono text-stone-900 bg-stone-100 px-2 py-0.5 rounded text-[11px]">
            {offsetX} px
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onUpdateAdjustments({ offsetX: offsetX - 50 })}
              className="px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700"
              title="-50px Left"
            >
              -50
            </button>
            <button
              type="button"
              onClick={() => onUpdateAdjustments({ offsetX: offsetX - 10 })}
              className="px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700"
              title="-10px Left"
            >
              -10
            </button>
          </div>

          <input
            type="range"
            min="-500"
            max="500"
            step="2"
            value={offsetX}
            onChange={(e) => onUpdateAdjustments({ offsetX: parseInt(e.target.value, 10) })}
            className="flex-1 accent-rose-700 cursor-pointer"
          />

          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onUpdateAdjustments({ offsetX: offsetX + 10 })}
              className="px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700"
              title="+10px Right"
            >
              +10
            </button>
            <button
              type="button"
              onClick={() => onUpdateAdjustments({ offsetX: offsetX + 50 })}
              className="px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700"
              title="+50px Right"
            >
              +50
            </button>
          </div>
        </div>
      </div>

      {/* 3. Pan Y (Up / Down) */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs font-semibold text-stone-700">
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5 text-stone-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4m6 4v12m0 0l4-4m-4 4l-4-4" />
            </svg>
            <span>ઉપર / નીચે (Up / Down - Pan Y)</span>
          </span>
          <span className="font-mono text-stone-900 bg-stone-100 px-2 py-0.5 rounded text-[11px]">
            {offsetY} px
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onUpdateAdjustments({ offsetY: offsetY - 50 })}
              className="px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700"
              title="-50px Up"
            >
              -50
            </button>
            <button
              type="button"
              onClick={() => onUpdateAdjustments({ offsetY: offsetY - 10 })}
              className="px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700"
              title="-10px Up"
            >
              -10
            </button>
          </div>

          <input
            type="range"
            min="-500"
            max="500"
            step="2"
            value={offsetY}
            onChange={(e) => onUpdateAdjustments({ offsetY: parseInt(e.target.value, 10) })}
            className="flex-1 accent-rose-700 cursor-pointer"
          />

          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onUpdateAdjustments({ offsetY: offsetY + 10 })}
              className="px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700"
              title="+10px Down"
            >
              +10
            </button>
            <button
              type="button"
              onClick={() => onUpdateAdjustments({ offsetY: offsetY + 50 })}
              className="px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700"
              title="+50px Down"
            >
              +50
            </button>
          </div>
        </div>
      </div>

      {/* 4. Rotation & Flips */}
      <div className="flex flex-col gap-1.5 pt-1">
        <div className="flex items-center justify-between text-xs font-semibold text-stone-700">
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5 text-stone-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>રોટેશન અને ફ્લિપ (Rotate & Flip)</span>
          </span>
          <span className="font-mono text-stone-900 bg-stone-100 px-2 py-0.5 rounded text-[11px]">
            {rotation}°
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUpdateAdjustments({ rotation: (rotation + 90) % 360 })}
            className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs flex items-center gap-1 shrink-0"
            title="Rotate 90 degrees"
          >
            <span>+90°</span>
          </button>

          <input
            type="range"
            min="-180"
            max="180"
            step="1"
            value={rotation}
            onChange={(e) => onUpdateAdjustments({ rotation: parseInt(e.target.value, 10) })}
            className="flex-1 accent-rose-700 cursor-pointer"
          />

          <button
            type="button"
            onClick={() => onUpdateAdjustments({ rotation: 0 })}
            className="px-2 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-[11px] font-semibold text-stone-600 shrink-0"
            title="Reset rotation to 0"
          >
            0°
          </button>
        </div>

        <div className="flex items-center gap-2 mt-1">
          <button
            type="button"
            onClick={() => onUpdateAdjustments({ flipH: !flipH })}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all ${
              flipH
                ? 'bg-rose-50 text-rose-700 border-rose-300'
                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
          >
            ⇄ આડી ફ્લિપ (Flip H)
          </button>

          <button
            type="button"
            onClick={() => onUpdateAdjustments({ flipV: !flipV })}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all ${
              flipV
                ? 'bg-rose-50 text-rose-700 border-rose-300'
                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
          >
            ⇅ ઉભી ફ્લિપ (Flip V)
          </button>
        </div>
      </div>

      {/* 5. Presets */}
      <div className="flex items-center gap-2 pt-1 border-t border-stone-100">
        <button
          type="button"
          onClick={() => onUpdateAdjustments({ fitMode: 'cover', zoom: 1.0, offsetX: 0, offsetY: 0 })}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all ${
            fitMode === 'cover'
              ? 'bg-stone-900 text-white border-stone-900'
              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
          }`}
        >
          ફૂલ કવર (Cover)
        </button>

        <button
          type="button"
          onClick={() => onUpdateAdjustments({ fitMode: 'contain', zoom: 1.0, offsetX: 0, offsetY: 0 })}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all ${
            fitMode === 'contain'
              ? 'bg-stone-900 text-white border-stone-900'
              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
          }`}
        >
          કન્ટેઇન (Contain)
        </button>

        <button
          type="button"
          onClick={() => onUpdateAdjustments({ offsetX: 0, offsetY: 0 })}
          className="flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold bg-stone-50 text-stone-700 border border-stone-200 hover:bg-stone-100"
        >
          સેન્ટર (Center)
        </button>
      </div>

      {/* 6. Mass Sync: APPLY TO ALL 500 PHOTOS */}
      {totalPhotos > 1 && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onApplyToAllPhotos}
            className="w-full py-2.5 px-3 bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            <span>આ સેટિંગ્સ બધા {totalPhotos} ફોટા પર લાગુ કરો (Apply to All)</span>
          </button>
          <p className="text-[10px] text-stone-400 text-center mt-1">
            ૧-ક્લિકમાં બધા ૫૦૦ ફોટાનું એલાઇનમેન્ટ અને ઝૂમ સેવ થશે
          </p>
        </div>
      )}

      {/* 7. Export Action Buttons */}
      <div className="pt-2 border-t border-stone-100 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => onDownloadSingle('png')}
          disabled={isDownloadingSingle}
          className="w-full py-2.5 px-4 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          <span>આ સિંગલ ફોટો ડાઉનલોડ કરો (Download Photo)</span>
        </button>

        {totalPhotos > 0 && (
          <button
            type="button"
            onClick={onOpenBatchExportModal}
            className="w-full py-3 px-4 bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-sm rounded-xl shadow-md transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            <span>બધા {totalPhotos} ફોટા ઝીપ ડાઉનલોડ કરો (Export All to ZIP)</span>
          </button>
        )}
      </div>
    </div>
  );
}
