'use client';

import React from 'react';

interface EventsHeaderProps {
  totalSlots: number;
  onCreateNew: () => void;
}

export const EventsHeader: React.FC<EventsHeaderProps> = ({ totalSlots, onCreateNew }) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-stone-200/90 shadow-xs">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-extrabold text-stone-900 tracking-tight">Event Management</h2>
          <span className="text-[11px] font-extrabold bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full border border-rose-200">
            {totalSlots} Slots
          </span>
        </div>
        <p className="text-xs text-stone-500 mt-0.5">
          Configure live event schedules, dynamic pricing, venues, capacities, media, and invitation cards.
        </p>
      </div>

      <button
        type="button"
        onClick={onCreateNew}
        className="w-full sm:w-auto px-4 py-2.5 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white font-extrabold text-xs rounded-xl transition-all shadow-md shadow-rose-600/20 flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
      >
        <span className="text-base leading-none font-black">+</span>
        <span>Create New Event</span>
      </button>
    </div>
  );
};
