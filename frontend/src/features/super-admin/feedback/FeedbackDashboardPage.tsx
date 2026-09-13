'use client';

import React from 'react';
import { StarIcon } from '@/components/Icons';
import { useFeedbackDashboard } from './hooks/useFeedbackDashboard';
import { FeedbackHeader } from './components/FeedbackHeader';
import { FeedbackMetrics } from './components/FeedbackMetrics';
import { FeedbackAnalytics } from './components/FeedbackAnalytics';
import { FeedbackFilters } from './components/FeedbackFilters';
import { FeedbackTable } from './components/FeedbackTable';
import { TestimonialsGrid } from './components/TestimonialsGrid';
import { FeedbackDetailModal } from './components/FeedbackDetailModal';

export const FeedbackDashboardPage = () => {
  const {
    programs,
    stats,
    loadingStats,
    feedbacks,
    loadingList,
    totalCount,
    page,
    setPage,
    totalPages,
    activeTab,
    setActiveTab,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    ratingFilter,
    setRatingFilter,
    testimonialFilter,
    setTestimonialFilter,
    selectedFeedback,
    setSelectedFeedback,
    togglingId,
    deletingId,
    selectedEventSlot,
    activeEventId,
    fetchStats,
    fetchList,
    handleSearchSubmit,
    handleToggleTestimonial,
    handleDeleteFeedback,
    copyFeedbackLink,
    copyTestimonialQuote,
    handleEventSlotChange
  } = useFeedbackDashboard();

  return (
    <div className="space-y-6">
      {/* Header Bar & Event Selector */}
      <FeedbackHeader
        selectedEventSlot={selectedEventSlot}
        onEventSlotChange={handleEventSlotChange}
        programs={programs}
        loading={loadingList || loadingStats}
        onRefresh={() => {
          fetchStats();
          fetchList();
        }}
        activeEventId={activeEventId}
        onResetEventFilter={() => handleEventSlotChange('all')}
      />

      {/* Top Executive Metric Cards */}
      <FeedbackMetrics stats={stats} />

      {/* Analytics Insights Breakdown */}
      {stats && <FeedbackAnalytics stats={stats} />}

      {/* Tabs, Search, and Feedbacks List Container */}
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-4 sm:p-5 space-y-4">
        <FeedbackFilters
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            setPage(1);
          }}
          totalCount={totalCount}
          showingCount={feedbacks.length}
          search={search}
          onSearchChange={setSearch}
          onSearchSubmit={handleSearchSubmit}
          onClearSearch={() => {
            setSearch('');
            setPage(1);
          }}
          statusFilter={statusFilter}
          onStatusFilterChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          ratingFilter={ratingFilter}
          onRatingFilterChange={(val) => {
            setRatingFilter(val);
            setPage(1);
          }}
          testimonialFilter={testimonialFilter}
          onTestimonialFilterChange={(val) => {
            setTestimonialFilter(val);
            setPage(1);
          }}
        />

        {/* Content Area */}
        {loadingList ? (
          <div className="py-16 text-center text-slate-500 text-xs font-bold space-y-2">
            <div className="w-8 h-8 border-3 border-rose-800 border-t-transparent rounded-full animate-spin mx-auto" />
            <p>Loading couple feedback reviews...</p>
          </div>
        ) : feedbacks.length === 0 ? (
          <div className="py-16 text-center text-slate-500 space-y-2">
            <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto">
              <StarIcon className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-700">No feedback submissions found</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {search
                ? `No reviews match "${search}". Try clearing search filters.`
                : 'Couples will appear here once feedback links are dispatched and submitted.'}
            </p>
          </div>
        ) : activeTab === 'testimonials' ? (
          <TestimonialsGrid
            feedbacks={feedbacks}
            onCopyQuote={copyTestimonialQuote}
            onSelectFeedback={setSelectedFeedback}
          />
        ) : (
          <FeedbackTable
            feedbacks={feedbacks}
            onSelectFeedback={setSelectedFeedback}
            togglingId={togglingId}
            deletingId={deletingId}
            onToggleTestimonial={handleToggleTestimonial}
            onDeleteFeedback={handleDeleteFeedback}
            onCopyFeedbackLink={copyFeedbackLink}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        )}
      </div>

      {/* Review Detail Modal */}
      <FeedbackDetailModal
        selectedFeedback={selectedFeedback}
        onClose={() => setSelectedFeedback(null)}
        onToggleTestimonial={handleToggleTestimonial}
        togglingId={togglingId}
      />
    </div>
  );
};

export default FeedbackDashboardPage;
