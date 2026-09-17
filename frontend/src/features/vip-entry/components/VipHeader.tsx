'use client';

import React from 'react';
import Link from 'next/link';

export function VipHeader() {
  return (
    <header className="py-4 px-6 md:px-12 border-b border-stone-200 bg-white/90 backdrop-blur-md sticky top-0 z-50 shadow-xs">
      <div className="max-w-6xl mx-auto flex justify-between items-center">
        <Link href="/" className="flex items-center gap-3 group">
          <img
            src="/logo.png"
            alt="Ek Duje Ke Liye Logo"
            className="h-10 md:h-11 w-auto object-contain transition-transform group-hover:scale-105"
          />
          <div>
            <span className="text-lg md:text-xl font-extrabold tracking-wider text-stone-900 uppercase block leading-tight">
              Ek Duje Ke Liye
            </span>
            <span className="text-[10px] tracking-widest text-rose-700 font-bold uppercase block">
              by Mr. Manish Vaghasiya
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="text-xs text-rose-700 hover:text-rose-800 font-bold border border-rose-300 hover:bg-rose-50 px-4 py-2 rounded-xl transition-all"
          >
            ← All Events
          </Link>
        </div>
      </div>
    </header>
  );
}
