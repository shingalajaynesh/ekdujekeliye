'use client';

import React from 'react';
import { ExternalLinkIcon, InstagramIcon } from '@/components/Icons';

export function InstagramCelebrationCard() {
  return (
    <div className="p-5 rounded-2xl bg-gradient-to-br from-fuchsia-50/70 via-rose-50/60 to-amber-50/50 border-2 border-rose-200/80 space-y-3.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center flex-shrink-0">
            <InstagramIcon className="w-4 h-4" />
          </div>
          <span className="text-xs sm:text-sm font-black text-stone-900 tracking-tight">
            Instagram Story &amp; Reel Tagging
          </span>
        </div>
        <span className="text-[10px] font-black text-rose-700 bg-white border border-rose-200 px-2.5 py-0.5 rounded-full shadow-xs">
          #ekdujekeliye
        </span>
      </div>

      {/* Gujarati Instruction for Tagging */}
      <div className="p-3.5 bg-white/95 rounded-xl border border-rose-200/80 text-xs text-stone-800 leading-relaxed font-semibold space-y-2">
        <p>
          Instagram Story &amp; Reel માં{' '}
          <span className="text-rose-600 font-black">@ekdujekeliye01</span>,{' '}
          <span className="text-rose-600 font-black">@manishvaghasiya01</span> અને{' '}
          <span className="text-rose-600 font-black">@sai_photo_surat</span> ને ટેગ કરજો અને{' '}
          <span className="text-rose-600 font-black">#ekdujekeliye</span> સાથે તમારી સુંદર પળો શેર
          કરજો!
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          <span className="px-2 py-0.5 bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold rounded-lg select-all">
            @ekdujekeliye01
          </span>
          <span className="px-2 py-0.5 bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold rounded-lg select-all">
            @manishvaghasiya01
          </span>
          <span className="px-2 py-0.5 bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold rounded-lg select-all">
            @sai_photo_surat
          </span>
          <span className="px-2 py-0.5 bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold rounded-lg select-all">
            #ekdujekeliye
          </span>
        </div>
      </div>

      {/* Social Button */}
      <div className="pt-1">
        <a
          href="https://www.instagram.com/ekdujekeliye01"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-2.5 px-4 bg-gradient-to-r from-fuchsia-600 via-rose-600 to-amber-600 hover:from-fuchsia-700 hover:to-rose-700 text-white rounded-xl text-xs font-bold text-center flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-95"
        >
          <span>Follow @ekdujekeliye01 on Instagram</span>
          <ExternalLinkIcon className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Official Photographer Attribution */}
      <div className="flex items-center justify-between text-[11px] text-stone-500 pt-1 border-t border-rose-200/60">
        <span>
          Official Photography: <strong className="text-stone-700">Sai Photo Surat</strong> (Pradip Lakhani)
        </span>
      </div>
    </div>
  );
}
