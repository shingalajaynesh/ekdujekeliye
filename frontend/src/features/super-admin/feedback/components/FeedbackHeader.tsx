'use client';

import React from 'react';
import { CalendarIcon, RefreshCwIcon, DownloadIcon } from '@/components/Icons';
import { feedbackApi } from '@/services/admin/feedbackApi';
import { formatToDDMMYYYY } from '@/utils/dateFormat';

interface FeedbackHeaderProps {
  selectedEventSlot: string;
  onEventSlotChange: (val: string) => void;
  programs: Array<{ id: string; name?: string; date?: string }>;
  loading: boolean;
  onRefresh: () => void;
  activeEventId: string;
  onResetEventFilter: () => void;
}

export function FeedbackHeader({
  selectedEventSlot,
  onEventSlotChange,
  programs,
  loading,
  onRefresh,
  activeEventId,
  onResetEventFilter
}: FeedbackHeaderProps) {
  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Couples Feedback &amp; Testimonials
            </h1>
            <span className="px-2.5 py-0.5 text-[11px] font-extrabold bg-rose-50 text-rose-800 border border-rose-200 rounded-full">
              દામ્પત્ય પ્રતિભાવ
            </span>
          </div>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Real couple ratings, heartfelt feedback, seminar takeaways, and website testimonial curation.
          </p>
        </div>

        {/* Global Actions */}
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          {/* Event Slot Selector Pill */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <div className="flex items-center gap-1 pl-1.5 text-slate-600 font-bold text-xs">
              <CalendarIcon className="w-3.5 h-3.5 text-rose-800" />
              <span className="hidden sm:inline">Event:</span>
            </div>
            <select
              value={selectedEventSlot}
              onChange={(e) => onEventSlotChange(e.target.value)}
              aria-label="Filter Feedback by Event Slot"
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-extrabold text-slate-900 focus:outline-none focus:ring-1 focus:ring-rose-800 cursor-pointer shadow-2xs"
            >
              <option value="all">🌐 All Event Slots (તમામ સ્લોટ)</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name || p.id} ({formatToDDMMYYYY(p.date) || 'TBD'})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 active:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Refresh Feedback Data"
          >
            <RefreshCwIcon className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <a
            href={feedbackApi.getExportUrl(activeEventId, 'csv')}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs"
          >
            <DownloadIcon className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      {/* Active Event Slot Filter Banner */}
      {activeEventId && activeEventId !== 'all' ? (
        <div className="bg-rose-50/70 border border-rose-200/90 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-rose-950 font-bold">
            <span className="w-2 h-2 rounded-full bg-rose-700 animate-pulse flex-shrink-0" />
            <span>
              Showing feedback strictly for event:{' '}
              <span className="font-extrabold underline decoration-rose-400">
                {programs.find((p) => p.id === activeEventId)?.name || activeEventId}
              </span>{' '}
              ({formatToDDMMYYYY(programs.find((p) => p.id === activeEventId)?.date) || ''})
            </span>
          </div>
          <button
            type="button"
            onClick={onResetEventFilter}
            className="text-rose-800 hover:text-rose-950 font-extrabold text-[11px] underline cursor-pointer flex-shrink-0"
          >
            View All Events Combined
          </button>
        </div>
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2 text-xs text-slate-600 flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
            <span>Showing aggregated feedback &amp; reviews across <strong>All Event Slots</strong>.</span>
          </div>
          <span className="text-[11px] text-slate-400">Select any event above to filter strictly per event.</span>
        </div>
      )}
    </div>
  );
}
