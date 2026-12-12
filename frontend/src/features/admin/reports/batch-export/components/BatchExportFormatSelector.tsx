import React from 'react';
import { DownloadIcon, CameraIcon, SparklesIcon, LinkIcon } from '../../../../../components/Icons';
import { ExportFormat } from '../types';

interface BatchExportFormatSelectorProps {
  selectedFormat: ExportFormat;
  onSelectFormat: (format: ExportFormat) => void;
  onOpenFrameReview: () => void;
  onOpenInvitationReview?: () => void;
  onOpenPhotoLinks?: () => void;
}

export const BatchExportFormatSelector: React.FC<BatchExportFormatSelectorProps> = ({
  selectedFormat,
  onSelectFormat,
  onOpenFrameReview,
  onOpenInvitationReview,
  onOpenPhotoLinks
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

      {/* Invitation ZIP Note Banner + Photo Studio & Photo Links Actions */}
      {selectedFormat === 'invitation_zip' && (
        <div className="p-3.5 bg-indigo-50/90 border border-indigo-200 rounded-2xl space-y-3 animate-in fade-in">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <SparklesIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-extrabold text-indigo-950">
                Personalized Invitation Photo Studio &amp; Bulk Cards
              </h4>
              <p className="text-[11px] text-indigo-900/85 font-medium leading-relaxed mt-0.5">
                Adjust crop, zoom, rotation, or upload replacement couple photos across multiple invitation cards at once. Missing-photo couples are skipped cleanly and listed in <code className="font-mono text-[10px] bg-white/80 px-1 py-0.5 rounded">Skipped_Missing_Photo_Links.csv</code>.
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            {onOpenInvitationReview && (
              <button
                type="button"
                onClick={onOpenInvitationReview}
                className="flex-1 min-h-[42px] px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-rose-600 hover:from-indigo-700 hover:to-rose-700 text-white font-extrabold text-xs rounded-xl shadow-xs cursor-pointer flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <SparklesIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Edit &amp; Adjust Invitation Photos</span>
                <span>&rarr;</span>
              </button>
            )}
            {onOpenPhotoLinks && (
              <button
                type="button"
                onClick={onOpenPhotoLinks}
                className="min-h-[42px] px-3.5 py-2 bg-white hover:bg-indigo-100/70 text-indigo-900 border border-indigo-200 font-extrabold text-xs rounded-xl shadow-xs cursor-pointer flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <LinkIcon className="w-3.5 h-3.5 shrink-0 text-indigo-700" />
                <span>Missing Photo Links</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Raw ZIP Photo Links Helper */}
      {selectedFormat === 'raw_zip' && onOpenPhotoLinks && (
        <div className="p-3 bg-purple-50/80 border border-purple-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-in fade-in">
          <p className="text-[11px] text-purple-950 font-medium leading-relaxed">
            Want to request photos from couples who haven&apos;t uploaded yet? Share direct upload links in one click.
          </p>
          <button
            type="button"
            onClick={onOpenPhotoLinks}
            className="min-h-[40px] px-3.5 py-2 bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs rounded-xl shadow-xs shrink-0 cursor-pointer flex items-center justify-center gap-1.5 transition-all active:scale-95"
          >
            <LinkIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Open Photo Links</span>
          </button>
        </div>
      )}

      {/* Framed ZIP Review Banner */}
      {selectedFormat === 'framed_zip' && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 animate-in fade-in">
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
          <div className="flex flex-col sm:flex-row gap-2 shrink-0">
            {onOpenPhotoLinks && (
              <button
                type="button"
                onClick={onOpenPhotoLinks}
                className="min-h-[40px] px-3 py-2 bg-white hover:bg-amber-100/70 text-amber-950 border border-amber-200 font-extrabold text-xs rounded-xl shadow-xs cursor-pointer flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <LinkIcon className="w-3.5 h-3.5" />
                <span>Photo Links</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenFrameReview}
              className="min-h-[40px] px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl shadow-xs shrink-0 cursor-pointer flex items-center justify-center gap-1.5 transition-all whitespace-nowrap active:scale-95"
            >
              <span>Launch Frame Review</span>
              <span>&rarr;</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
