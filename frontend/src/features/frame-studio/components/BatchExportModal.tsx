import React from 'react';
import { BatchExportProgress, ExportFormat } from '../types';

interface BatchExportModalProps {
  isOpen: boolean;
  progress: BatchExportProgress;
  totalPhotos: number;
  format: ExportFormat;
  onFormatChange: (fmt: ExportFormat) => void;
  onStartExport: () => void;
  onCancelExport: () => void;
  onClose: () => void;
}

export function BatchExportModal({
  isOpen,
  progress,
  totalPhotos,
  format,
  onFormatChange,
  onStartExport,
  onCancelExport,
  onClose
}: BatchExportModalProps) {
  if (!isOpen) return null;

  const isRunning = progress.isExporting;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-stone-200 shadow-2xl overflow-hidden p-6 relative">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 border border-rose-200/80 flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900">
                બધા ફોટા ઝીપ ડાઉનલોડ (Bulk ZIP Export)
              </h3>
              <p className="text-xs text-stone-500">
                કુલ {totalPhotos} ફોટા હાઇ-રિઝોલ્યુશનમાં ફ્રેમ થઈ ઝીપ થશે
              </p>
            </div>
          </div>

          {!isRunning && (
            <button
              type="button"
              onClick={onClose}
              className="text-stone-400 hover:text-stone-700 p-1.5 rounded-lg hover:bg-stone-100 transition-colors"
            >
              ✕
            </button>
          )}
        </div>

        {/* Export Configuration (when not running) */}
        {!isRunning && progress.status !== 'complete' && (
          <div className="py-5 flex flex-col gap-4">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-2">
                ફાઇલ ફોર્મેટ પસંદ કરો (File Format)
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onFormatChange('png')}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    format === 'png'
                      ? 'border-rose-700 bg-rose-50/50 shadow-2xs'
                      : 'border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <div className="font-bold text-xs text-stone-900">PNG (લોસલેસ HD)</div>
                  <div className="text-[10px] text-stone-500 mt-0.5">
                    સર્વોત્તમ ક્વોલિટી, પ્રિન્ટિંગ માટે શ્રેષ્ઠ
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onFormatChange('jpeg')}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    format === 'jpeg'
                      ? 'border-rose-700 bg-rose-50/50 shadow-2xs'
                      : 'border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <div className="font-bold text-xs text-stone-900">JPEG (92% ક્વોલિટી)</div>
                  <div className="text-[10px] text-stone-500 mt-0.5">
                    નાની ઝીપ સાઇઝ, ઝડપી ડાઉનલોડ
                  </div>
                </button>
              </div>
            </div>

            <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200/80 text-amber-900 text-xs">
              <span className="font-bold">✓ બ્રાઉઝર-સાઇડ પ્રોસેસિંગ:</span> બધા ફોટા તમારા પોતાના ડિવાઇસમાં
              લોકલી ફ્રેમ થાય છે. પ્રોસેસ દરમિયાન બ્રાઉઝર ટેબ બંધ ન કરો.
            </div>

            <button
              type="button"
              onClick={onStartExport}
              className="w-full py-3 bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>એક્સપોર્ટ શરૂ કરો (Start Bulk Export)</span>
            </button>
          </div>
        )}

        {/* Live Progress Bar (when running) */}
        {isRunning && (
          <div className="py-6 flex flex-col gap-4">
            <div className="flex items-center justify-between text-xs font-bold text-stone-800">
              <span>
                {progress.status === 'zipping'
                  ? 'ઝીપ ફાઇલ કમ્પ્રેસ થઈ રહી છે...'
                  : `ફોટો પ્રોસેસિંગ: ${progress.current} / ${progress.total}`}
              </span>
              <span className="font-mono text-rose-700 text-sm">{progress.percent}%</span>
            </div>

            {/* Progress bar container */}
            <div className="w-full h-3 bg-stone-100 rounded-full overflow-hidden border border-stone-200 p-0.5">
              <div
                className="h-full bg-rose-700 rounded-full transition-all duration-150"
                style={{ width: `${progress.percent}%` }}
              />
            </div>

            <div className="text-[11px] text-stone-500 truncate text-center">
              હાલની ફાઇલ: <strong className="text-stone-700">{progress.currentFileName}</strong>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onCancelExport}
                className="w-full py-2 bg-stone-100 hover:bg-rose-50 text-stone-700 hover:text-rose-700 font-semibold text-xs rounded-xl border border-stone-200 transition-colors"
              >
                રદ કરો (Cancel Export)
              </button>
            </div>
          </div>
        )}

        {/* Complete State */}
        {!isRunning && progress.status === 'complete' && (
          <div className="py-6 text-center flex flex-col items-center">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h4 className="font-extrabold text-stone-900 text-base mb-1">
              ઝીપ ફાઇલ સફળતાપૂર્વક તૈયાર થઈ ગઈ!
            </h4>
            <p className="text-xs text-stone-500 max-w-sm mb-5">
              બધા {totalPhotos} ફોટા ફ્રેમ થઈને ડાઉનલોડ શરૂ થઈ ગયું છે.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl transition-colors"
            >
              પૂર્ણ (Done)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
