'use client';

import React from 'react';
import { WorkflowStage, PostStatus } from '../../../types/influencer';
import { Program } from '../../../types/event';
import { SearchIcon, XIcon, FilterIcon } from '../../../components/Icons';

interface InfluencerFiltersProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  stageFilter: WorkflowStage | 'ALL';
  onStageChange: (stage: WorkflowStage | 'ALL') => void;
  postStatusFilter: PostStatus | 'ALL';
  onPostStatusChange: (status: PostStatus | 'ALL') => void;
  eventFilter: string;
  onEventChange: (eventId: string) => void;
  events: Program[];
  totalResults: number;
}

export const InfluencerFilters: React.FC<InfluencerFiltersProps> = ({
  searchQuery,
  onSearchChange,
  stageFilter,
  onStageChange,
  postStatusFilter,
  onPostStatusChange,
  eventFilter,
  onEventChange,
  events,
  totalResults
}) => {
  const isFiltered = searchQuery || stageFilter !== 'ALL' || postStatusFilter !== 'ALL' || eventFilter !== 'all';

  const handleClearFilters = () => {
    onSearchChange('');
    onStageChange('ALL');
    onPostStatusChange('ALL');
    onEventChange('all');
  };

  return (
    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3.5">
      {/* Top Row: Search and Quick Stage Pills */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Search Bar */}
        <div className="relative flex-1 min-w-0">
          <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search creator name, phone, or handle... (નામ, ફોન અથવા હેન્ડલ શોધો)"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-md"
              aria-label="Clear search"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Stage Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 touch-scroll">
          <button
            type="button"
            onClick={() => onStageChange('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              stageFilter === 'ALL'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            All Stages
          </button>
          <button
            type="button"
            onClick={() => onStageChange('SHOOT')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              stageFilter === 'SHOOT'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
            }`}
          >
            Shoot Stage (શૂટ)
          </button>
          <button
            type="button"
            onClick={() => onStageChange('EDITING')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              stageFilter === 'EDITING'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200'
            }`}
          >
            Editing Stage (એડિટિંગ)
          </button>
          <button
            type="button"
            onClick={() => onStageChange('POSTED')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              stageFilter === 'POSTED'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
            }`}
          >
            Posted Live (લાઈવ)
          </button>
        </div>
      </div>

      {/* Bottom Row: Secondary Dropdowns (Post Status & Event) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Post Status Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Post:</span>
            <select
              value={postStatusFilter}
              onChange={(e) => onPostStatusChange(e.target.value as PostStatus | 'ALL')}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:border-purple-600 cursor-pointer"
            >
              <option value="ALL">All Status</option>
              <option value="POSTED">Posted Live (પોસ્ટ થઈ ગયું)</option>
              <option value="PENDING">Not Posted (બાકી)</option>
            </select>
          </div>

          {/* Event Filter Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Event:</span>
            <select
              value={eventFilter}
              onChange={(e) => onEventChange(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:border-purple-600 cursor-pointer max-w-[200px] truncate"
            >
              <option value="all">All Events (તમામ ઈવેન્ટ્સ)</option>
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.name || evt.shortName || evt.id}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Filters */}
          {isFiltered && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-[11px] font-bold text-purple-700 hover:text-purple-900 underline flex items-center gap-1 cursor-pointer ml-1"
            >
              <FilterIcon className="w-3 h-3" />
              Reset Filters
            </button>
          )}
        </div>

        <div className="text-[11px] font-bold text-slate-500">
          Showing <span className="text-slate-900 font-extrabold">{totalResults}</span> records
        </div>
      </div>
    </div>
  );
};
