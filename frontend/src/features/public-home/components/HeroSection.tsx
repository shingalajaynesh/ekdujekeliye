'use client';

import React from 'react';
import Link from 'next/link';
import {
  HeartHandshakeIcon,
  TicketIcon,
  ArrowDownIcon,
  CheckIcon
} from '../../../components/Icons';
import { ManishVoicePlayer } from './ManishVoicePlayer';
import { GuinnessCountdownTimer } from '../../../components/GuinnessCountdownTimer';
import { WorldRecordSealIcon } from '../../../components/WorldRecordSealIcon';
import { safeSessionStorage } from '../../../utils/safeStorage';

interface HeroSectionProps {
  scrollToEvents: (e?: React.MouseEvent) => void;
}

export function HeroSection({ scrollToEvents }: HeroSectionProps) {
  return (
    <section className="relative z-10 pt-8 pb-14 sm:pt-14 sm:pb-20 md:pt-20 md:pb-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">

        <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
          {/* Top Badges */}
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 max-w-full">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-rose-800 text-[11px] sm:text-xs font-bold uppercase tracking-wider shadow-2xs">
              <HeartHandshakeIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
              <span>A Special Program for Couples</span>
            </div>
            <a
              href="#events"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-950 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider shadow-2xs hover:bg-amber-100 transition-all cursor-pointer"
            >
              <WorldRecordSealIcon className="w-4 h-4 flex-shrink-0" size={16} />
              <span className="inline sm:hidden">World Record Attempt &bull; 3,350 Couples</span>
              <span className="hidden sm:inline">World Record Attempt &bull; 3,350 Couples</span>
            </a>
          </div>

          {/* Main Title */}
          <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-stone-900 tracking-tight leading-[1.2] break-words">
            એક દૂજે કે લિયે <br />
            <span className="text-gradient-royal">
              પ્રેમ અને વિશ્વાસનો અનોખો સેમિનાર
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-stone-600 text-sm sm:text-base md:text-lg leading-relaxed max-w-2xl mx-auto lg:mx-0 font-normal">
            પતિ-પત્ની વચ્ચે ઊંડો પ્રેમ, અખૂટ વિશ્વાસ અને મધુર સંવાદ કેળવવા માટેનો વિશિષ્ટ સેમિનાર led by <strong>Mr. Manish Vaghasiya</strong>. ગુજરાતના 6 મોટા શહેરોમાં 23+ સફળ સેમિનાર પછી, હવે સુરતમાં 3,350 કપલ્સનો ઐતિહાસિક ગ્રાન્ડ ફિનાલે!
          </p>

          {/* Host Audio Greeting Capsule */}
          <div className="flex justify-center lg:justify-start pt-1">
            <ManishVoicePlayer />
          </div>

          {/* World Record Live Love Countdown Timer */}
          <div className="pt-1">
            <GuinnessCountdownTimer variant="hero" />
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 sm:gap-4 pt-1 w-full sm:w-auto">
            <Link
              href="/event/couple-seminar-25-october-2026"
              prefetch={true}
              onMouseEnter={() => {
                if (typeof window === 'undefined') return;
                const cached = safeSessionStorage.getItem('edkl_events');
                if (cached) {
                  try {
                    const list = JSON.parse(cached);
                    const mega = list.find((p: any) => p.slug === 'couple-seminar-25-october-2026' || p.isMegaEvent);
                    if (mega) {
                      safeSessionStorage.setItem('edkl_event_couple-seminar-25-october-2026', JSON.stringify(mega));
                    }
                  } catch (_) {}
                }
              }}
              onTouchStart={() => {
                if (typeof window === 'undefined') return;
                const cached = safeSessionStorage.getItem('edkl_events');
                if (cached) {
                  try {
                    const list = JSON.parse(cached);
                    const mega = list.find((p: any) => p.slug === 'couple-seminar-25-october-2026' || p.isMegaEvent);
                    if (mega) {
                      safeSessionStorage.setItem('edkl_event_couple-seminar-25-october-2026', JSON.stringify(mega));
                    }
                  } catch (_) {}
                }
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 sm:px-8 py-3.5 sm:py-4 min-h-[48px] bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-2xl transition-all shadow-xl shadow-rose-600/25 text-xs sm:text-sm uppercase tracking-wider transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer text-center"
            >
              <TicketIcon className="w-4 h-4 flex-shrink-0" />
              <span>Book Grand Finale Passes (25 Oct) &rarr;</span>
            </Link>
            <button
              onClick={scrollToEvents}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 sm:py-4 min-h-[48px] bg-white hover:bg-stone-50 border border-stone-300 text-stone-700 font-bold rounded-2xl transition-all text-xs sm:text-sm shadow-2xs text-center cursor-pointer"
            >
              <span>Explore All Seminars</span>
              <ArrowDownIcon className="w-4 h-4 text-stone-500 flex-shrink-0" />
            </button>
          </div>

          {/* Badges / Guarantees */}
          <div className="pt-4 border-t border-stone-200/80 flex flex-wrap items-center justify-center lg:justify-start gap-2 sm:gap-4 text-[11px] sm:text-xs font-semibold text-stone-600">
            <div className="flex items-center gap-1.5">
              <CheckIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
              <span>Husband &amp; Wife (Couples Only)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
              <span>Instant Digital Pass + QR</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
              <span>WhatsApp Delivery</span>
            </div>
            <div className="flex items-center gap-1.5 text-amber-950 font-bold">
              <CheckIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
              <span>Strictly Non-Refundable</span>
            </div>
          </div>
        </div>

        {/* Hero Visual Card */}
        <div className="lg:col-span-5 relative flex justify-center w-full">
          <div className="relative w-full max-w-sm sm:max-w-md aspect-[4/5] rounded-3xl overflow-hidden border border-stone-200/90 shadow-2xl bg-stone-100">
            <img
              src="/images/opt_042A3646.jpg"
              alt="Mr. Manish Vaghasiya - Ek Duje Ke Liye"
              className="w-full h-full object-cover object-top scale-x-[-1]"
              loading="eager"
              decoding="async"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-stone-900/20 to-transparent" />

            <div className="absolute bottom-4 sm:bottom-6 left-4 sm:left-6 right-4 sm:right-6 p-4 rounded-2xl bg-white/95 backdrop-blur-md border border-stone-200/80 shadow-lg text-left">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] sm:text-[11px] font-bold text-rose-700 uppercase tracking-wider">
                  Keynote Host &amp; Guide
                </span>
                <span className="text-[10px] font-extrabold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                  23+ Seminars Delivered
                </span>
              </div>
              <span className="text-base sm:text-lg font-black text-stone-900 block">
                Mr. Manish Vaghasiya
              </span>
              <span className="text-xs text-stone-600 block font-medium">
                Life &amp; Relationship Facilitator
              </span>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
