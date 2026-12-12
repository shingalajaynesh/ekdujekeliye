'use client';

import React from 'react';
import { DownloadIcon, XIcon, SparklesIcon } from '../../../../components/Icons';
import { BatchExportModalProps } from './types';
import { useBatchExport } from './hooks/useBatchExport';
import { BatchExportFormatSelector } from './components/BatchExportFormatSelector';
import { BatchExportFilterControls } from './components/BatchExportFilterControls';
import { FrameReviewExportModal } from '../FrameReviewExportModal';
import { FrameDuplicateWarningModal } from '../frame-export/components/FrameDuplicateWarningModal';

export const BatchExportModal: React.FC<BatchExportModalProps> = ({
  isOpen,
  onClose,
  defaultProgramId = '',
  defaultStatus = 'all',
  defaultPaymentStatus = 'all',
  defaultAttendance = 'all',
  defaultType = 'all'
}) => {
  const {
    programs,
    selectedFormat,
    setSelectedFormat,
    exportProgramId,
    setExportProgramId,
    exportStatus,
    setExportStatus,
    exportPaymentStatus,
    setExportPaymentStatus,
    exportAttendance,
    setExportAttendance,
    exportType,
    setExportType,
    searchQuery,
    setSearchQuery,
    isExporting,
    zipProgress,
    matchCount,
    countingMatches,
    showFrameReviewModal,
    setShowFrameReviewModal,
    duplicateWarning,
    closeDuplicateWarning,
    handleConfirmDuplicateWarning,
    handleExport
  } = useBatchExport({
    isOpen,
    defaultProgramId,
    defaultStatus,
    defaultPaymentStatus,
    defaultAttendance,
    defaultType,
    onClose
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 border border-slate-200 my-auto text-slate-800 animate-in fade-in-50 zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
        {/* Header */}
        <div className="flex justify-between items-center border-b border-slate-100 pb-3 sm:pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rose-50 to-amber-50 border border-rose-200 text-rose-700 flex items-center justify-center shadow-xs">
              <DownloadIcon className="w-5 h-5 flex-shrink-0" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                Export Center
              </h2>
              <p className="text-[11px] text-slate-500 font-medium">
                Choose format and customize categories to export verified records.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full transition-colors cursor-pointer"
            aria-label="Close Modal"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* 1. Format Choice Selector */}
        <BatchExportFormatSelector
          selectedFormat={selectedFormat}
          onSelectFormat={setSelectedFormat}
          onOpenFrameReview={() => setShowFrameReviewModal(true)}
        />

        {/* 2. Dynamic Category Filters */}
        <BatchExportFilterControls
          programs={programs}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          exportProgramId={exportProgramId}
          onProgramChange={setExportProgramId}
          exportStatus={exportStatus}
          onStatusChange={setExportStatus}
          exportPaymentStatus={exportPaymentStatus}
          onPaymentStatusChange={setExportPaymentStatus}
          exportAttendance={exportAttendance}
          onAttendanceChange={setExportAttendance}
          exportType={exportType}
          onTypeChange={setExportType}
        />

        {/* Live ZIP Progress Display */}
        {zipProgress && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-xs flex items-center gap-2 text-amber-900 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <span className="truncate">{zipProgress}</span>
          </div>
        )}

        {/* 3. Live Matching Preview Ribbon */}
        <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-3 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-bold text-slate-700">Estimated Match:</span>
          </div>
          <span className="font-extrabold font-mono text-slate-900">
            {countingMatches ? 'Calculating...' : matchCount !== null ? `${matchCount} Couple Records` : 'Ready'}
          </span>
        </div>

        {/* 4. Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="sm:w-28 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition-all cursor-pointer text-center"
          >
            Cancel
          </button>

          {selectedFormat === 'framed_zip' && (
            <button
              type="button"
              onClick={() => setShowFrameReviewModal(true)}
              className="flex-1 py-3 bg-gradient-to-r from-amber-600 via-amber-500 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-extrabold rounded-2xl text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-95"
            >
              <SparklesIcon className="w-4 h-4 flex-shrink-0" />
              <span>Review &amp; Adjust Frames</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting || matchCount === 0}
            className={`flex-1 py-3 text-white font-extrabold rounded-2xl text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
              selectedFormat === 'excel'
                ? 'bg-emerald-700 hover:bg-emerald-800'
                : selectedFormat === 'pdf'
                ? 'bg-rose-700 hover:bg-rose-800'
                : selectedFormat === 'framed_zip'
                ? 'bg-amber-600 hover:bg-amber-700'
                : selectedFormat === 'invitation_zip'
                ? 'bg-indigo-600 hover:bg-indigo-700'
                : 'bg-purple-700 hover:bg-purple-800'
            }`}
          >
            <DownloadIcon className="w-4 h-4 flex-shrink-0" />
            <span>
              {isExporting
                ? zipProgress || 'Processing...'
                : selectedFormat === 'excel'
                ? `Export ${matchCount !== null ? `(${matchCount}) ` : ''}Excel Sheet`
                : selectedFormat === 'pdf'
                ? `Export ${matchCount !== null ? `(${matchCount}) ` : ''}PDF Report`
                : selectedFormat === 'invitation_zip'
                ? `Export ${matchCount !== null ? `(${matchCount}) ` : ''}Invitation Cards ZIP`
                : selectedFormat === 'framed_zip'
                ? `Direct Export ZIP`
                : `Export ${matchCount !== null ? `(${matchCount}) ` : ''}Raw Photos ZIP`}
            </span>
          </button>
        </div>

        {/* Frame Review & Export Modal Integration */}
        <FrameReviewExportModal
          isOpen={showFrameReviewModal}
          onClose={() => setShowFrameReviewModal(false)}
          defaultProgramId={exportProgramId}
        />

        {/* Batch Export Framed ZIP Duplicate Warning Modal */}
        <FrameDuplicateWarningModal
          isOpen={duplicateWarning.isOpen}
          actionLabel="Batch Framed ZIP"
          duplicates={duplicateWarning.duplicates}
          freshIds={duplicateWarning.freshIds}
          onClose={closeDuplicateWarning}
          onProceed={handleConfirmDuplicateWarning}
        />
      </div>
    </div>
  );
};
