'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  TicketIcon,
  CalendarIcon,
  MapPinIcon
} from '@/components/Icons';
import { API_BASE_URL } from '@/config';
import type { Program } from '@/features/public-home/types';
import { formatDDMonthYYYY } from '@/utils/dateFormat';

export default function TiersComparisonPage() {
  const router = useRouter();
  const [event, setEvent] = useState<Program | null>(null);
  const [selectedTierId, setSelectedTierId] = useState<string>('zone-forever-love');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/api/public/home?t=${Date.now()}`, { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load pass categories.');
        const data = await response.json();
        const programs: Program[] = Array.isArray(data) ? data : (data.programs || []);
        const zonedEvent = programs.find((program) =>
          program.isMegaEvent === true && program.hasZones === true && (program.zones?.length || 0) > 0
        );
        if (!zonedEvent) throw new Error('No zoned event is currently available.');
        if (active) {
          setEvent(zonedEvent);
          const tier4999 = zonedEvent.zones?.find((z) => (z.price === 4999 || z.id === 'zone-forever-love') && (z.bookedCouples || 0) < z.capacity);
          const firstAvail = tier4999 || zonedEvent.zones?.find((z) => (z.bookedCouples || 0) < z.capacity);
          if (firstAvail) setSelectedTierId(firstAvail.id);
        }
      })
      .catch((error) => {
        if (active) setLoadError(error.message || 'Unable to load pass categories.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  // 5 clean canonical tiers
  const tiers = useMemo(() => {
    const rawTiers = event?.zones || [];
    if (rawTiers.length === 0) return [];
    const items: (typeof rawTiers)[number][] = [];
    const seen = new Set<string>();

    const fallbackSubtitles: Record<string, string> = {
      'zone-forever-love': 'The Ultimate Ek Duje Ke Liye Experience',
      'zone-beloved': 'A Premium Couple Experience',
      'zone-pure-love': 'Closer to the Stage, Closer to the Experience',
      'zone-warm-hug': 'A Beautiful Experience for Two',
      'zone-heartbeat': 'Be Part of History Together'
    };

    for (const z of rawTiers) {
      const id = z.id.startsWith('zone-heartbeat') ? 'zone-heartbeat' : z.id;
      if (!seen.has(id)) {
        seen.add(id);
        items.push({
          ...z,
          id,
          name: z.name.split('—')[0].split('-')[0].trim(),
          subtitle: z.subtitle || fallbackSubtitles[id] || '',
          badge: id === 'zone-heartbeat' ? 'World Record Couple Pass' : (z.badge || '')
        });
      }
    }
    return items;
  }, [event?.zones]);

  const eventHref = event ? `/event/${event.slug || event.id}` : '/event/couple-seminar-25-october-2026';

  const handleContinue = (tierId: string) => {
    if (!event) return;
    const targetTierId = tierId.startsWith('tier-heartbeat') || tierId.startsWith('zone-heartbeat') ? 'zone-heartbeat' : tierId;
    router.push(`${eventHref}?tier=${encodeURIComponent(targetTierId)}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center text-sm font-semibold text-stone-700">
        Loading pass categories...
      </div>
    );
  }

  if (loadError || !event) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6 text-center text-sm font-semibold text-stone-700">
        {loadError || 'No event categories are currently available.'}
      </div>
    );
  }



  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-500/20 selection:text-rose-900">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200 px-4 sm:px-8 py-3.5 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 text-white font-bold text-sm flex items-center justify-center shadow-xs">
              ED
            </span>
            <div className="leading-none">
              <span className="text-sm font-black text-stone-900 tracking-tight block">
                EK DUJE KE LIYE
              </span>
              <span className="text-[10px] font-bold text-rose-700 tracking-wider uppercase block">
                Official Seating Tiers &bull; Surat 2026
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xs font-bold text-stone-600 hover:text-stone-900 transition-colors"
            >
              &larr; Back to Home
            </Link>
            <Link
              href={eventHref}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-rose-600/20"
            >
              <TicketIcon className="w-3.5 h-3.5" />
              <span>Direct Registration</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Progress Steps (ekdujekeliye_fixed style) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <div className="p-3 bg-white border border-stone-200 rounded-2xl flex items-center justify-between text-xs font-bold shadow-xs">
          <div className="flex items-center gap-2">
            <span className="text-stone-500 bg-stone-100 px-2.5 py-1 rounded-lg">
              1. Event (Surat 2026) ✓
            </span>
            <span className="text-stone-300">&rarr;</span>
            <span className="text-white bg-gradient-to-r from-rose-600 to-amber-600 px-2.5 py-1 rounded-lg shadow-xs">
              2. Choose Pass Tier
            </span>
            <span className="text-stone-300">&rarr;</span>
            <span className="text-stone-400 px-2 py-1">
              3. Couple Details
            </span>
            <span className="text-stone-300">&rarr;</span>
            <span className="text-stone-400 px-2 py-1">
              4. Pass &amp; Entry
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/guinness-world-records-official.png"
              alt="Guinness World Records"
              className="w-5 h-5 object-contain drop-shadow-2xs"
            />
            <span className="text-[10px] font-extrabold uppercase text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
              Guinness World Record Official Attempt
            </span>
          </div>
        </div>
      </div>

      {/* Hero Headline */}
      <section className="px-4 sm:px-6 pt-6 pb-4 text-center max-w-4xl mx-auto space-y-2.5">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-rose-50 border border-rose-200 text-rose-800 rounded-full text-xs font-bold uppercase tracking-wide">
          <span>Surat 2026 &bull; {formatDDMonthYYYY(event.date)}</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-stone-900 tracking-tight leading-tight">
          Choose Your Experience Tier
        </h1>
        <p className="text-sm text-stone-600 max-w-2xl mx-auto leading-relaxed">
          Select the seating zone and admission package for your evening. Every pass admits <strong>exactly one couple (2 attendees)</strong>.
        </p>

        {/* Event Meta Strip */}
        <div className="flex items-center justify-center flex-wrap gap-4 pt-1 text-xs font-semibold text-stone-600">
          <span className="flex items-center gap-1.5">
            <CalendarIcon className="w-4 h-4 text-rose-600" />
            {formatDDMonthYYYY(event.date)} ({event.time})
          </span>
          <span className="hidden sm:inline text-stone-300">&bull;</span>
          <span className="flex items-center gap-1.5">
            <MapPinIcon className="w-4 h-4 text-rose-600" />
            {event.venue}
          </span>
          <span className="hidden sm:inline text-stone-300">&bull;</span>
          <span className="text-rose-900 font-bold bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
            Capacity: 3,350 Couples Max
          </span>
        </div>
      </section>

      {/* 5-Tiers Comparison Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 lg:gap-3 items-stretch">
          {tiers.map((t) => {
            const isSelected = selectedTierId === t.id;

            return (
              <div
                key={t.id}
                onClick={() => setSelectedTierId(t.id)}
                className={`rounded-2xl p-5 border-2 transition-all duration-200 flex flex-col justify-between cursor-pointer relative bg-white ${
                  isSelected
                    ? 'border-rose-600 ring-4 ring-rose-600/10 shadow-lg scale-[1.01] z-10'
                    : 'border-stone-200 hover:border-rose-300 hover:shadow-md'
                }`}
              >
                <div className="space-y-4">
                  {/* Top Badge & Tier Name */}
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                        {t.badge || 'Zone Pass'}
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                          isSelected ? 'border-rose-600 bg-rose-600 text-white' : 'border-stone-300 bg-white'
                        }`}
                      >
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </div>

                    <h2 className="text-xl font-black text-stone-900 tracking-tight">
                      {t.name}
                    </h2>
                    {t.subtitle && (
                      <p className="text-[11px] font-bold text-rose-700 tracking-tight mt-0.5">
                        {t.subtitle}
                      </p>
                    )}
                    <p className="text-[11px] text-stone-500 font-medium line-clamp-3 mt-1 min-h-[34px] leading-snug">
                      {t.description}
                    </p>
                  </div>

                  {/* Price Block */}
                  <div className="p-3 bg-[#FAF8F5] rounded-xl border border-stone-200/80">
                    <div className="text-2xl sm:text-3xl font-black text-stone-900">
                      ₹{t.price.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] text-stone-500 font-bold uppercase tracking-wider">
                      Per Couple (બંને માટે)
                    </div>
                  </div>

                  {/* Amenities List */}
                  <div className="space-y-1.5 pt-1 border-t border-stone-100">
                    <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
                      Included In Pass:
                    </span>
                    <ul className="space-y-1.5 text-xs text-stone-700">
                      {(t.amenities || []).map((amenity, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 leading-snug">
                          <span className="text-rose-600 font-bold">&bull;</span>
                          <span className={/interaction|photo with mv|frame|planner|candle|gift|chalisa|book|rose/i.test(amenity) ? 'font-bold text-stone-900' : 'text-stone-700'}>
                            {amenity}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {/* Heartbeat Love Candle Exclusion Notice */}
                    {(t.id.includes('heartbeat') || t.name.toLowerCase().includes('heartbeat')) && (
                      <div className="mt-3 p-2 bg-amber-50/90 border border-amber-200/80 rounded-lg text-[10.5px] font-semibold text-amber-900 leading-snug flex items-start gap-1.5">
                        <span className="text-amber-600 font-bold">&bull;</span>
                        <span>MV Signature Love Candle is not included in this tier.</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card CTA */}
                <div className="pt-4 mt-4 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleContinue(t.id);
                    }}
                    className={`w-full py-3 px-3 min-h-[44px] rounded-xl font-extrabold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-xs ${
                      isSelected
                        ? 'bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white shadow-md shadow-rose-600/20'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-800'
                    }`}
                  >
                    <span>Book {t.name}</span>
                    <span>&rarr;</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Couple Pass Bottom Banner (Website Theme Matching & Mobile Optimized) */}
        <div className="mt-8 sm:mt-10 p-3.5 sm:p-6 bg-gradient-to-r from-rose-50/90 via-white to-amber-50/70 border-2 border-rose-200/90 rounded-2xl sm:rounded-3xl shadow-xl shadow-rose-950/5 flex flex-col md:flex-row md:items-center md:justify-between gap-3.5 sm:gap-5">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-gradient-to-r from-rose-600 to-amber-600 text-white flex items-center justify-center font-black flex-shrink-0 shadow-md shadow-rose-600/20">
              <TicketIcon className="w-5 h-5 sm:w-7 sm:h-7" />
            </div>
            <div className="space-y-0.5 sm:space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="text-[9px] sm:text-[11px] font-extrabold uppercase tracking-wider text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                  Selected Couple Pass
                </span>
                <span className="text-[9px] sm:text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/guinness-world-records-official.png"
                    alt="Guinness World Records"
                    className="w-3 h-3 sm:w-3.5 sm:h-3.5 object-contain"
                  />
                  <span>World Record Attempt</span>
                </span>
              </div>
              <div className="flex items-baseline gap-2 flex-wrap">
                <h3 className="text-lg sm:text-2xl font-black text-stone-900 tracking-tight">
                  {tiers.find((t) => t.id === selectedTierId)?.name || 'Couple Pass'}
                </h3>
                <span className="text-lg sm:text-2xl font-black text-rose-600">
                  ₹{tiers.find((t) => t.id === selectedTierId)?.price.toLocaleString('en-IN') || '999'}
                </span>
                <span className="text-[10px] sm:text-xs text-stone-500 font-semibold">
                  (Per Couple &bull; 2 Attendees)
                </span>
              </div>
              <p className="text-xs text-stone-600 font-medium hidden sm:block">
                Includes all {tiers.find((t) => t.id === selectedTierId)?.amenities?.length || 6} couple deliverables &bull; Designated entrance gate &bull; Official pass generation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0 w-full md:w-auto">
            <button
              onClick={() => handleContinue(selectedTierId)}
              className="w-full md:w-auto px-6 sm:px-8 py-3.5 min-h-[48px] bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-extrabold text-xs sm:text-sm uppercase tracking-wider rounded-xl transition-all shadow-xl shadow-rose-600/25 active:scale-95 cursor-pointer flex items-center justify-center gap-2 text-center"
            >
              <span>Continue to Couple Details</span>
              <span>&rarr;</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
