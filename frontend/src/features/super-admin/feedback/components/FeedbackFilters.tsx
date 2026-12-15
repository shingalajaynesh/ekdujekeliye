'use client';

import React, { FormEvent } from 'react';
import { SearchIcon } from '@/components/Icons';

interface FeedbackFiltersProps {
  activeTab: 'all' | 'testimonials';
  onTabChange: (tab: 'all' | 'testimonials') => void;
  totalCount: number;
  showingCount: number;
  search: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: (e: FormEvent) => void;
  onClearSearch: () => void;
  statusFilter: 'all' | 'submitted' | 'pending';
  onStatusFilterChange: (val: 'all' | 'submitted' | 'pending') => void;
  ratingFilter: 'all' | '5' | '4' | '3' | 'low';
  onRatingFilterChange: (val: 'all' | '5' | '4' | '3' | 'low') => void;
  testimonialFilter: 'all' | 'allowed' | 'not_allowed';
  onTestimonialFilterChange: (val: 'all' | 'allowed' | 'not_allowed') => void;
}

export function FeedbackFilters({
  activeTab,
  onTabChange,
  totalCount,
  showingCount,
  search,
  onSearchChange,
  onSearchSubmit,
  onClearSearch,
  statusFilter,
  onStatusFilterChange,
  ratingFilter,
  onRatingFilterChange,
  testimonialFilter,
  onTestimonialFilterChange
}: FeedbackFiltersProps) {
  return (
    <div className="space-y-4">
      {/* Navigation Tabs */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => onTabChange('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Feedback ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => onTabChange('testimonials')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'testimonials'
                ? 'bg-rose-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Website Testimonials</span>
            <span className="w-2 h-2 rounded-full bg-rose-400" />
          </button>
        </div>

        <span className="text-xs text-slate-500 font-medium">
          Showing {showingCount} of {totalCount} records
        </span>
      </div>

      {/* Search and Filters Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Search Form */}
        <form onSubmit={onSearchSubmit} className="relative flex-1 min-w-[240px]">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by couple name, inquiry ID, or feedback words..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-20 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-rose-800 focus:outline-none focus:ring-1 focus:ring-rose-800 transition-all"
          />
          {search && (
            <button
              type="button"
              onClick={onClearSearch}
              className="absolute right-12 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="submit"
            className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-900 text-white rounded-lg text-[11px] font-bold hover:bg-slate-800 cursor-pointer transition-colors"
          >
            Go
          </button>
        </form>

        {/* Quick Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          {activeTab === 'all' && (
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value as any)}
              aria-label="Filter by Submission Status"
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-800"
            >
              <option value="all">All Statuses</option>
              <option value="submitted">Submitted Only</option>
              <option value="pending">Pending Response</option>
            </select>
          )}

          <select
            value={ratingFilter}
            onChange={(e) => onRatingFilterChange(e.target.value as any)}
            aria-label="Filter by Star Rating"
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-800"
          >
            <option value="all">All Ratings</option>
            <option value="5">5 Stars (Outstanding)</option>
            <option value="4">4 Stars (Very Good)</option>
            <option value="3">3 Stars (Good)</option>
            <option value="low">Needs Follow-up (3★ or less)</option>
          </select>

          {activeTab === 'all' && (
            <select
              value={testimonialFilter}
              onChange={(e) => onTestimonialFilterChange(e.target.value as any)}
              aria-label="Filter by Testimonial Permission"
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-800"
            >
              <option value="all">All Permissions</option>
              <option value="allowed">Allowed for Website</option>
              <option value="not_allowed">Private Only</option>
            </select>
          )}
        </div>
      </div>
    </div>
  );
}
