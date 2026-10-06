import React from 'react';
import Link from 'next/link';
import Image from 'next/image';

export function FrameStudioHeader() {
  return (
    <header className="w-full bg-[#FAF9F6] border-b border-stone-200/80 sticky top-0 z-30 shadow-xs backdrop-blur-md bg-opacity-95">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand identity */}
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-amber-200/70 shadow-xs bg-white flex items-center justify-center p-0.5 group-hover:scale-105 transition-transform">
              <Image
                src="/logo.png"
                alt="Ek Duje Ke Liye Logo"
                width={36}
                height={36}
                className="object-contain"
                priority
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-stone-900 text-base sm:text-lg tracking-tight">
                  Ek Duje Ke Liye
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200/60 rounded-full">
                  Frame Studio
                </span>
              </div>
              <p className="text-xs text-stone-500 font-medium hidden sm:block">
                બલ્ક ફોટો ફ્રેમિંગ અને એક્સપોર્ટ ટૂલ • Bulk Photo Framing & Review
              </p>
            </div>
          </Link>
        </div>

        {/* Privacy & Engine Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-semibold rounded-lg shadow-2xs">
            <svg className="w-3.5 h-3.5 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <span>૧૦૦% પ્રાઈવેટ બ્રાઉઝર મોડ (No Server Storage)</span>
          </div>

          <Link
            href="/"
            className="px-3 py-1.5 text-xs font-bold text-stone-700 hover:text-rose-700 bg-white hover:bg-stone-50 border border-stone-200 rounded-lg transition-colors"
          >
            ← હોમ (Home)
          </Link>
        </div>
      </div>
    </header>
  );
}
