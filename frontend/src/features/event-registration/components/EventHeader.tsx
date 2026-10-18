'use client';

import React from 'react';
import Link from 'next/link';

export function EventHeader() {
  return (
    <header className="py-4 px-6 md:px-12 border-b border-stone-200 bg-white/90 backdrop-blur-md sticky top-0 z-50 shadow-xs">
      <div className="max-w-5xl mx-auto flex justify-between items-center">
        <Link href="/" className="flex items-center gap-3">
          <img src="/logo.png" alt="Ek Duje Ke Liye Logo" className="h-10 w-auto object-contain" />
          <span className="text-lg font-extrabold tracking-wider text-stone-900 uppercase hidden sm:inline">
            Ek Duje Ke Liye
          </span>
        </Link>
        <Link
          href="/#events"
          className="text-xs text-rose-700 hover:text-rose-800 font-bold border border-rose-300 hover:bg-rose-50 px-4 py-2 rounded-xl transition-all"
        >
          ← All Events
        </Link>
      </div>
    </header>
  );
}
