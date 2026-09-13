'use client';

import React from 'react';
import { CameraIcon } from '@/components/Icons';

export function GalleryHeaderBanner() {
  return (
    <div className="bg-gradient-to-r from-rose-700 via-rose-600 to-amber-700 text-white p-6 sm:p-8 text-center relative overflow-hidden">
      {/* Subtle Background Pattern Elements */}
      <div className="absolute top-0 right-0 -mr-8 -mt-8 w-32 h-32 rounded-full bg-white/10 blur-xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -ml-8 -mb-8 w-32 h-32 rounded-full bg-amber-400/20 blur-xl pointer-events-none" />

      <div className="relative z-10 space-y-2">
        <div className="inline-flex items-center gap-1.5 bg-white/20 backdrop-blur-md text-rose-100 border border-white/30 px-3.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-widest shadow-xs">
          <CameraIcon className="w-3.5 h-3.5" />
          <span>Event Digital Memories</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white drop-shadow-xs">
          EK DUJE KE LIYE
        </h1>
        <p className="text-xs sm:text-sm text-rose-100 font-medium max-w-sm mx-auto leading-relaxed">
          તમારી સાથે વિતાવેલી સુંદર પળોની અમૂલ્ય યાદો
        </p>
      </div>
    </div>
  );
}
