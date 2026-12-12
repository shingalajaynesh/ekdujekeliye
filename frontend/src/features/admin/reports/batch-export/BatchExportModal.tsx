'use client';

import React, { useEffect } from 'react';
import { DownloadIcon, XIcon, SparklesIcon, LinkIcon } from '../../../../components/Icons';
import { BatchExportModalProps } from './types';
import { useBatchExport } from './hooks/useBatchExport';
import { BatchExportFormatSelector } from './components/BatchExportFormatSelector';
import { BatchExportFilterControls } from './components/BatchExportFilterControls';
import { FrameReviewExportModal } from '../FrameReviewExportModal';
import { FrameDuplicateWarningModal } from '../frame-export/components/FrameDuplicateWarningModal';
import { InvitationReviewModal } from '../invitation-export/InvitationReviewModal';
import { PhotoLinksModal } from '../../registrations/components/PhotoLinksModal';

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
    showInvitationReviewModal,
    setShowInvitationReviewModal,
    showPhotoLinksModal,
    setShowPhotoLinksModal,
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

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (
        showPhotoLinksModal ||
        showInvitationReviewModal ||
        showFrameReviewModal ||
        duplicateWarning.isOpen
      ) {
        return;
      }
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isOpen,
    onClose,
    showPhotoLinksModal,
    showInvitationReviewModal,
    showFrameReviewModal,
    duplicateWarning.isOpen
  ]);

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-50 overflow-y-auto"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 my-auto text-slate-800 animate-in fade-in-50 zoom-in-95 h-[100dvh] sm:h-auto sm:max-h-[92dvh] flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Sticky Header */}
          <div className="flex justify-between items-center border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4 shrink-0 bg-white gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rose-50 to-amber-50 border border-rose-200 text-rose-700 flex items-center justify-center shadow-xs shrink-0">
                <DownloadIcon className="w-5 h-5 flex-shrink-0" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
                  Export Center
                </h2>
                <p className="text-[11px] text-slate-500 font-medium truncate">
                  Choose format, edit invitation photos, or export verified records.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowPhotoLinksModal(true)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Open Missing Couple Photo Links"
              >
                <LinkIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Photo Links</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full transition-colors cursor-pointer shrink-0"
                aria-label="Close Modal"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Content Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 overscroll-contain">
            {/* 1. Format Choice Selector */}
            <BatchExportFormatSelector
              selectedFormat={selectedFormat}
              onSelectFormat={setSelectedFormat}
              onOpenFrameReview={() => setShowFrameReviewModal(true)}
              onOpenInvitationReview={() => setShowInvitationReviewModal(true)}
              onOpenPhotoLinks={() => setShowPhotoLinksModal(true)}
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
          </div>

          {/* Sticky Mobile-Safe Footer Actions */}
          <div className="shrink-0 border-t border-slate-100 bg-white/95 backdrop-blur-xs px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-6 sm:py-4 flex flex-col-reverse sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="sm:w-28 min-h-[44px] py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition-all cursor-pointer text-center"
            >
              Cancel
            </button>

            {selectedFormat === 'invitation_zip' && (
              <button
                type="button"
                onClick={() => setShowInvitationReviewModal(true)}
                className="flex-1 min-h-[44px] py-3 bg-gradient-to-r from-indigo-600 to-rose-600 hover:from-indigo-700 hover:to-rose-700 text-white font-extrabold rounded-2xl text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <SparklesIcon className="w-4 h-4 flex-shrink-0" />
                <span>Edit / Adjust Photos</span>
              </button>
            )}

            {selectedFormat === 'framed_zip' && (
              <button
                type="button"
                onClick={() => setShowFrameReviewModal(true)}
                className="flex-1 min-h-[44px] py-3 bg-gradient-to-r from-amber-600 via-amber-500 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-extrabold rounded-2xl text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <SparklesIcon className="w-4 h-4 flex-shrink-0" />
                <span>Review &amp; Adjust Frames</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting || matchCount === 0}
              className={`flex-1 min-h-[44px] py-3 text-white font-extrabold rounded-2xl text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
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
        </div>
      </div>

      {/* Invitation Card Photo Editor & Multi-Card Studio */}
      <InvitationReviewModal
        isOpen={showInvitationReviewModal}
        onClose={() => setShowInvitationReviewModal(false)}
        defaultProgramId={exportProgramId}
      />

      {/* Frame Review & Export Modal Integration */}
      <FrameReviewExportModal
        isOpen={showFrameReviewModal}
        onClose={() => setShowFrameReviewModal(false)}
        defaultProgramId={exportProgramId}
      />

      {/* Missing Couple Photo Links Modal */}
      <PhotoLinksModal
        isOpen={showPhotoLinksModal}
        onClose={() => setShowPhotoLinksModal(false)}
        programId={exportProgramId || 'all'}
        programs={programs}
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
    </>
  );
};
