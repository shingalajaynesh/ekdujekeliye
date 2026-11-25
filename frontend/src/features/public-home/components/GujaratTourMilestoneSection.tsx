'use client';

import React, { useState } from 'react';
import { TOUR_CITIES_SUMMARY } from '../tourHistoryData';
import { TourArchiveModal } from './TourArchiveModal';
import { ArrowRightIcon, CheckIcon, StarIcon } from '../../../components/Icons';

export function GujaratTourMilestoneSection() {
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);

  return (
    <>
      <section className="relative z-10 py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="bg-gradient-to-br from-white via-stone-50 to-rose-50/30 rounded-3xl border border-stone-200/90 shadow-sm p-6 sm:p-10 relative overflow-hidden">
          {/* Subtle Ambient Radial Pattern */}
          <div
            className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-rose-200/20 blur-3xl pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            {/* Left Content Area */}
            <div className="space-y-3.5 max-w-2xl text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-300/80 text-amber-950 text-xs font-black uppercase tracking-wider shadow-2xs">
                <span className="inline-flex items-center gap-1">
                  <StarIcon className="w-3.5 h-3.5 text-amber-600" />
                  <span>Gujarat Tour Record</span>
                </span>
                <span>&bull;</span>
                <span className="text-amber-800">24 Documented Seminars</span>
              </div>

              <h2 className="text-xl sm:text-3xl md:text-4xl font-black text-stone-900 tracking-tight leading-snug">
                24 Seminars Completed Across Gujarat
              </h2>

              <p className="text-stone-600 text-xs sm:text-sm leading-relaxed font-normal">
                From landmark hall sessions across Surat, Rajkot, Ahmedabad, Jamnagar, Vadodara, and Bhavnagar — couples have strengthened their relationships through our documented educational seminars led by Mr. Manish Vaghasiya.
              </p>

              {/* City Route Badges */}
              <div className="pt-1 flex flex-wrap items-center justify-center lg:justify-start gap-1.5 sm:gap-2">
                {TOUR_CITIES_SUMMARY.map(({ city, count }) => (
                  <span
                    key={city}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-stone-700 text-xs font-bold shadow-2xs"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                    <span>{city}</span>
                    <span className="text-stone-400 font-normal">({count})</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Right Stat Grid + Trigger */}
            <div className="flex flex-col items-center lg:items-end gap-4 sm:gap-5 w-full lg:w-auto">
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 w-full sm:w-auto">
                <div className="bg-white/90 backdrop-blur-xs border border-stone-200/80 rounded-2xl p-3 sm:p-4 text-center shadow-2xs">
                  <span className="block text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">24+</span>
                  <span className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mt-0.5">Completed Seminars</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 mt-1">
                    <CheckIcon className="w-3 h-3 text-emerald-600" /> Housefull
                  </span>
                </div>

                <div className="bg-white/90 backdrop-blur-xs border border-stone-200/80 rounded-2xl p-3 sm:p-4 text-center shadow-2xs">
                  <span className="block text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">6</span>
                  <span className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mt-0.5">Major Cities</span>
                  <span className="block text-[10px] font-bold text-stone-400 mt-1">Across Gujarat</span>
                </div>

                <div className="bg-white/90 backdrop-blur-xs border border-stone-200/80 rounded-2xl p-3 sm:p-4 text-center shadow-2xs">
                  <span className="block text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">10,000+</span>
                  <span className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mt-0.5">Couples Guided</span>
                  <span className="block text-[10px] font-bold text-stone-400 mt-1">Married &amp; Engaged</span>
                </div>

                <div className="bg-rose-50/80 border border-rose-200/90 rounded-2xl p-3 sm:p-4 text-center shadow-2xs">
                  <span className="block text-2xl sm:text-3xl font-black text-rose-700 tracking-tight">24</span>
                  <span className="block text-[11px] font-bold text-rose-900 uppercase tracking-wider mt-0.5">Tour Sessions</span>
                  <span className="block text-[10px] font-bold text-rose-600 mt-1">Indoor Stadium &amp; Halls</span>
                </div>
              </div>

              {/* View Complete Ledger Trigger */}
              <button
                type="button"
                onClick={() => setArchiveModalOpen(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 text-stone-700 hover:text-stone-900 text-xs font-bold uppercase tracking-wider shadow-2xs hover:shadow-xs transition-all cursor-pointer text-center"
              >
                <span>View Complete Tour Timeline (All 24 Seminars)</span>
                <ArrowRightIcon className="w-3.5 h-3.5 text-stone-500" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Slide-Over / Modal Ledger */}
      <TourArchiveModal
        isOpen={archiveModalOpen}
        onClose={() => setArchiveModalOpen(false)}
      />
    </>
  );
}
