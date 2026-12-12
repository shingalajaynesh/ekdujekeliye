'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CameraIcon,
  CheckIcon,
  DownloadIcon,
  FilterIcon,
  RefreshCwIcon,
  SearchIcon,
  SparklesIcon,
  XIcon
} from '../../../../components/Icons';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { formatToDDMMYYYY } from '../../../../utils/dateFormat';
import { PhotoLinksModal } from '../../registrations/components/PhotoLinksModal';
import { InvitationReviewCard } from './components/InvitationReviewCard';
import { InvitationCohortFilter, useInvitationReview } from './hooks/useInvitationReview';

interface InvitationReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProgramId?: string;
}

export const InvitationReviewModal: React.FC<InvitationReviewModalProps> = ({
  isOpen,
  onClose,
  defaultProgramId = ''
}) => {
  const [mounted, setMounted] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [showPhotoLinksModal, setShowPhotoLinksModal] = useState(false);

  const review = useInvitationReview({ isOpen, defaultProgramId });

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showPhotoLinksModal) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, showPhotoLinksModal]);

  if (!isOpen || !mounted) return null;

  const cohortTabs: Array<{ id: InvitationCohortFilter; label: string; count: number }> = [
    { id: 'APPROVED_WITH_PHOTO', label: 'Approved + Photo', count: review.counts.approvedWithPhoto },
    { id: 'APPROVED_ALL', label: 'All Approved', count: review.counts.approvedAll },
    { id: 'MISSING_PHOTO', label: 'Missing Photo', count: review.counts.missingPhoto },
    { id: 'PENDING', label: 'Pending', count: review.counts.pending },
    { id: 'ALL', label: 'All', count: review.counts.total }
  ];

  const modalContent = (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-sm overflow-hidden animate-in fade-in duration-150">
      <div className="relative bg-white rounded-none sm:rounded-3xl shadow-2xl border-0 sm:border border-slate-200 w-full max-w-6xl h-[100dvh] sm:h-[92dvh] flex flex-col overflow-hidden text-slate-800">
        {/* Compact Sticky Header */}
        <div className="px-3 py-2.5 sm:px-5 sm:py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-gradient-to-r from-indigo-50/70 via-white to-rose-50/60 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl bg-indigo-100 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
              <SparklesIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-base font-extrabold text-slate-900 truncate">
                Invitation Card Photo Studio &amp; Bulk Editor
              </h2>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                {review.selectedProgram?.name || 'Event'} &bull; Adjust Zoom / X / Y / Rotate
                {review.loadDurationMs !== null ? ` \u2022 ${(review.loadDurationMs / 1000).toFixed(2)}s (${review.counts.total})` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowPhotoLinksModal(true)}
              className="px-2.5 py-1.5 min-h-[36px] bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              title="Open Missing Photo Upload Links"
            >
              <CameraIcon className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span className="hidden xs:inline">Photo Links</span>
              <span className="font-mono text-[10px] px-1 py-0.5 rounded bg-amber-200/70">
                {review.counts.missingPhoto}
              </span>
            </button>

            <button
              type="button"
              onClick={review.fetchSubmissions}
              className="p-2 min-h-[36px] min-w-[36px] text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 cursor-pointer flex items-center justify-center"
              aria-label="Refresh invitations"
              title="Refresh"
            >
              <RefreshCwIcon className={`w-4 h-4 ${review.loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 min-h-[36px] min-w-[36px] text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 cursor-pointer flex items-center justify-center"
              aria-label="Close studio"
            >
              <XIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search + Mobile Filter Toggle + Responsive Filters */}
        <div className="px-3 py-2 sm:px-5 sm:py-3 border-b border-slate-200 bg-slate-50/70 space-y-2 shrink-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={review.searchQuery}
                onChange={(e) => review.setSearchQuery(e.target.value)}
                placeholder="Search Token ID, name, or mobile..."
                className="w-full pl-9 pr-3 py-2 min-h-[40px] bg-white border border-slate-200 rounded-xl text-base md:text-xs font-medium text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className={`md:hidden px-3 py-2 min-h-[40px] rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                mobileFiltersOpen
                  ? 'bg-indigo-600 text-white border-indigo-700'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              <FilterIcon className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>
          </div>

          <div className={`${mobileFiltersOpen ? 'block' : 'hidden md:block'} space-y-2 pt-0.5`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              <LuxurySelect
                label="Seminar Batch"
                value={review.selectedProgramId}
                onChange={review.setSelectedProgramId}
                options={[
                  { value: 'all', label: 'All Events' },
                  ...review.programs.map((p) => ({
                    value: p.id,
                    label: p.name,
                    sublabel: formatToDDMMYYYY(p.date)
                  }))
                ]}
              />

              <LuxurySelect
                label="Ticket Tier"
                value={review.tierFilter}
                onChange={review.setTierFilter}
                options={[
                  { value: 'ALL', label: 'All Tiers' },
                  ...review.availableTiers.map((t) => ({ value: t, label: t }))
                ]}
              />

              <div className="flex items-end gap-1.5">
                <button
                  type="button"
                  onClick={review.handleSelectFilteredWithPhoto}
                  className="flex-1 px-2.5 py-2 min-h-[40px] bg-white hover:bg-slate-100 border border-slate-300 rounded-xl text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  Select All Valid
                </button>
                <button
                  type="button"
                  onClick={review.handleSelectPage}
                  className="px-2.5 py-2 min-h-[40px] bg-white hover:bg-slate-100 border border-slate-300 rounded-xl text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  + Page
                </button>
                <button
                  type="button"
                  onClick={review.handleClearSelection}
                  className="px-2.5 py-2 min-h-[40px] bg-white hover:bg-slate-100 border border-slate-300 rounded-xl text-[11px] font-bold text-slate-600 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {cohortTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => review.setCohortFilter(tab.id)}
                  className={`px-2.5 py-1.5 min-h-[34px] rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer flex items-center gap-1.5 ${
                    review.cohortFilter === tab.id
                      ? 'bg-indigo-600 text-white border-indigo-700 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-black/15">
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Scrollable Multi-Card Grid */}
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 bg-slate-100/70 min-h-0">
          {review.loading ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-bold text-slate-600">Loading invitation studio...</p>
            </div>
          ) : review.filteredSubmissions.length === 0 ? (
            <div className="py-16 text-center space-y-2 bg-white rounded-2xl border border-slate-200 p-6">
              <SparklesIcon className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-extrabold text-slate-900">No Matching Invitation Records</p>
              <p className="text-xs text-slate-500">
                Adjust the search query, tier, or cohort tabs above.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {review.totalPages > 1 && (
                <div className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 flex items-center justify-between text-xs shadow-2xs">
                  <span className="text-slate-600 font-medium">
                    <strong className="text-slate-900">{(review.currentPage - 1) * review.pageSize + 1}</strong>–
                    <strong className="text-slate-900">
                      {Math.min(review.currentPage * review.pageSize, review.filteredSubmissions.length)}
                    </strong>{' '}
                    of <strong className="text-slate-900">{review.filteredSubmissions.length}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => review.setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={review.currentPage === 1}
                      className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-lg font-bold cursor-pointer"
                    >
                      ◀
                    </button>
                    <span className="px-2 font-mono font-bold">
                      {review.currentPage}/{review.totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => review.setCurrentPage((p) => Math.min(review.totalPages, p + 1))}
                      disabled={review.currentPage === review.totalPages}
                      className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-lg font-bold cursor-pointer"
                    >
                      ▶
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5">
                {review.paginatedSubmissions.map((sub) => (
                  <InvitationReviewCard
                    key={sub.inquiryId}
                    sub={sub}
                    program={review.getProgramForSubmission(sub)}
                    isSelected={review.selectedIds.includes(sub.inquiryId)}
                    onToggleSelect={review.handleToggleSelect}
                    autoSaveState={review.autoSaveMap[sub.inquiryId]}
                    isSaving={review.savingId === sub.inquiryId}
                    isUploadingPhoto={review.uploadingPhotoId === sub.inquiryId}
                    isDownloading={review.downloadingSingleId === sub.inquiryId}
                    isSaved={Boolean(review.savedIds[sub.inquiryId])}
                    isAlignOpen={!review.collapsedAlignIds[sub.inquiryId]}
                    onToggleAlign={review.handleToggleAlign}
                    onUpdateCoords={review.handleUpdateCoords}
                    onRotatePhoto={review.handleRotatePhoto}
                    onSaveSingle={review.handleSaveSingle}
                    onUploadPhoto={review.handleUploadPhoto}
                    onDownloadSingle={review.handleDownloadSingle}
                  />
                ))}
              </div>

              {review.totalPages > 1 && (
                <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between text-xs shadow-2xs">
                  <span className="text-slate-600 font-medium">
                    Page <strong className="text-slate-900">{review.currentPage}</strong> /{' '}
                    <strong className="text-slate-900">{review.totalPages}</strong>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => review.setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={review.currentPage === 1}
                      className="px-3 py-1.5 min-h-[38px] bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-lg font-bold cursor-pointer"
                    >
                      ◀ Prev
                    </button>
                    <button
                      type="button"
                      onClick={() => review.setCurrentPage((p) => Math.min(review.totalPages, p + 1))}
                      disabled={review.currentPage === review.totalPages}
                      className="px-3 py-1.5 min-h-[38px] bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-lg font-bold cursor-pointer"
                    >
                      Next ▶
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Mobile-Safe Footer */}
        <div className="px-3 py-2.5 sm:px-5 sm:py-3 border-t border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0 pb-[max(env(safe-area-inset-bottom),0.65rem)]">
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 text-xs">
            <span className="font-bold text-slate-700">
              Selected: <strong className="font-mono text-indigo-700">{review.selectedIds.length}</strong>
            </span>
            {review.zipping && review.zipProgress && (
              <span className="text-[11px] font-bold text-indigo-700 animate-pulse truncate max-w-[240px]">
                {review.zipProgress}
              </span>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
            {review.dirtyIds.length > 0 && (
              <button
                type="button"
                onClick={review.handleSaveAllDirty}
                disabled={review.savingAll}
                className="px-3 py-2.5 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckIcon className="w-4 h-4" />
                <span>{review.savingAll ? 'Saving...' : `Save All (${review.dirtyIds.length})`}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex px-4 py-2.5 min-h-[42px] border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
            >
              Close
            </button>

            <button
              type="button"
              onClick={review.handleDownloadSelectedZip}
              disabled={review.zipping || review.selectedIds.length === 0}
              className="flex-1 sm:flex-initial px-4 py-2.5 min-h-[42px] bg-gradient-to-r from-indigo-600 to-rose-600 hover:from-indigo-700 hover:to-rose-700 disabled:opacity-50 text-white font-extrabold rounded-xl text-xs shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
            >
              <DownloadIcon className="w-4 h-4 shrink-0" />
              <span>
                {review.zipping
                  ? 'Exporting Cards...'
                  : `Download Cards ZIP (${review.selectedIds.length})`}
              </span>
            </button>
          </div>
        </div>

        {/* Missing Photo Upload Links Modal */}
        <PhotoLinksModal
          isOpen={showPhotoLinksModal}
          onClose={() => setShowPhotoLinksModal(false)}
          programId={review.selectedProgramId}
          programs={review.programs}
        />
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
