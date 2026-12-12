import React from 'react';
import { DownloadIcon, CameraIcon, SparklesIcon } from '../../../../../components/Icons';
import { ExportFormat } from '../types';

interface BatchExportFormatSelectorProps {
  selectedFormat: ExportFormat;
  onSelectFormat: (format: ExportFormat) => void;
  onOpenFrameReview: () => void;
}

export const BatchExportFormatSelector: React.FC<BatchExportFormatSelectorProps> = ({
  selectedFormat,
  onSelectFormat,
  onOpenFrameReview
}) => {
  return (
    <div className="space-y-1.5">
      <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-wider">
        1. Select Export Format
      </label>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        <button
          type="button"
          onClick={() => onSelectFormat('excel')}
          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
            selectedFormat === 'excel'
              ? 'bg-emerald-50/90 border-emerald-400 ring-2 ring-emerald-500/20 text-emerald-950 shadow-xs'
              : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
          }`}
        >
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
              selectedFormat === 'excel' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-slate-200 text-slate-600'
            }`}
          >
            <DownloadIcon className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <span className="font-extrabold text-[11px] block truncate">Excel Sheet</span>
            <span className="text-[9px] text-slate-500 block truncate">.CSV Data</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectFormat('pdf')}
          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
            selectedFormat === 'pdf'
              ? 'bg-rose-50/90 border-rose-400 ring-2 ring-rose-500/20 text-rose-950 shadow-xs'
              : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
          }`}
        >
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
              selectedFormat === 'pdf' ? 'bg-rose-600 text-white shadow-xs' : 'bg-slate-200 text-slate-600'
            }`}
          >
            <DownloadIcon className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <span className="font-extrabold text-[11px] block truncate">PDF Report</span>
            <span className="text-[9px] text-slate-500 block truncate">.PDF Doc</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectFormat('invitation_zip')}
          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
            selectedFormat === 'invitation_zip'
              ? 'bg-indigo-50/90 border-indigo-400 ring-2 ring-indigo-500/20 text-indigo-950 shadow-xs'
              : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
          }`}
        >
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
              selectedFormat === 'invitation_zip' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-200 text-slate-600'
            }`}
          >
            <SparklesIcon className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <span className="font-extrabold text-[11px] block truncate">Invitation Cards</span>
            <span className="text-[9px] text-slate-500 block truncate">Card .ZIP</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectFormat('framed_zip')}
          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
            selectedFormat === 'framed_zip'
              ? 'bg-amber-50/90 border-amber-400 ring-2 ring-amber-500/20 text-amber-950 shadow-xs'
              : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
          }`}
        >
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
              selectedFormat === 'framed_zip' ? 'bg-amber-600 text-white shadow-xs' : 'bg-slate-200 text-slate-600'
            }`}
          >
            <CameraIcon className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <span className="font-extrabold text-[11px] block truncate">Framed ZIP</span>
            <span className="text-[9px] text-slate-500 block truncate">Frame + Token</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectFormat('raw_zip')}
          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
            selectedFormat === 'raw_zip'
              ? 'bg-purple-50/90 border-purple-400 ring-2 ring-purple-500/20 text-purple-950 shadow-xs'
              : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
          }`}
        >
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
              selectedFormat === 'raw_zip' ? 'bg-purple-600 text-white shadow-xs' : 'bg-slate-200 text-slate-600'
            }`}
          >
            <CameraIcon className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <span className="font-extrabold text-[11px] block truncate">Raw Photos</span>
            <span className="text-[9px] text-slate-500 block truncate">Original ZIP</span>
          </div>
        </button>
      </div>

      {/* Invitation ZIP Note Banner */}
      {selectedFormat === 'invitation_zip' && (
        <div className="p-3 bg-indigo-50/80 border border-indigo-200 rounded-2xl text-[11px] text-indigo-950 font-medium leading-relaxed">
          <span className="font-extrabold">Bulk Personalized Invitation Cards:</span> Downloads official rendered invitation cards for matching couples with uploaded photos. Couples missing a couple photo are automatically skipped and listed in <code className="font-mono text-[10px] bg-white/80 px-1 py-0.5 rounded">Skipped_Missing_Photo_Links.csv</code> inside the ZIP.
        </div>
      )}

      {/* Framed ZIP Review Banner */}
      {selectedFormat === 'framed_zip' && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <SparklesIcon className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-amber-950">Photo Frame Alignment Review</h4>
              <p className="text-[11px] text-amber-800/80 font-medium">
                Review each couple photo inside the frame, adjust zoom and vertical shift, or download individual PNGs.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenFrameReview}
            className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5 transition-all whitespace-nowrap active:scale-95"
          >
            <span>Launch Frame Review</span>
            <span>&rarr;</span>
          </button>
        </div>
      )}
    </div>
  );
};
