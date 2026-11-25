'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { CalendarIcon, MapPinIcon, HeartIcon, SparklesIcon, PartyPopperIcon } from './Icons';

interface GuinnessCountdownTimerProps {
  variant?: 'hero' | 'event-page' | 'card' | 'compact';
  className?: string;
  targetIso?: string;
  showCta?: boolean;
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isComplete: boolean;
}

const DEFAULT_TARGET_ISO = '2026-10-25T13:30:00+05:30';

function HeartLoveIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  );
}

function SparkleStarIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
    </svg>
  );
}

function GuinnessCountdownTimerBase({
  variant = 'hero',
  className = '',
  targetIso = DEFAULT_TARGET_ISO,
  showCta = false
}: GuinnessCountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isComplete: false
  });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const targetMs = new Date(targetIso).getTime();

    const calculate = (): TimeLeft => {
      const now = Date.now();
      const diff = targetMs - now;

      if (diff <= 0) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0, isComplete: true };
      }

      return {
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
        isComplete: false
      };
    };

    setTimeLeft(calculate());
    setMounted(true);

    const timer = setInterval(() => {
      setTimeLeft(calculate());
    }, 1000);

    return () => clearInterval(timer);
  }, [targetIso]);

  const pad = (num: number) => String(num).padStart(2, '0');

  // =========================================================================
  // 1. EVENT PAGE VARIANT (Full-Width Grand Showcase for Event Slug / Tier Selection)
  // =========================================================================
  if (variant === 'event-page') {
    return (
      <div
        className={`relative overflow-hidden rounded-3xl border-2 border-rose-200/90 bg-gradient-to-br from-rose-50/70 via-white to-amber-50/50 p-5 sm:p-7 md:p-8 shadow-xl shadow-rose-950/5 transition-all text-left ${className}`}
      >
        {/* Warm Ambient Romantic Radial Glows */}
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-rose-300/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-amber-300/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-5">
          {/* Top Love Badge & Record Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100 pb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 text-white text-[11px] sm:text-xs font-black uppercase tracking-wider shadow-sm">
                <HeartLoveIcon className="w-3.5 h-3.5 text-rose-200 animate-heartbeat" />
                <span>સુરત ગ્રાન્ડ ફિનાલે &bull; ઐતિહાસિક કાઉન્ટડાઉન</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100/90 border border-amber-300 text-amber-950 text-[11px] sm:text-xs font-extrabold tracking-wide">
                <SparkleStarIcon className="w-3 h-3 text-amber-600" />
                <span>World Record Couple Seminar</span>
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-rose-900 bg-white/90 border border-rose-200 px-3 py-1 rounded-full shadow-2xs">
              <CalendarIcon className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>25 ઑક્ટોબર 2026 &bull; બપોરે 1:30 વાગ્યે</span>
            </div>
          </div>

          {/* Heading & Love Subtext */}
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-stone-900 tracking-tight flex items-center gap-2 flex-wrap">
              <span>પ્રેમ અને વિશ્વાસના મહા-મિલન માટે બાકી સમય</span>
              <HeartIcon className="w-5 h-5 sm:w-6 sm:h-6 text-rose-600 inline-block animate-heartbeat shrink-0" />
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed font-medium">
              વિશ્વ રેકોર્ડ ઐતિહાસિક સેમિનારમાં જોડાવા માટે આપનું મનપસંદ સીટિંગ ટિયર પસંદ કરીને પાસ સુનિશ્ચિત કરો.
            </p>
          </div>

          {/* Live Countdown Display */}
          {timeLeft.isComplete ? (
            <div className="p-4 rounded-2xl bg-rose-600 text-white text-center font-bold text-sm sm:text-base shadow-md inline-flex items-center justify-center gap-2 w-full">
              <PartyPopperIcon className="w-5 h-5 shrink-0" />
              <span>ઐતિહાસિક દિવસ આવી ગયો છે! આજે બપોરે 1:30 વાગ્યે &bull; પંડિત દીનદયાળ ઉપાધ્યાય ઇન્ડોર સ્ટેડિયમ, અઠવાલાઇન્સ, સુરત</span>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:gap-4 md:gap-6 pt-1">
              {/* Days */}
              <div className="flex flex-col items-center justify-center p-3 sm:p-4 md:p-5 rounded-2xl bg-white/90 border border-rose-200/90 shadow-md shadow-rose-900/5 group hover:border-rose-400 transition-all">
                <span className="text-2xl sm:text-4xl md:text-5xl font-black text-rose-900 tracking-tight tabular-nums">
                  {mounted ? pad(timeLeft.days) : '--'}
                </span>
                <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-stone-500 mt-1">
                  Days
                </span>
                <span className="text-[9px] sm:text-[10px] font-bold text-rose-700">
                  દિવસ
                </span>
              </div>

              {/* Hours */}
              <div className="flex flex-col items-center justify-center p-3 sm:p-4 md:p-5 rounded-2xl bg-white/90 border border-rose-200/90 shadow-md shadow-rose-900/5 group hover:border-rose-400 transition-all">
                <span className="text-2xl sm:text-4xl md:text-5xl font-black text-rose-900 tracking-tight tabular-nums">
                  {mounted ? pad(timeLeft.hours) : '--'}
                </span>
                <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-stone-500 mt-1">
                  Hours
                </span>
                <span className="text-[9px] sm:text-[10px] font-bold text-rose-700">
                  કલાક
                </span>
              </div>

              {/* Minutes */}
              <div className="flex flex-col items-center justify-center p-3 sm:p-4 md:p-5 rounded-2xl bg-white/90 border border-rose-200/90 shadow-md shadow-rose-900/5 group hover:border-rose-400 transition-all">
                <span className="text-2xl sm:text-4xl md:text-5xl font-black text-rose-900 tracking-tight tabular-nums">
                  {mounted ? pad(timeLeft.minutes) : '--'}
                </span>
                <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-stone-500 mt-1">
                  Minutes
                </span>
                <span className="text-[9px] sm:text-[10px] font-bold text-rose-700">
                  મિનિટ
                </span>
              </div>

              {/* Seconds */}
              <div className="flex flex-col items-center justify-center p-3 sm:p-4 md:p-5 rounded-2xl bg-white/90 border-2 border-rose-300 shadow-md shadow-rose-900/5 group hover:border-rose-500 transition-all relative">
                <div className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 animate-ping opacity-75 hidden sm:block" />
                <span className="text-2xl sm:text-4xl md:text-5xl font-black text-rose-600 tracking-tight tabular-nums">
                  {mounted ? pad(timeLeft.seconds) : '--'}
                </span>
                <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-stone-500 mt-1">
                  Seconds
                </span>
                <span className="text-[9px] sm:text-[10px] font-bold text-rose-700">
                  સેકન્ડ
                </span>
              </div>
            </div>
          )}

          {/* Footer Venue Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-rose-100 text-[11px] sm:text-xs text-stone-600 font-semibold">
            <span className="flex items-center gap-1.5">
              <MapPinIcon className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>પંડિત દીનદયાળ ઉપાધ્યાય ઇન્ડોર સ્ટેડિયમ, અઠવાલાઇન્સ, સુરત</span>
            </span>
            <span className="text-rose-800 font-bold flex items-center gap-1">
              <SparklesIcon className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>પાસ સિલેક્શન માટે નીચે સ્ક્રોલ કરો</span>
              <span>&darr;</span>
            </span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. HERO VARIANT (Compact Luxury Love Card for Landing Page Hero)
  // =========================================================================
  if (variant === 'hero') {
    return (
      <div
        className={`w-full max-w-xl mx-auto lg:mx-0 rounded-2xl sm:rounded-3xl border-2 border-rose-200/90 bg-gradient-to-br from-rose-50/80 via-white/95 to-amber-50/60 p-3.5 sm:p-5 shadow-lg shadow-rose-950/5 relative overflow-hidden text-left ${className}`}
      >
        {/* Subtle Decorative Heart Watermark */}
        <div className="absolute -bottom-6 -right-6 text-rose-100/60 pointer-events-none select-none">
          <HeartLoveIcon className="w-28 h-28" />
        </div>

        <div className="relative z-10 space-y-3">
          {/* Header Badge */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] sm:text-xs font-extrabold uppercase tracking-wider shadow-2xs">
              <HeartLoveIcon className="w-3 h-3 text-rose-200 animate-heartbeat flex-shrink-0" />
              <span>વિશ્વ રેકોર્ડ ગ્રાન્ડ ફિનાલે કાઉન્ટડાઉન</span>
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-rose-900 bg-rose-100/80 border border-rose-200 px-2 py-0.5 rounded-full">
              25 Oct &bull; 1:30 PM IST
            </span>
          </div>

          {/* Subtitle with Love Vibe */}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs sm:text-[13px] text-stone-700 font-medium leading-snug">
              <strong className="text-rose-900 font-extrabold">ઐતિહાસિક વર્લ્ડ રેકોર્ડ મહાસંગમ</strong> &bull; પંડિત દીનદયાળ ઉપાધ્યાય ઇન્ડોર સ્ટેડિયમ, અઠવાલાઇન્સ, સુરત
            </p>
          </div>

          {/* Counter Tiles Grid */}
          {timeLeft.isComplete ? (
            <div className="p-3 rounded-xl bg-rose-600 text-white text-center font-bold text-xs sm:text-sm shadow-xs inline-flex items-center justify-center gap-1.5 w-full">
              <PartyPopperIcon className="w-4 h-4 shrink-0" />
              <span>ઐતિહાસિક દિવસ શરૂ થઈ ગયો છે! (આજે 1:30 PM &bull; સુરત)</span>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:gap-3">
              {/* Days */}
              <div className="flex flex-col items-center justify-center py-2 sm:py-2.5 px-1.5 rounded-xl bg-white border border-rose-200/90 shadow-xs">
                <span className="text-xl sm:text-2xl md:text-3xl font-black text-rose-950 tracking-tight tabular-nums">
                  {mounted ? pad(timeLeft.days) : '--'}
                </span>
                <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-stone-500">
                  Days
                </span>
                <span className="text-[8px] sm:text-[9px] font-bold text-rose-700">
                  દિવસ
                </span>
              </div>

              {/* Hours */}
              <div className="flex flex-col items-center justify-center py-2 sm:py-2.5 px-1.5 rounded-xl bg-white border border-rose-200/90 shadow-xs">
                <span className="text-xl sm:text-2xl md:text-3xl font-black text-rose-950 tracking-tight tabular-nums">
                  {mounted ? pad(timeLeft.hours) : '--'}
                </span>
                <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-stone-500">
                  Hours
                </span>
                <span className="text-[8px] sm:text-[9px] font-bold text-rose-700">
                  કલાક
                </span>
              </div>

              {/* Minutes */}
              <div className="flex flex-col items-center justify-center py-2 sm:py-2.5 px-1.5 rounded-xl bg-white border border-rose-200/90 shadow-xs">
                <span className="text-xl sm:text-2xl md:text-3xl font-black text-rose-950 tracking-tight tabular-nums">
                  {mounted ? pad(timeLeft.minutes) : '--'}
                </span>
                <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-stone-500">
                  Mins
                </span>
                <span className="text-[8px] sm:text-[9px] font-bold text-rose-700">
                  મિનિટ
                </span>
              </div>

              {/* Seconds */}
              <div className="flex flex-col items-center justify-center py-2 sm:py-2.5 px-1.5 rounded-xl bg-white border-2 border-rose-300 shadow-xs">
                <span className="text-xl sm:text-2xl md:text-3xl font-black text-rose-600 tracking-tight tabular-nums">
                  {mounted ? pad(timeLeft.seconds) : '--'}
                </span>
                <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-stone-500">
                  Secs
                </span>
                <span className="text-[8px] sm:text-[9px] font-bold text-rose-700">
                  સેકન્ડ
                </span>
              </div>
            </div>
          )}

          {showCta && (
            <div className="pt-1">
              <Link
                href="/event/couple-seminar-25-october-2026"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-rose-600/20 cursor-pointer"
              >
                <span>Reserve Couple Pass &rarr;</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. CARD VARIANT (Inline Highlight Strip for World Record Card on Home)
  // =========================================================================
  return (
    <div
      className={`rounded-2xl border border-rose-200/80 bg-gradient-to-r from-rose-50/90 via-white to-amber-50/70 p-3 sm:p-4 shadow-xs text-left ${className}`}
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center flex-shrink-0 text-rose-600">
            <HeartLoveIcon className="w-4 h-4 animate-heartbeat" />
          </span>
          <div>
            <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-rose-800 block">
              Event Starts In (25 Oct, 1:30 PM)
            </span>
            <span className="text-xs text-stone-600 font-medium block">
              પ્રેમ અને વિશ્વાસનો ઐતિહાસિક ગ્રાન્ડ ફિનાલે
            </span>
          </div>
        </div>

        {timeLeft.isComplete ? (
          <span className="text-xs font-black text-rose-700 bg-rose-100 px-3 py-1 rounded-full">
            Event Is Live Today!
          </span>
        ) : (
          <div className="flex items-center gap-1.5 sm:gap-2 self-stretch sm:self-auto justify-between sm:justify-end">
            <div className="text-center px-2 py-1 rounded-lg bg-white border border-rose-200 shadow-2xs min-w-[42px] sm:min-w-[48px]">
              <span className="text-sm sm:text-base font-black text-rose-950 block tabular-nums">
                {mounted ? pad(timeLeft.days) : '--'}
              </span>
              <span className="text-[8px] sm:text-[9px] font-extrabold uppercase text-stone-500 block">
                Days
              </span>
            </div>
            <span className="text-rose-400 font-bold">:</span>
            <div className="text-center px-2 py-1 rounded-lg bg-white border border-rose-200 shadow-2xs min-w-[42px] sm:min-w-[48px]">
              <span className="text-sm sm:text-base font-black text-rose-950 block tabular-nums">
                {mounted ? pad(timeLeft.hours) : '--'}
              </span>
              <span className="text-[8px] sm:text-[9px] font-extrabold uppercase text-stone-500 block">
                Hours
              </span>
            </div>
            <span className="text-rose-400 font-bold">:</span>
            <div className="text-center px-2 py-1 rounded-lg bg-white border border-rose-200 shadow-2xs min-w-[42px] sm:min-w-[48px]">
              <span className="text-sm sm:text-base font-black text-rose-950 block tabular-nums">
                {mounted ? pad(timeLeft.minutes) : '--'}
              </span>
              <span className="text-[8px] sm:text-[9px] font-extrabold uppercase text-stone-500 block">
                Mins
              </span>
            </div>
            <span className="text-rose-400 font-bold">:</span>
            <div className="text-center px-2 py-1 rounded-lg bg-white border-2 border-rose-300 shadow-2xs min-w-[42px] sm:min-w-[48px]">
              <span className="text-sm sm:text-base font-black text-rose-600 block tabular-nums">
                {mounted ? pad(timeLeft.seconds) : '--'}
              </span>
              <span className="text-[8px] sm:text-[9px] font-extrabold uppercase text-stone-500 block">
                Secs
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export const GuinnessCountdownTimer = React.memo(GuinnessCountdownTimerBase);

