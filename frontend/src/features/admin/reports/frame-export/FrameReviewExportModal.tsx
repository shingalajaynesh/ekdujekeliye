'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CameraIcon, XIcon, DownloadIcon, CheckCircleIcon } from '../../../../components/Icons';
import { FrameReviewExportModalProps } from './types';
import { useFrameReview } from './hooks/useFrameReview';
import { FrameExportToolbar } from './components/FrameExportToolbar';
import { FrameCard } from './components/FrameCard';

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
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-hidden animate-in fade-in duration-200">
      <div className="bg-white rounded-none sm:rounded-3xl shadow-2xl border-0 sm:border border-slate-200 w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[92vh] flex flex-col overflow-hidden text-slate-800">
        {/* Modal Header */}
        <div className="p-3.5 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-amber-50/60 via-white to-rose-50/60 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-amber-100/80 border border-amber-200 text-amber-700 flex items-center justify-center shadow-xs shrink-0">
              <CameraIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
                  Photo Frame Review &amp; Export
                </h2>
                <span className="text-[9px] sm:text-[10px] font-extrabold uppercase px-1.5 sm:px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                  Live Preview
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium truncate hidden sm:block">
                Inspect, align with zoom &amp; shift, and download high-resolution framed photos individually or in bulk ZIP.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label="Close Modal"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar with Session, Payment, Tier Filter & Search */}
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
          onMarkSelectedExported={frame.handleMarkSelectedExported}
          selectedCount={frame.selectedCount}
          filteredCount={frame.filteredSubmissions.length}
          totalSubmissionsCount={frame.submissions.length}
          onSelectAll={frame.handleSelectAll}
          onDeselectFiltered={frame.handleDeselectFiltered}
          onClearSelection={frame.handleClearSelection}
        />

        {/* Direct Download Ready Fallback Banner */}
        {frame.readyDownload && (
          <div className="mx-3 sm:mx-5 mt-3 p-3 bg-emerald-50 border border-emerald-300 text-emerald-950 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center gap-2.5 text-xs text-center sm:text-left">
              <div className="w-8 h-8 rounded-lg bg-emerald-200/80 text-emerald-900 flex items-center justify-center flex-shrink-0">
                <CheckCircleIcon className="w-5 h-5" />
              </div>
              <div>
                <p className="font-extrabold text-emerald-900">
                  ZIP Archive Ready ({frame.readyDownload.count} photos generated)
                </p>
                <p className="text-emerald-700 text-[11px]">
                  If your browser blocked the automatic download, click the download button below.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <a
                href={frame.readyDownload.url}
                download={frame.readyDownload.filename}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer flex-1 sm:flex-initial transition-all active:scale-95"
              >
                <DownloadIcon className="w-4 h-4" />
                <span>Save {frame.readyDownload.filename}</span>
              </a>
              <button
                type="button"
                onClick={frame.clearReadyDownload}
                className="px-2.5 py-2 text-emerald-700 hover:bg-emerald-100 rounded-xl text-xs font-bold transition-all cursor-pointer"
                title="Dismiss"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Main List Area with Cards & Pagination */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3 bg-slate-100/60 min-h-0">
          {frame.loadingSubmissions ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-8 h-8 border-3 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-bold text-slate-600">Loading registrations with photos...</p>
            </div>
          ) : frame.filteredSubmissions.length === 0 ? (
            <div className="py-16 sm:py-20 text-center space-y-3 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <CameraIcon className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">No Registrations with Photos Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {frame.cplSearchQuery.trim()
                  ? 'No registrations match your search criteria. Try modifying your search or clearing the query.'
                  : `There are no ${frame.paymentFilter === 'PAID' ? 'paid' : frame.paymentFilter === 'PENDING' ? 'pending' : ''} registrations with couple photos for the selected session.`}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Pagination Banner if > 30 items */}
              {frame.totalPages > 1 && (
                <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 shadow-2xs">
                  <span className="text-xs text-slate-600 font-medium">
                    Showing <strong className="text-slate-900">{(frame.currentPage - 1) * frame.pageSize + 1}</strong>–
                    <strong className="text-slate-900">{Math.min(frame.currentPage * frame.pageSize, frame.filteredSubmissions.length)}</strong> of{' '}
                    <strong className="text-slate-900">{frame.filteredSubmissions.length}</strong> couples
                  </span>
                  <div className="flex items-center gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => frame.setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={frame.currentPage === 1}
                      className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-lg font-bold text-slate-700 cursor-pointer"
                    >
                      ◀ Prev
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
                      Next ▶
                    </button>
                  </div>
                </div>
              )}

              {/* Cards Grid */}
              <div className="grid grid-cols-1 gap-3">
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
                    onToggleAlign={frame.handleToggleAlign}
                    onRotatePhoto={frame.handleRotatePhoto}
                    onSaveSingleAlignment={frame.handleSaveSingleAlignment}
                    onDownloadSingleFrame={frame.handleDownloadSingleFrame}
                    onUpdateCoord={frame.updateCoord}
                  />
                ))}
              </div>

              {/* Bottom Pagination if > 30 items */}
              {frame.totalPages > 1 && (
                <div className="bg-white border border-slate-200 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 shadow-2xs">
                  <span className="text-xs text-slate-600 font-medium">
                    Page <strong className="text-slate-900">{frame.currentPage}</strong> of{' '}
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

        {/* Modal Footer */}
        <div className="p-3 sm:p-4 border-t border-slate-200 bg-white flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          <div className="text-xs text-slate-600 font-medium text-center sm:text-left w-full sm:w-auto">
            Ready to export: <strong className="text-slate-900 font-extrabold">{frame.selectedCount}</strong> selected photos
            {frame.tierFilter !== 'ALL' && (
              <span className="text-amber-700 font-extrabold ml-1.5 px-2 py-0.5 bg-amber-50 rounded-md border border-amber-200">
                {frame.availableTiers.find((t) => t.id === frame.tierFilter)?.name || frame.tierFilter}
              </span>
            )}
            {frame.paymentFilter !== 'ALL' && (
              <span className="text-slate-500 ml-1">({frame.paymentFilter})</span>
            )}
            {frame.zipping && (
              <span className="ml-2 text-rose-600 font-bold animate-pulse">
                {frame.zipProgress}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs transition-all cursor-pointer flex-1 sm:flex-initial"
            >
              Close
            </button>

            <button
              type="button"
              onClick={frame.handleDownloadRawZip}
              disabled={frame.zipping || frame.selectedCount === 0}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition-all shadow-xs cursor-pointer flex items-center justify-center gap-1.5 flex-1 sm:flex-initial"
            >
              <DownloadIcon className="w-3.5 h-3.5" />
              <span>Raw ZIP ({frame.selectedCount})</span>
            </button>

            <button
              type="button"
              onClick={frame.handleDownloadFramedZip}
              disabled={frame.zipping || frame.selectedCount === 0}
              className="w-full sm:w-auto px-4 py-2.5 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 disabled:opacity-50 text-white font-extrabold rounded-xl text-xs transition-all shadow-md cursor-pointer flex items-center justify-center gap-2 active:scale-95"
            >
              {frame.zipping ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>
                    {frame.zipProgress ||
                      (frame.zipPercent !== null ? `Zipping (${frame.zipPercent}%)...` : 'Processing...')}
                  </span>
                </>
              ) : (
                <>
                  <DownloadIcon className="w-4 h-4" />
                  <span>Download Framed ZIP ({frame.selectedCount})</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
