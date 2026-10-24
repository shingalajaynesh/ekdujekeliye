'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  TicketIcon,
  ShieldCheckIcon,
  CheckIcon,
  XIcon
} from '../../../components/Icons';
import type { Program } from '../types';
import { WorldRecordSealIcon } from '../../../components/WorldRecordSealIcon';
import { resolveEventPricing } from '../utils/eventPricing';

interface GuinnessRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  event?: Program | null;
}

export function GuinnessRecordModal({ isOpen, onClose, event }: GuinnessRecordModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    // Prevent both html and body scrolling behind modal & compensate for scrollbar width
    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    // Touch event guard for mobile devices to prevent background page scroll bleed
    const handleTouchMove = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('.gwr-scroll-body')) {
        e.preventDefault();
      }
    };
    document.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('touchmove', handleTouchMove);
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
      document.body.style.paddingRight = originalPaddingRight;
    };
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const eventHref = event ? `/event/${event.slug || event.id}` : '/event/couple-seminar-25-october-2026';
  const customLogoUrl = event?.recordAttemptLogoUrl && !event.recordAttemptLogoUrl.includes('guinness')
    ? event.recordAttemptLogoUrl
    : '';

  const { startingPrice: lowestPrice, isTierHousefull } = resolveEventPricing(event);
  const pureLoveZone = event?.zones?.find(z => z.id === 'zone-pure-love' || z.price === 2999);
  const belovedZone = event?.zones?.find(z => z.id === 'zone-beloved' || z.price === 3499);
  const foreverLoveZone = event?.zones?.find(z => z.id === 'zone-forever-love' || z.price === 4999);

  const isPureLoveFull = pureLoveZone ? isTierHousefull(pureLoveZone) : false;
  const isBelovedFull = belovedZone ? isTierHousefull(belovedZone) : false;
  const isForeverLoveFull = foreverLoveZone ? isTierHousefull(foreverLoveZone) : false;

  const modalContent = (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-2.5 sm:p-4 overflow-hidden select-none animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-modal-title"
    >
      {/* Dimmed Backdrop */}
      <div
        className="fixed inset-0 bg-stone-950/80 backdrop-blur-md transition-opacity cursor-pointer touch-none"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Container: Flex column with sticky header & footer on mobile */}
      <div
        className="relative w-full max-w-2xl max-h-[90dvh] sm:max-h-[88vh] flex flex-col bg-white border-2 border-stone-200 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden z-10 my-auto text-left mx-1 sm:mx-0 overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Strip with Royal Amber Navy Accent */}
        <div className="flex-shrink-0 bg-[#00205B] border-b-2 border-amber-400 text-white p-3.5 sm:p-5 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 sm:top-4 sm:right-4 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
          >
            <XIcon className="w-4 h-4 text-white" />
          </button>

          <div className="flex items-center gap-3 sm:gap-4 pr-8 sm:pr-0">
            {customLogoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={customLogoUrl}
                alt={event?.recordTitle || "World Record Official Attempt"}
                className="w-14 h-14 sm:w-20 sm:h-20 object-contain drop-shadow-md flex-shrink-0"
              />
            ) : (
              <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl bg-white/10 border border-amber-300/40 p-2 sm:p-3 flex items-center justify-center flex-shrink-0">
                <WorldRecordSealIcon className="w-full h-full text-amber-300 drop-shadow-md" />
              </div>
            )}
            <div className="space-y-0.5 sm:space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="text-[9px] sm:text-xs font-bold uppercase tracking-wider text-amber-300 bg-amber-400/20 border border-amber-300/40 px-2 py-0.5 rounded-full">
                  Official Record Attempt
                </span>
                <span className="text-[9px] sm:text-xs font-semibold text-white/90 bg-white/10 border border-white/20 px-1.5 py-0.5 rounded-md">
                  Surat 2026
                </span>
              </div>
              <h2
                id="record-modal-title"
                className="text-base sm:text-2xl font-black tracking-tight text-white leading-tight"
              >
                {event?.recordTitle || 'World Record Attempt'}
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-200 font-medium line-clamp-1 sm:line-clamp-none">
                Largest Couple &amp; Relationship Seminar Under One Roof
              </p>
            </div>
          </div>
        </div>

        {/* Modal Body: Scrollable */}
        <div className="gwr-scroll-body flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Official Verification Statement */}
          <div className="p-3 sm:p-4 bg-rose-50/60 border border-rose-200 rounded-xl sm:rounded-2xl space-y-1 sm:space-y-1.5">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <ShieldCheckIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600 flex-shrink-0" />
              <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-rose-900">
                Official Verification Details
              </span>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 leading-relaxed font-medium">
              Official record verification and mass couple milestone. Admitted couples receive official pass verification, commemorative seminar kit, and designated stadium entry.
            </p>
          </div>

          {/* 4 Key Event Fast Facts Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
            <div className="p-2 sm:p-3 bg-stone-50 border border-stone-200 rounded-xl text-center space-y-0.5">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-500 uppercase tracking-wider block">Eligibility</span>
              <span className="text-xs sm:text-base font-black text-rose-700">Couples Only</span>
              <span className="text-[9px] sm:text-[10px] text-stone-400 block font-medium">Husband &amp; Wife</span>
            </div>
            <div className="p-2 sm:p-3 bg-stone-50 border border-stone-200 rounded-xl text-center space-y-0.5">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-500 uppercase tracking-wider block">Event Date</span>
              <span className="text-xs sm:text-base font-black text-stone-900">25 Oct 2026</span>
              <span className="text-[9px] sm:text-[10px] text-stone-400 block font-medium">{event?.time ? `${event.time} Onwards` : '1:30 PM Onwards'}</span>
            </div>
            <div className="p-2 sm:p-3 bg-stone-50 border border-stone-200 rounded-xl text-center space-y-0.5">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-500 uppercase tracking-wider block">Venue</span>
              <span className="text-xs sm:text-base font-black text-stone-900 truncate block" title="Pandit Dindayal Upadhyay Indoor Stadium">Pandit Dindayal Upadhyay Indoor Stadium</span>
              <span className="text-[9px] sm:text-[10px] text-stone-400 block font-medium truncate">Athwalines, Surat</span>
            </div>
            <div className="p-2 sm:p-3 bg-stone-50 border border-stone-200 rounded-xl text-center space-y-0.5">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-500 uppercase tracking-wider block">Pass Price</span>
              <span className="text-sm sm:text-lg font-black text-amber-700">From ₹{lowestPrice.toLocaleString('en-IN')}</span>
              <span className="text-[9px] sm:text-[10px] text-stone-400 block font-medium">Per Couple</span>
            </div>
          </div>

          {/* Included Deliverables in Every Official Pass */}
          <div className="space-y-2">
            <h4 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-stone-800 flex items-center gap-1.5">
              <ShieldCheckIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600" />
              <span>What Each Registered Couple Receives:</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-stone-700">
              <div className="flex items-start gap-2 bg-stone-50 p-2 sm:p-2.5 rounded-xl border border-stone-200">
                <CheckIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>Official Pass &amp; Verified Gate Entry for 2 Persons</span>
              </div>
              <div className="flex items-start gap-2 bg-stone-50 p-2 sm:p-2.5 rounded-xl border border-stone-200">
                <CheckIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>Commemorative Golden Rose &amp; Couple Kit</span>
              </div>
              <div className="flex items-start gap-2 bg-stone-50 p-2 sm:p-2.5 rounded-xl border border-stone-200">
                <CheckIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>Ek Duje Ke Liye Couple Workbook &amp; Executive Pen</span>
              </div>
              <div className="flex items-start gap-2 bg-stone-50 p-2 sm:p-2.5 rounded-xl border border-stone-200">
                <CheckIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>Promise Card, Thank You Card &amp; Couple Bag</span>
              </div>
            </div>
          </div>

          {/* 5 Canonical Seating Zones */}
          <div className="p-3 sm:p-3.5 bg-stone-50 border border-stone-200 rounded-xl sm:rounded-2xl space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between text-[11px] sm:text-xs font-bold text-stone-900">
              <span>5 Official Seating Categories:</span>
              <span className="text-[9px] sm:text-[10px] text-stone-500 font-medium">Limited couple allocation</span>
            </div>
            <div className="flex flex-wrap gap-1 sm:gap-1.5 text-[10px] sm:text-[11px]">
              <span className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg font-bold border ${
                isForeverLoveFull
                  ? 'bg-stone-100 border-stone-200 text-stone-500'
                  : 'bg-white border-stone-300 text-stone-900'
              }`}>
                <span className={isForeverLoveFull ? 'line-through opacity-70' : ''}>Forever Love</span>{' '}
                <strong className={isForeverLoveFull ? 'line-through text-stone-400' : 'text-rose-600'}>₹4,999</strong>
                {isForeverLoveFull && (
                  <span className="ml-1 text-[9px] font-extrabold text-rose-700 bg-rose-50 px-1 py-0.2 rounded border border-rose-200">
                    Housefull
                  </span>
                )}
              </span>
              <span className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg font-bold border ${
                isBelovedFull
                  ? 'bg-stone-100 border-stone-200 text-stone-500'
                  : 'bg-white border-stone-300 text-stone-900'
              }`}>
                <span className={isBelovedFull ? 'line-through opacity-70' : ''}>Beloved</span>{' '}
                <strong className={isBelovedFull ? 'line-through text-stone-400' : 'text-rose-600'}>₹3,499</strong>
                {isBelovedFull && (
                  <span className="ml-1 text-[9px] font-extrabold text-rose-700 bg-rose-50 px-1 py-0.2 rounded border border-rose-200">
                    Housefull
                  </span>
                )}
              </span>
              <span className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg font-bold border ${
                isPureLoveFull
                  ? 'bg-stone-100 border-stone-200 text-stone-500'
                  : 'bg-white border-stone-300 text-stone-900'
              }`}>
                <span className={isPureLoveFull ? 'line-through opacity-70' : ''}>Pure Love</span>{' '}
                <strong className={isPureLoveFull ? 'line-through text-stone-400' : 'text-rose-600'}>₹2,999</strong>
                {isPureLoveFull && (
                  <span className="ml-1 text-[9px] font-extrabold text-rose-700 bg-rose-50 px-1 py-0.2 rounded border border-rose-200">
                    Housefull
                  </span>
                )}
              </span>
              <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-stone-100 border border-stone-200 rounded-lg font-semibold text-stone-500">
                <span className="line-through opacity-70">Warm Hug</span> <span className="line-through text-stone-400">₹1,499</span>
                <span className="ml-1 text-[9px] font-extrabold text-rose-700 bg-rose-50 px-1 py-0.2 rounded border border-rose-200">
                  Housefull
                </span>
              </span>
              <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-stone-100 border border-stone-200 rounded-lg font-semibold text-stone-500">
                <span className="line-through opacity-70">Heartbeat</span> <span className="line-through text-stone-400">₹999</span>
                <span className="ml-1 text-[9px] font-extrabold text-rose-700 bg-rose-50 px-1 py-0.2 rounded border border-rose-200">
                  Housefull
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Modal Action Buttons Footer: Sticky */}
        <div className="flex-shrink-0 p-3.5 sm:p-4 bg-stone-50 border-t border-stone-200 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto text-xs font-bold text-stone-600 hover:text-stone-900 py-3 sm:py-2.5 px-4 text-center transition-colors cursor-pointer min-h-[42px] rounded-xl"
          >
            Close
          </button>
          <Link
            href={eventHref}
            onClick={onClose}
            className="w-full sm:w-auto px-5 sm:px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs sm:text-sm uppercase tracking-wider rounded-xl transition-all shadow-md hover:shadow-lg text-center cursor-pointer min-h-[44px] flex items-center justify-center gap-2"
          >
            <TicketIcon className="w-4 h-4 flex-shrink-0" />
            <span>Select Tier &amp; Register &rarr;</span>
          </Link>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
