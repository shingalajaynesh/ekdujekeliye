'use client';

import React from 'react';
import { HeartIcon } from '../../../components/Icons';

export function FeedbackBanner() {
  return (
    <div className="bg-gradient-to-r from-[#881337] via-[#9f1239] to-[#881337] text-white p-6 sm:p-8 text-center relative overflow-hidden">
      {/* Traditional Decorative Motifs */}
      <div className="absolute top-0 right-0 -mr-6 -mt-6 w-28 h-28 rounded-full bg-white/10 blur-lg pointer-events-none" />
      <div className="absolute bottom-0 left-0 -ml-6 -mb-6 w-28 h-28 rounded-full bg-amber-400/15 blur-lg pointer-events-none" />

      <div className="relative z-10 space-y-2">
        <div className="inline-flex items-center gap-1.5 bg-white/15 backdrop-blur-md text-rose-100 border border-white/20 px-3.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-widest">
          <HeartIcon className="w-3.5 h-3.5 text-rose-200 fill-rose-200" />
          <span>Marital Seminar Experience Review</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-serif font-black tracking-tight text-white">
          EK DUJE KE LIYE
        </h1>

        <p className="text-xs sm:text-sm text-rose-100 font-medium max-w-md mx-auto leading-relaxed">
          એક દુજે કે લિયે સેમિનાર • આપનો અમૂલ્ય અને સાચો પ્રતિભાવ
        </p>
      </div>
    </div>
  );
}
