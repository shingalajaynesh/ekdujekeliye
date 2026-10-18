'use client';

import React from 'react';
import Link from 'next/link';
import {
  TicketIcon,
  ShieldCheckIcon,
  CalendarIcon,
  MapPinIcon,
  InfoIcon
} from '../../../components/Icons';
import { formatIndianDate } from '../../../utils/dateFormat';
import type { Program } from '../types';
import { GuinnessCountdownTimer } from '../../../components/GuinnessCountdownTimer';
import { WorldRecordSealIcon } from '../../../components/WorldRecordSealIcon';
import { safeSessionStorage } from '../../../utils/safeStorage';

interface GuinnessRecordHighlightCardProps {
  event: Program;
  onOpenModal: () => void;
}

export function GuinnessRecordHighlightCard({
  event,
  onOpenModal
}: GuinnessRecordHighlightCardProps) {
  const eventHref = `/event/${event.slug || event.id}`;
  const customLogoUrl = event.recordAttemptLogoUrl && !event.recordAttemptLogoUrl.includes('guinness')
    ? event.recordAttemptLogoUrl
    : '';

  const handlePreseedEvent = () => {
    if (typeof window === 'undefined' || !event) return;
    const key = (event.slug || event.id || '').toLowerCase();
    if (key) {
      safeSessionStorage.setItem(`edkl_event_${key}`, JSON.stringify(event));
    }
  };

  const publicAvailableZones = event.zones && event.zones.length > 0
    ? event.zones.filter((z) => !z.id.includes('heartbeat') && z.price !== 999)
    : [];

  const lowestPrice = publicAvailableZones.length > 0
    ? Math.min(...publicAvailableZones.map((z) => z.price))
    : (event.price && event.price !== 999 ? event.price : 1499);

  return (
    <div className="relative bg-white border-2 border-stone-200 rounded-2xl sm:rounded-3xl p-4 sm:p-7 md:p-9 shadow-md sm:shadow-lg shadow-stone-200/50 text-left transition-all hover:border-rose-300 hover:shadow-xl">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 sm:gap-6 lg:gap-8">
        {/* Left Side: Official Record Seal & Complete Details */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5 sm:gap-6 flex-1 min-w-0 w-full">
          <div className="flex items-center justify-between w-full sm:w-auto">
            <div className="flex-shrink-0 relative group cursor-pointer" onClick={onOpenModal}>
              {customLogoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={customLogoUrl}
                  alt={event.recordTitle || "World Record Attempt"}
                  className="w-16 h-16 sm:w-24 md:w-28 sm:h-24 md:h-28 object-contain transition-transform group-hover:scale-105"
                />
              ) : (
                <div className="w-16 h-16 sm:w-24 md:w-28 sm:h-24 md:h-28 rounded-2xl bg-gradient-to-br from-amber-50 to-amber-100/80 border border-amber-200/90 flex items-center justify-center p-2.5 sm:p-3 shadow-inner group-hover:scale-105 transition-transform">
                  <WorldRecordSealIcon className="w-full h-full text-amber-600 drop-shadow-sm" />
                </div>
              )}
            </div>
            {/* Quick Mobile Tap Pill */}
            <button
              type="button"
              onClick={onOpenModal}
              className="sm:hidden px-2.5 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[10px] uppercase tracking-wider rounded-full flex items-center gap-1 cursor-pointer"
            >
              <InfoIcon className="w-3 h-3 text-amber-700" />
              <span>Record Info</span>
            </button>
          </div>

          <div className="space-y-1.5 sm:space-y-2 min-w-0 flex-1">
            {/* Category Badges Row */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span className="text-[9px] sm:text-xs font-bold uppercase tracking-wider text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full flex items-center gap-1">
                <ShieldCheckIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-rose-600 flex-shrink-0" />
                <span>{event.recordTitle || 'World Record Attempt'}</span>
              </span>
              <span className="text-[9px] sm:text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full">
                {event.capacity ? `${event.capacity.toLocaleString('en-IN')} Couples` : '3,350 Couples'}
              </span>
              <span className="text-[9px] sm:text-xs font-semibold text-stone-600 bg-stone-100 border border-stone-200 px-2 py-0.5 rounded-full hidden xs:inline-block sm:inline-block">
                {event.city || 'Surat'} 2026
              </span>
            </div>

            {/* Main Title */}
            <h3 className="text-lg sm:text-2xl md:text-3xl font-black text-stone-900 tracking-tight leading-snug">
              <Link
                href={eventHref}
                prefetch={true}
                onMouseEnter={handlePreseedEvent}
                onTouchStart={handlePreseedEvent}
                className="hover:text-rose-700 transition-colors"
              >
                {event.name || 'Ek Duje Ke Liye - World Record Couple Seminar'}
              </Link>
            </h3>

            {/* Official Description */}
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed font-medium max-w-3xl">
              Official record verification and mass couple milestone. Admitted couples receive official pass verification, commemorative seminar kit, and designated stadium entry.
            </p>

            {/* Event Meta Strip */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1.5 sm:gap-4 pt-0.5 sm:pt-1 text-[11px] sm:text-xs font-semibold text-stone-600">
              <span className="flex items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600 flex-shrink-0" />
                <span>{formatIndianDate(event.date)} ({event.time})</span>
              </span>
              <span className="hidden sm:inline text-stone-300">&bull;</span>
              <span className="flex items-center gap-1.5">
                <MapPinIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600 flex-shrink-0" />
                <span className="truncate">{event.venue || 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat'}</span>
              </span>
            </div>

            {/* Live Love Countdown Strip */}
            <div className="pt-2 sm:pt-3">
              <GuinnessCountdownTimer variant="card" />
            </div>
          </div>
        </div>

        {/* Right Side: Pricing, CTA & Interactive Popup Trigger */}
        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-3 flex-shrink-0 w-full lg:w-auto pt-3 sm:pt-4 lg:pt-0 border-t lg:border-t-0 border-stone-200">
          <div className="flex items-center justify-between sm:block text-left lg:text-right">
            <div>
              <span className="text-[9px] sm:text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                Couple Passes Starting From
              </span>
              <span className="text-[10px] sm:text-[11px] text-stone-500 font-medium block sm:hidden lg:block">
                5 Seating Tiers Available
              </span>
            </div>
            <div className="flex items-baseline gap-1 lg:justify-end">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-black text-rose-600">
                ₹{lowestPrice.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] sm:text-xs text-stone-500 font-semibold">
                / Couple
              </span>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onOpenModal}
              className="w-full sm:w-auto px-4 sm:px-5 py-3 bg-white hover:bg-stone-50 border border-stone-300 text-stone-700 hover:text-stone-900 font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 text-center min-h-[44px]"
            >
              <InfoIcon className="w-4 h-4 text-stone-500 flex-shrink-0" />
              <span>Record Info</span>
            </button>

            <Link
              href={eventHref}
              prefetch={true}
              onMouseEnter={handlePreseedEvent}
              onTouchStart={handlePreseedEvent}
              className="w-full sm:w-auto px-5 sm:px-7 py-3 sm:py-3.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs sm:text-sm uppercase tracking-wider rounded-xl transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-95 text-center min-h-[46px]"
            >
              <TicketIcon className="w-4 h-4 flex-shrink-0" />
              <span>Select Tier &amp; Register &rarr;</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
