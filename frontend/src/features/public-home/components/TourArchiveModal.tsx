'use client';

import React, { useState, useEffect } from 'react';
import { GUJARAT_TOUR_SEMINARS, TOUR_CITIES_SUMMARY, CompletedTourSeminar } from '../tourHistoryData';
import { CheckIcon, CalendarIcon, MapPinIcon } from '../../../components/Icons';

interface TourArchiveModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TourArchiveModal({ isOpen, onClose }: TourArchiveModalProps) {
  const [selectedCity, setSelectedCity] = useState<string>('All');

  // Body scroll lock and ESC key dismiss
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredSeminars: CompletedTourSeminar[] =
    selectedCity === 'All'
      ? GUJARAT_TOUR_SEMINARS
      : GUJARAT_TOUR_SEMINARS.filter((s) => s.city.toLowerCase() === selectedCity.toLowerCase());

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ek Duje Ke Liye Gujarat Tour Ledger"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-stone-950/70 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-3xl border border-stone-200 shadow-2xl flex flex-col overflow-hidden animate-scale-up"
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-stone-200/80 bg-stone-50/90 flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold uppercase tracking-wider mb-1.5">
              <span>Verified Tour Archive</span>
              <span>&bull;</span>
              <span>23 Housefull Seminars</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-stone-900 tracking-tight">
              The Journey Across Gujarat
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 font-medium mt-0.5">
              All 23 verified seminars delivered before our historic Surat World Record attempt.
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close Tour Archive"
            className="w-9 h-9 rounded-full bg-white hover:bg-stone-200 border border-stone-200 text-stone-600 hover:text-stone-900 flex items-center justify-center font-bold text-lg transition-colors cursor-pointer flex-shrink-0"
          >
            &times;
          </button>
        </div>

        {/* City Filter Tabs */}
        <div className="p-3 sm:p-4 border-b border-stone-100 bg-white flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedCity('All')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              selectedCity === 'All'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            All Cities ({GUJARAT_TOUR_SEMINARS.length})
          </button>
          {TOUR_CITIES_SUMMARY.map(({ city, count }) => (
            <button
              key={city}
              type="button"
              onClick={() => setSelectedCity(city)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                selectedCity === city
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {city} ({count})
            </button>
          ))}
        </div>

        {/* Scrollable Seminars List */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-3 bg-stone-50/50">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {filteredSeminars.map((seminar) => (
              <div
                key={seminar.id}
                className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between gap-3 text-left"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-700 bg-stone-100 border border-stone-200 px-2 py-0.5 rounded-md">
                      <CalendarIcon className="w-3 h-3 text-stone-500" />
                      {seminar.dateDisplay}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                      <CheckIcon className="w-3 h-3 text-emerald-600" />
                      {seminar.statusText}
                    </span>
                  </div>

                  <div className="flex items-start gap-1.5 text-stone-900 font-extrabold text-sm sm:text-base">
                    <MapPinIcon className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                    <span>{seminar.city}</span>
                  </div>

                  <p className="text-xs text-stone-600 font-medium pl-5.5 mt-0.5">
                    {seminar.venueName}
                  </p>

                  {seminar.organizerNote && (
                    <p className="text-[11px] text-stone-400 italic pl-5.5 mt-1">
                      {seminar.organizerNote}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-500 font-medium">
                  <span>Ek Duje Ke Liye Gujarat Tour</span>
                  <span className="text-rose-700 font-bold">100% Housefull</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-stone-200 bg-stone-50 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="text-xs text-stone-600">
            <strong>Next Grand Milestone:</strong> Guinness World Records™ Attempt on 25 Oct 2026 at Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat.
          </div>
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            Close Archive
          </button>
        </div>
      </div>
    </div>
  );
}
