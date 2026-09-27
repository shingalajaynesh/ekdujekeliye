'use client';

import React from 'react';
import Link from 'next/link';
import { AttendeeUser } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { usePortalLanguage } from '../i18n/LanguageContext';

export function DashboardHeader({
  user,
  onLogout
}: {
  user: AttendeeUser;
  onLogout: () => void;
}) {
  const { t } = usePortalLanguage();

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xl border-b border-stone-200/80 px-3 sm:px-6 lg:px-12 py-2 sm:py-3.5 shadow-xs transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand & Logo matching NavigationHeader */}
        <Link href="/" className="flex items-center gap-2 sm:gap-3 group min-w-0 flex-shrink">
          <img
            src="/logo.png"
            alt="Ek Duje Ke Liye Logo"
            className="h-8 sm:h-10 md:h-12 w-auto object-contain flex-shrink-0 transition-transform group-hover:scale-105"
          />
          <div className="min-w-0">
            <span className="text-xs sm:text-base md:text-xl font-black tracking-tight sm:tracking-wider text-stone-900 uppercase block leading-tight truncate">
              Ek Duje Ke Liye
            </span>
            <span className="text-[9px] sm:text-[10px] tracking-wider text-rose-700 font-bold uppercase block leading-none truncate">
              Couple Portal<span className="hidden sm:inline"> &bull; by Mr. Manish Vaghasiya</span>
            </span>
          </div>
        </Link>

        {/* Right Navigation & Controls */}
        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
          {/* Multi-language Switcher */}
          <LanguageSwitcher />

          {/* Active Couple Verified Pill (Visible on lg+ screens) */}
          <div className="hidden lg:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-rose-50 to-amber-50 border border-rose-200/80 text-rose-900 text-xs font-bold tracking-wide shadow-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
            <span className="max-w-[130px] lg:max-w-[180px] truncate">{user.name}</span>
          </div>

          {/* Public Website Link (Visible on xl+ screens) */}
          <Link
            href="/"
            className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-stone-600 hover:text-stone-950 font-bold text-xs uppercase tracking-wider hover:bg-stone-100 transition-all border border-stone-200/80"
          >
            <span>Website</span>
            <span className="text-rose-600 font-bold">↗</span>
          </Link>

          {/* Sign Out Button */}
          <button
            onClick={onLogout}
            title={t.common.signOut}
            aria-label={t.common.signOut}
            className="inline-flex items-center justify-center h-8 sm:h-9 px-2 sm:px-3.5 rounded-xl text-stone-600 hover:text-rose-700 hover:bg-rose-50 hover:border-rose-200 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer border border-stone-200/80 flex-shrink-0"
          >
            <svg className="w-4 h-4 text-stone-500 hover:text-rose-600 transition-colors flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span className="hidden sm:inline ml-1.5">{t.common.signOut}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
