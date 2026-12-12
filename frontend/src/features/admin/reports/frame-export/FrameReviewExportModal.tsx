'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  CameraIcon,
  XIcon,
  DownloadIcon,
  CheckCircleIcon,
  ClockIcon,
  RefreshCwIcon
} from '../../../../components/Icons';
import { FrameReviewExportModalProps } from './types';
import { useFrameReview } from './hooks/useFrameReview';
import { FrameExportToolbar } from './components/FrameExportToolbar';
import { FrameCard } from './components/FrameCard';
import { FrameExportLogDrawer } from './components/FrameExportLogDrawer';
import { FrameDuplicateWarningModal } from './components/FrameDuplicateWarningModal';

export const FrameReviewExportModal: React.FC<FrameReviewExportModalProps> = ({
  isOpen,
  onClose,
  defaultProgramId = ''
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const frame = useFrameReview({ isOpen, defaultProgramId });

  if (!isOpen || !mounted) return null;

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-hidden animate-in fade-in duration-150">
      <div className="relative bg-white rounded-none sm:rounded-3xl shadow-2xl border-0 sm:border border-slate-200 w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[92vh] flex flex-col overflow-hidden text-slate-800">
        {/* Compact Responsive Header */}
        <div className="px-3 py-2 sm:px-5 sm:py-3.5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-amber-50/60 via-white to-rose-50/60 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl bg-amber-100/80 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <CameraIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h2 className="text-xs sm:text-base font-extrabold text-slate-900 tracking-tight truncate">
                  Photo Frame Review &amp; Export
                </h2>
                <span className="hidden sm:inline-block text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                  60fps Preview
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium truncate sm:hidden">
                {frame.selectedProgram?.name || 'All Events'} • {frame.filteredSubmissions.length} couples
              </p>
              <p className="text-xs text-slate-500 font-medium truncate hidden sm:block">
                Drag photo directly or use sliders to align, then export high-res framed ZIP with batch tracking.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => frame.setIsLogDrawerOpen(true)}
              className="px-2 sm:px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer shadow-2xs"
              title="View past export batches & reset printed status"
            >
              <ClockIcon className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>Export Log</span>
            </button>

            <button
              type="button"
              onClick={frame.refreshSubmissions}
              className="p-1.5 sm:p-2 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              title="Refresh Submissions"
              aria-label="Refresh Submissions"
            >
              <RefreshCwIcon className={`w-4 h-4 ${frame.loadingSubmissions ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              aria-label="Close Modal"
            >
              <XIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Collapsible Mobile-First Toolbar */}
        <FrameExportToolbar
          programs={frame.programs}
          selectedProgramId={frame.selectedProgramId}
          onSelectProgram={frame.setSelectedProgramId}
          paymentFilter={frame.paymentFilter}
          onPaymentFilterChange={frame.setPaymentFilter}
          tierFilter={frame.tierFilter}
          onTierFilterChange={frame.setTierFilter}
          availableTiers={frame.availableTiers}
          paidCount={frame.paidCount}
          pendingCount={frame.pendingCount}
          totalAllCount={frame.totalAllCount}
          cplSearchQuery={frame.cplSearchQuery}
          onSearchChange={frame.setCplSearchQuery}
          printStatusFilter={frame.printStatusFilter}
          onPrintStatusFilterChange={frame.setPrintStatusFilter}
          totalCount={frame.totalCount}
          unprintedCount={frame.unprintedCount}
          modifiedCount={frame.modifiedCount}
          exportedCount={frame.exportedCount}
          onMarkSelectedExported={(st) => frame.handleMarkSelectedExported(st)}
          selectedCount={frame.selectedCount}
          filteredCount={frame.filteredSubmissions.length}
          totalSubmissionsCount={frame.submissions.length}
          onSelectAll={frame.handleSelectAll}
          onDeselectFiltered={frame.handleDeselectFiltered}
          onClearSelection={frame.handleClearSelection}
        />

        {/* Ready ZIP Download + Rollback Safety Banner */}
        {frame.readyDownload && (
          <div className="mx-3 sm:mx-5 mt-2 p-2.5 sm:p-3 bg-emerald-50 border border-emerald-300 text-emerald-950 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-xs animate-in fade-in slide-in-from-top-1 shrink-0">
            <div className="flex items-start sm:items-center gap-2 text-xs min-w-0">
              <div className="w-7 h-7 rounded-lg bg-emerald-200/80 text-emerald-900 flex items-center justify-center shrink-0">
                <CheckCircleIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="font-extrabold text-emerald-900 truncate">
                  ZIP Ready ({frame.readyDownload.count} photos
                  {frame.readyDownload.failedCount ? `, ${frame.readyDownload.failedCount} skipped` : ''})
                </p>
                <p className="text-emerald-700 text-[11px] truncate">
                  {frame.readyDownload.markedPrinted
                    ? 'If download failed or was blocked, click Save ZIP or Reset Batch to Unprinted.'
                    : 'Download ready. Click Confirm Printed once downloaded cleanly.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <a
                href={frame.readyDownload.url}
                download={frame.readyDownload.filename}
                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
              >
                <DownloadIcon className="w-3.5 h-3.5" />
                <span>Save ZIP</span>
              </a>

              {frame.readyDownload.markedPrinted && frame.readyDownload.exportedIds && frame.readyDownload.exportedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    frame.handleResetBatchToUnprinted(
                      frame.readyDownload!.exportedIds!,
                      frame.readyDownload!.batchNumber
                    )
                  }
                  className="px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded-xl text-xs font-extrabold cursor-pointer"
                >
                  Undo / Reset Unprinted
                </button>
              )}

              {!frame.readyDownload.markedPrinted &&
                frame.readyDownload.type === 'framed' &&
                frame.readyDownload.exportedIds &&
                frame.readyDownload.exportedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      frame.handleMarkSelectedExported(
                        'EXPORTED',
                        frame.readyDownload!.exportedIds!,
                        frame.readyDownload!.batchNumber ?? undefined,
                        'Confirmed printed from Ready Banner'
                      )
                    }
                    className="px-2.5 py-1.5 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-xl text-xs font-extrabold cursor-pointer"
                  >
                    Confirm Printed
                  </button>
                )}

              {frame.readyDownload.failedIds && frame.readyDownload.failedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => frame.handleLoadBatchSelection(frame.readyDownload!.failedIds!, true)}
                  className="px-2.5 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-900 border border-rose-300 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Inspect Skipped ({frame.readyDownload.failedIds.length})
                </button>
              )}

              <button
                type="button"
                onClick={frame.clearReadyDownload}
                className="px-2 py-1.5 text-emerald-700 hover:bg-emerald-100 rounded-xl text-xs font-bold cursor-pointer"
                title="Dismiss"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Cards Workspace */}
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 space-y-2.5 sm:space-y-3 bg-slate-100/60 min-h-0">
          {frame.loadingSubmissions ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-8 h-8 border-3 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-bold text-slate-600">Loading registrations with photos...</p>
            </div>
          ) : frame.filteredSubmissions.length === 0 ? (
            <div className="py-16 text-center space-y-3 bg-white rounded-2xl border border-slate-200 p-6">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <CameraIcon className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">No Registrations Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {frame.cplSearchQuery.trim()
                  ? 'No registrations match your search criteria. Try clearing the search filter.'
                  : `There are no ${frame.paymentFilter === 'PAID' ? 'paid' : frame.paymentFilter === 'PENDING' ? 'pending' : ''} registrations for the selected session and print filter.`}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 sm:space-y-3">
              {frame.totalPages > 1 && (
                <div className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 sm:py-2 flex items-center justify-between gap-2 shadow-2xs">
                  <span className="text-[11px] sm:text-xs text-slate-600 font-medium">
                    <strong className="text-slate-900">{(frame.currentPage - 1) * frame.pageSize + 1}</strong>–
                    <strong className="text-slate-900">
                      {Math.min(frame.currentPage * frame.pageSize, frame.filteredSubmissions.length)}
                    </strong>{' '}
                    of <strong className="text-slate-900">{frame.filteredSubmissions.length}</strong>
                  </span>
                  <div className="flex items-center gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => frame.setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={frame.currentPage === 1}
                      className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-lg font-bold text-slate-700 cursor-pointer"
                    >
                      ◀
                    </button>
                    <span className="px-2 font-bold text-slate-700 text-xs">
                      {frame.currentPage} / {frame.totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => frame.setCurrentPage((p) => Math.min(frame.totalPages, p + 1))}
                      disabled={frame.currentPage === frame.totalPages}
                      className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-lg font-bold text-slate-700 cursor-pointer"
                    >
                      ▶
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                {frame.paginatedSubmissions.map((sub) => (
                  <FrameCard
                    key={sub.inquiryId}
                    sub={sub}
                    isSelected={frame.selectedInquiryIds.includes(sub.inquiryId)}
                    onToggleSelect={frame.handleToggleSelect}
                    globalFrameImg={frame.globalFrameImg}
                    defaultProgramId={defaultProgramId}
                    autoSaveState={frame.autoSavingMap[sub.inquiryId]}
                    isSaving={frame.savingId === sub.inquiryId}
                    isSaved={Boolean(frame.savedSuccessIds[sub.inquiryId])}
                    isDownloadingPng={frame.downloadingSingleId === sub.inquiryId}
                    isAlignOpen={Boolean(frame.expandedAlignIds[sub.inquiryId])}
                    showTierBadge={frame.availableTiers.length > 1}
                    onToggleAlign={frame.handleToggleAlign}
                    onRotatePhoto={frame.handleRotatePhoto}
                    onSaveSingleAlignment={frame.handleSaveSingleAlignment}
                    onDownloadSingleFrame={frame.handleDownloadSingleFrame}
                    onUpdateCoords={frame.updateCoords}
                  />
                ))}
              </div>

              {frame.totalPages > 1 && (
                <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 shadow-2xs">
                  <span className="text-xs text-slate-600 font-medium">
                    Page <strong className="text-slate-900">{frame.currentPage}</strong> /{' '}
                    <strong className="text-slate-900">{frame.totalPages}</strong>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => frame.setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={frame.currentPage === 1}
                      className="px-3 py-1 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-lg font-bold text-slate-700 cursor-pointer text-xs"
                    >
                      ◀ Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => frame.setCurrentPage((p) => Math.min(frame.totalPages, p + 1))}
                      disabled={frame.currentPage === frame.totalPages}
                      className="px-3 py-1 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-lg font-bold text-slate-700 cursor-pointer text-xs"
                    >
                      Next ▶
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Slim Sticky Footer with Format Switch & Auto-mark Option */}
        <div className="px-3 py-2 sm:px-5 sm:py-3 border-t border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0 pb-[max(env(safe-area-inset-bottom),0.5rem)]">
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 sm:gap-3 text-xs">
            {/* JPG / PNG compact toggle */}
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => frame.setExportFormat('jpeg')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold cursor-pointer transition-all ${
                  frame.exportFormat === 'jpeg'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                JPG (Fast)
              </button>
              <button
                type="button"
                onClick={() => frame.setExportFormat('png')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold cursor-pointer transition-all ${
                  frame.exportFormat === 'png'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                PNG (HD)
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={frame.autoMarkPrinted}
                onChange={(e) => frame.setAutoMarkPrinted(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-amber-600 cursor-pointer"
              />
              <span>Auto-mark Printed</span>
            </label>

            {frame.zipping && (
              <span className="text-[11px] text-rose-600 font-bold animate-pulse truncate max-w-[200px]">
                {frame.zipProgress}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex px-3 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
            >
              Close
            </button>

            <button
              type="button"
              onClick={frame.handleDownloadRawZip}
              disabled={frame.zipping || frame.selectedCount === 0}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white font-bold rounded-xl text-xs shadow-xs cursor-pointer flex items-center justify-center gap-1 shrink-0"
            >
              <DownloadIcon className="w-3.5 h-3.5" />
              <span>Raw ({frame.selectedCount})</span>
            </button>

            <button
              type="button"
              onClick={frame.handleDownloadFramedZip}
              disabled={frame.zipping || frame.checkingDuplicates || frame.selectedCount === 0}
              className="flex-1 sm:flex-initial px-3.5 sm:px-4 py-2 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 disabled:opacity-50 text-white font-extrabold rounded-xl text-xs shadow-md cursor-pointer flex items-center justify-center gap-1.5 active:scale-95"
            >
              {frame.checkingDuplicates ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Checking Logs...</span>
                </>
              ) : frame.zipping ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{frame.zipPercent !== null ? `Zipping ${frame.zipPercent}%` : 'Processing...'}</span>
                </>
              ) : (
                <>
                  <DownloadIcon className="w-3.5 h-3.5" />
                  <span>Download Framed ZIP ({frame.selectedCount})</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Batch Export History & Printed Recovery Drawer */}
        <FrameExportLogDrawer
          isOpen={frame.isLogDrawerOpen}
          onClose={() => frame.setIsLogDrawerOpen(false)}
          logs={frame.exportLogs}
          loading={frame.loadingLogs}
          onRefresh={frame.fetchExportLogs}
          onLoadBatchSelection={frame.handleLoadBatchSelection}
          onResetBatchToUnprinted={frame.handleResetBatchToUnprinted}
        />

        {/* Duplicate / Already Printed Warning & Two-Step Confirm Modal */}
        <FrameDuplicateWarningModal
          isOpen={frame.duplicateWarning.isOpen}
          actionLabel={frame.duplicateWarning.actionLabel}
          duplicates={frame.duplicateWarning.duplicates}
          freshIds={frame.duplicateWarning.freshIds}
          onClose={frame.closeDuplicateWarning}
          onDeselectDuplicates={frame.handleDeselectDuplicatesInSelection}
          onProceed={frame.handleConfirmDuplicateWarning}
        />
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
