'use client';

import React from 'react';
import {
  HeartHandshakeIcon,
  TicketIcon,
  ArrowDownIcon,
  CheckIcon
} from '../../../components/Icons';

interface HeroSectionProps {
  scrollToEvents: (e?: React.MouseEvent) => void;
}

export function HeroSection({ scrollToEvents }: HeroSectionProps) {
  return (
    <section className="relative z-10 pt-12 pb-20 md:pt-20 md:pb-32 px-6 lg:px-12 max-w-7xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">

        <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold uppercase tracking-wider shadow-xs">
              <HeartHandshakeIcon className="w-3.5 h-3.5 text-rose-600" />
              <span>A Special Program for Couples</span>
            </div>
            <a
              href="#events"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-300 text-amber-950 text-xs font-extrabold uppercase tracking-wider shadow-xs hover:bg-amber-100 transition-all cursor-pointer"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/guinness-world-records-official.png"
                alt="Official Guinness World Records Attempt"
                className="w-4 h-4 object-contain flex-shrink-0"
              />
              <span>Official Guinness World Records™ Attempt &bull; 3,350 Couples</span>
            </a>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-stone-900 tracking-tight leading-[1.18]">
            એક દૂજે કે લિયે <br />
            <span className="text-gradient-royal">
              પ્રેમ અને વિશ્વાસનો અનોખો સેમિનાર
            </span>
          </h1>

          <p className="text-stone-600 text-base md:text-lg leading-relaxed max-w-2xl mx-auto lg:mx-0 font-normal">
            પતિ-પત્ની વચ્ચે ઊંડો પ્રેમ, અખૂટ વિશ્વાસ અને મધુર સંવાદ કેળવવા માટેનો વિશેષ કપલ સેમિનાર led by <strong>Mr. Manish Vaghasiya</strong>.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 sm:gap-4 pt-2 w-full sm:w-auto">
            <button
              onClick={scrollToEvents}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 sm:px-8 py-3.5 sm:py-4 min-h-[46px] bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-2xl transition-all shadow-xl shadow-rose-600/25 text-xs sm:text-sm uppercase tracking-wider transform hover:scale-105 active:scale-95 cursor-pointer text-center"
            >
              <TicketIcon className="w-4 h-4 flex-shrink-0" />
              <span>View Upcoming Seminars</span>
            </button>
            <a
              href="#experience"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 sm:py-4 min-h-[46px] bg-white hover:bg-stone-50 border border-stone-300 text-stone-700 font-bold rounded-2xl transition-all text-xs sm:text-sm shadow-xs text-center"
            >
              <span>Explore Experience</span>
              <ArrowDownIcon className="w-4 h-4 text-stone-500 flex-shrink-0" />
            </a>
          </div>

          {/* Badges */}
          <div className="pt-6 border-t border-stone-200 flex flex-wrap items-center justify-center lg:justify-start gap-4 sm:gap-6 text-xs font-semibold text-stone-600">
            <div className="flex items-center gap-2 text-amber-950 font-bold bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/guinness-world-records-official.png"
                alt="Guinness World Records"
                className="w-3.5 h-3.5 object-contain flex-shrink-0"
              />
              <span>Surat 2026: Official Record Attempt (3,350 Couples)</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckIcon className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>A Special Program for Couples (Married &amp; Committed)</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckIcon className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>Instant Digital Pass on Razorpay</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckIcon className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>WhatsApp Delivery</span>
            </div>
            <div className="flex items-center gap-2 text-amber-900 font-bold">
              <CheckIcon className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>Strictly Non-Refundable &amp; Non-Transferable</span>
            </div>
          </div>
        </div>

        {/* Hero Visual Card */}
        <div className="lg:col-span-5 relative flex justify-center">
          <div className="relative w-full max-w-md aspect-[4/5] rounded-3xl overflow-hidden border border-stone-200 shadow-2xl bg-stone-100">
            <img
              src="/images/opt_042A3646.jpg"
              alt="Mr. Manish Vaghasiya - Ek Duje Ke Liye"
              className="w-full h-full object-cover object-top scale-x-[-1]"
              loading="eager"
              decoding="async"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-stone-900/80 via-transparent to-transparent opacity-90" />

            <div className="absolute bottom-6 left-6 right-6 p-4 rounded-2xl bg-white/95 backdrop-blur-md border border-stone-200/80 shadow-lg text-left">
              <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider block">Keynote Host</span>
              <span className="text-lg font-extrabold text-stone-900 block">Mr. Manish Vaghasiya</span>
              <span className="text-xs text-stone-600 block font-medium">Life &amp; Relationship Facilitator</span>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
