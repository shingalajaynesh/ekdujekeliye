'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { TicketIcon } from '../../../components/Icons';
import { Program } from '../types';
import { EventCard } from './EventCard';
import { GuinnessRecordHighlightCard } from './GuinnessRecordHighlightCard';
import { GuinnessRecordModal } from './GuinnessRecordModal';

interface UpcomingEventsSectionProps {
  programs: Program[];
  loadingEvents: boolean;
  selectedCity: string;
  setSelectedCity: (city: string) => void;
}

export function UpcomingEventsSection({
  programs,
  loadingEvents,
  selectedCity,
  setSelectedCity
}: UpcomingEventsSectionProps) {
  const [showGwrModal, setShowGwrModal] = useState(false);
  const isReal = (p: Program) => {
    const isTest = /test|isolation|mega_isolation/i.test(p.name || '') ||
                   /test|isolation|mega_isolation/i.test(p.slug || '') ||
                   /test|isolation|mega_isolation/i.test(p.id || '');
    return !isTest;
  };

  const realPrograms = programs.filter(isReal);
  const cities = ['All', ...Array.from(new Set(realPrograms.map(p => p.city).filter((c): c is string => Boolean(c))))];

  const megaEvent = realPrograms.find((p) => p.isRecordAttempt || p.isGuinnessAttempt || p.isMegaEvent);
  const showMegaHighlight = Boolean(megaEvent && (selectedCity === 'All' || selectedCity === megaEvent?.city));
  const displayedPrograms = (selectedCity === 'All' ? realPrograms : realPrograms.filter(p => p.city === selectedCity))
    .filter(p => !showMegaHighlight || (p.id !== megaEvent?.id && p.slug !== megaEvent?.slug));

  return (
    <section id="events" className="relative z-10 py-12 sm:py-20 px-3.5 sm:px-6 lg:px-12 bg-stone-100/70 border-y border-stone-200/80">
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-10">

        <div className="text-center space-y-2 sm:space-y-3 max-w-2xl mx-auto px-2">
          <span className="text-xs font-bold text-rose-700 uppercase tracking-widest block">Reserve Your Seats</span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-stone-900 tracking-tight">
            Upcoming Couple Seminars &amp; Programs
          </h2>
          <p className="text-stone-600 text-xs sm:text-sm font-medium">
            Choose your preferred city and register for your couple pass securely.
          </p>
        </div>

        {/* Dynamic City Filter */}
        {!loadingEvents && programs.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-2xl mx-auto">
            {cities.map((city) => (
              <button
                key={city}
                onClick={() => setSelectedCity(city)}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer min-h-[38px] flex items-center justify-center ${
                  selectedCity === city
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20 scale-105'
                    : 'bg-white text-stone-700 hover:bg-stone-200 border border-stone-200'
                }`}
              >
                {city === 'All' ? 'All Cities' : city}
              </button>
            ))}
          </div>
        )}

        {/* Premier World Record Attempt Highlight Container on Landing Page */}
        {!loadingEvents && showMegaHighlight && megaEvent && (
          <GuinnessRecordHighlightCard
            event={megaEvent}
            onOpenModal={() => setShowGwrModal(true)}
          />
        )}

        {/* Event Cards Grid for other seminars */}
        {loadingEvents ? (
          <div className="flex justify-center py-10 sm:py-12">
            <div className="flex flex-col items-center gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 border-3 border-rose-600/20 border-t-rose-600 rounded-full animate-spin" />
              <p className="text-xs text-rose-700 font-bold">Loading upcoming seminars...</p>
            </div>
          </div>
        ) : displayedPrograms.length > 0 ? (
          <div className="space-y-4">
            {showMegaHighlight && (
              <div className="text-left">
                <span className="text-xs font-black uppercase tracking-wider text-stone-500">
                  Other Upcoming Couple Seminars
                </span>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4 sm:gap-8">
              {displayedPrograms.map((prog) => (
                <EventCard key={prog.id} prog={prog} />
              ))}
            </div>
          </div>
        ) : !showMegaHighlight && programs.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-2xl sm:rounded-3xl p-8 sm:p-12 text-center max-w-lg mx-auto space-y-4 shadow-md">
            <TicketIcon className="w-8 h-8 text-rose-600 mx-auto" />
            {/* Shown only when no upcoming event is published; event details always come from the database. */}
            <h3 className="text-lg sm:text-xl font-bold text-stone-900">New Seminar Dates Coming Soon</h3>
            <p className="text-xs text-stone-600 leading-relaxed font-medium">
              નવી તારીખો ટૂંક સમયમાં જાહેર થશે. Follow our official links to hear first when registrations open.
            </p>
            <div className="pt-2">
              <Link
                href="/links"
                className="inline-flex items-center gap-2 px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <span>View Official Links</span>
                <span>&rarr;</span>
              </Link>
            </div>
          </div>
        ) : null}

      </div>

      {/* Official World Record Attempt Interactive Modal / Popup */}
      <GuinnessRecordModal
        isOpen={showGwrModal}
        onClose={() => setShowGwrModal(false)}
        event={megaEvent}
      />
    </section>
  );
}
