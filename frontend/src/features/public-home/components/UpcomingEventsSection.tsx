'use client';

import React from 'react';
import { TicketIcon } from '../../../components/Icons';
import { Program } from '../types';
import { EventCard } from './EventCard';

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
  const cities = ['All', ...Array.from(new Set(programs.map(p => p.city).filter((c): c is string => Boolean(c))))];
  const displayedPrograms = selectedCity === 'All' ? programs : programs.filter(p => p.city === selectedCity);

  return (
    <section id="events" className="relative z-10 py-20 px-6 lg:px-12 bg-stone-100/70 border-y border-stone-200/80">
      <div className="max-w-7xl mx-auto space-y-12">

        <div className="text-center space-y-3 max-w-2xl mx-auto">
          <span className="text-xs font-bold text-rose-700 uppercase tracking-widest block">Reserve Your Seats</span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-stone-900 tracking-tight">
            Upcoming Couple Seminars &amp; Programs
          </h2>
          <p className="text-stone-600 text-sm font-medium">
            Choose your preferred city and register for your couple pass securely.
          </p>
        </div>

        {/* Dynamic City Filter */}
        {!loadingEvents && programs.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl mx-auto">
            {cities.map((city) => (
              <button
                key={city}
                onClick={() => setSelectedCity(city)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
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

        {/* Event Cards Grid */}
        {loadingEvents ? (
          <div className="flex justify-center py-12">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-3 border-rose-600/20 border-t-rose-600 rounded-full animate-spin" />
              <p className="text-xs text-rose-700 font-bold">Loading upcoming seminars...</p>
            </div>
          </div>
        ) : programs.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-3xl p-12 text-center max-w-lg mx-auto space-y-3 shadow-md">
            <TicketIcon className="w-8 h-8 text-rose-600 mx-auto" />
            <h3 className="text-xl font-bold text-stone-900">New Seminar Dates Coming Soon</h3>
            <p className="text-xs text-stone-600 leading-relaxed font-medium">
              New seminar dates will be announced soon. Follow our official channels for instant updates.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-8">
            {displayedPrograms.map((prog) => (
              <EventCard key={prog.id} prog={prog} />
            ))}
          </div>
        )}

      </div>
    </section>
  );
}
