'use client';

import React from 'react';
import { SearchIcon } from '../../../../components/Icons';
import { CategoryFilter } from '../types';

interface EventsFilterBarProps {
  categoryFilter: CategoryFilter;
  setCategoryFilter: (filter: CategoryFilter) => void;
  totalCount: number;
  upcomingCount: number;
  tbdCount: number;
  completedCount: number;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export const EventsFilterBar: React.FC<EventsFilterBarProps> = ({
  categoryFilter,
  setCategoryFilter,
  totalCount,
  upcomingCount,
  tbdCount,
  completedCount,
  searchQuery,
  setSearchQuery
}) => {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-stone-200/90 shadow-xs">
      {/* Category Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer min-h-[36px] flex items-center ${
            categoryFilter === 'all' ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100'
          }`}
        >
          All Slots ({totalCount})
        </button>
        <button
          type="button"
          onClick={() => setCategoryFilter('upcoming')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer min-h-[36px] flex items-center gap-1.5 ${
            categoryFilter === 'upcoming'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-emerald-700 hover:bg-emerald-50'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Upcoming ({upcomingCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setCategoryFilter('tbd')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer min-h-[36px] flex items-center ${
            categoryFilter === 'tbd' ? 'bg-sky-600 text-white shadow-xs' : 'text-sky-700 hover:bg-sky-50'
          }`}
        >
          Date TBA ({tbdCount})
        </button>
        <button
          type="button"
          onClick={() => setCategoryFilter('completed')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer min-h-[36px] flex items-center ${
            categoryFilter === 'completed' ? 'bg-stone-600 text-white shadow-xs' : 'text-stone-500 hover:bg-stone-100'
          }`}
        >
          Completed ({completedCount})
        </button>
      </div>

      {/* Search input */}
      <div className="relative w-full md:w-auto md:min-w-[220px]">
        <SearchIcon className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search slots, venues, cities..."
          className="w-full pl-8 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500 min-h-[38px]"
        />
      </div>
    </div>
  );
};
