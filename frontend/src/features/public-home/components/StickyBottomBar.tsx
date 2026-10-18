'use client';

import React from 'react';
import { TicketIcon } from '../../../components/Icons';
import { Program } from '../types';

interface StickyBottomBarProps {
  showStickyBar: boolean;
  programs: Program[];
  scrollToEvents: (e?: React.MouseEvent) => void;
}

export function StickyBottomBar({
  showStickyBar,
  programs,
  scrollToEvents
}: StickyBottomBarProps) {
  const targetProgram = programs.find((p) => p.isRecordAttempt || p.isGuinnessAttempt || p.isMegaEvent || p.slug === 'couple-seminar-25-october-2026') || programs[0];

  const publicAvailableZones = targetProgram?.hasZones && targetProgram.zones
    ? targetProgram.zones.filter((z) => !z.id.includes('heartbeat') && z.price !== 999)
    : [];

  const currentPrice = publicAvailableZones.length > 0
    ? Math.min(...publicAvailableZones.map((z) => z.price))
    : (targetProgram?.price && targetProgram.price !== 999 ? targetProgram.price : 1499);

  return (
    <div
      className={`md:hidden fixed bottom-0 left-0 right-0 z-40 px-4 pt-3 pb-safe bg-white/95 backdrop-blur-xl border-t border-stone-200/90 shadow-2xl flex items-center justify-between gap-3 transition-all duration-300 transform gpu-layer ${
        showStickyBar ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 pointer-events-none'
      }`}
    >
      <div className="pl-0.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">Couple Pass</span>
          <span className="px-1.5 py-0.2 bg-rose-50 text-rose-700 text-[9px] font-bold rounded-md border border-rose-200">2 Persons</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-[10px] text-stone-500 font-semibold uppercase">From</span>
          <span className="text-lg font-extrabold text-stone-900 leading-tight">
            ₹{currentPrice.toLocaleString('en-IN')}
          </span>
          <span className="text-[10px] text-stone-500 font-medium">/ Couple</span>
        </div>
      </div>

      <button
        onClick={scrollToEvents}
        className="px-5 py-2.5 min-h-[42px] bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 active:scale-95 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg shadow-rose-600/30 text-center inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
      >
        <TicketIcon className="w-4 h-4 text-white flex-shrink-0" />
        <span>Book Pass</span>
      </button>
    </div>
  );
}
