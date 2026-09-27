'use client';

import React from 'react';
import Link from 'next/link';
import { TicketIcon } from '../../../components/Icons';

interface NavigationHeaderProps {
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  scrollToEvents: (e?: React.MouseEvent) => void;
}

export function NavigationHeader({
  mobileMenuOpen,
  setMobileMenuOpen,
  scrollToEvents
}: NavigationHeaderProps) {
  return (
    <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur-xl border-b border-stone-200/80 px-3 sm:px-6 lg:px-12 py-2.5 sm:py-4 shadow-xs transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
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
              by Mr. Manish Vaghasiya
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <div className="hidden md:flex items-center gap-8 text-sm font-semibold text-stone-600">
          <a href="#events" className="hover:text-rose-600 transition-colors">Upcoming Events</a>
          <Link href="/tiers" className="hover:text-rose-600 transition-colors flex items-center gap-1 font-bold text-rose-700">
            <span>Pass Tiers</span>
            <span className="text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.2 rounded-full">5 Tiers</span>
          </Link>
          <a href="#experience" className="hover:text-rose-600 transition-colors">The Experience</a>
          <a href="#about" className="hover:text-rose-600 transition-colors">About Host</a>
          <a href="#gallery" className="hover:text-rose-600 transition-colors">Gallery</a>
          <a href="#faq" className="hover:text-rose-600 transition-colors">FAQ</a>
        </div>

        {/* Header Action */}
        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-stone-700 hover:text-stone-950 font-bold text-xs uppercase tracking-wider hover:bg-stone-100 transition-all cursor-pointer border border-stone-200/80"
          >
            <svg className="w-3.5 h-3.5 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
            </svg>
            <span>My Passes</span>
          </Link>
          <button
            onClick={scrollToEvents}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-rose-600/20 hover:scale-105 active:scale-95 cursor-pointer"
          >
            <TicketIcon className="w-4 h-4" />
            <span>Book Passes</span>
          </button>
        </div>

        {/* Mobile Menu Trigger */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle Navigation Menu"
          className="md:hidden p-1.5 sm:p-2 text-stone-700 hover:text-stone-950 rounded-xl hover:bg-stone-100 transition-colors flex-shrink-0"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {mobileMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden pt-4 pb-6 px-4 border-t border-stone-200 flex flex-col gap-4 text-sm font-semibold animate-fade-in bg-white/95 backdrop-blur-lg">
          <button
            onClick={(e) => {
              setMobileMenuOpen(false);
              scrollToEvents(e);
            }}
            className="text-left text-stone-700 hover:text-rose-600 py-1 font-semibold cursor-pointer"
          >
            Upcoming Events
          </button>
          <Link
            href="/dashboard"
            onClick={() => setMobileMenuOpen(false)}
            className="text-stone-700 hover:text-rose-600 py-1 font-bold flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
              </svg>
              <span>My Passes / Dashboard</span>
            </span>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">Attendee</span>
          </Link>
          <Link
            href="/tiers"
            onClick={() => setMobileMenuOpen(false)}
            className="text-stone-700 hover:text-rose-600 py-1 font-bold text-rose-700 flex items-center justify-between"
          >
            <span>Pass Tiers (5 Options)</span>
            <span className="text-[10px] bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full">Explore</span>
          </Link>
          <a
            href="#experience"
            onClick={() => setMobileMenuOpen(false)}
            className="text-stone-700 hover:text-rose-600 py-1"
          >
            The Experience
          </a>
          <a
            href="#about"
            onClick={() => setMobileMenuOpen(false)}
            className="text-stone-700 hover:text-rose-600 py-1"
          >
            About Mr. Manish Vaghasiya
          </a>
          <a
            href="#gallery"
            onClick={() => setMobileMenuOpen(false)}
            className="text-stone-700 hover:text-rose-600 py-1"
          >
            Photo Gallery
          </a>
          <a
            href="#faq"
            onClick={() => setMobileMenuOpen(false)}
            className="text-stone-700 hover:text-rose-600 py-1"
          >
            FAQ
          </a>
          <a
            href="#events"
            onClick={() => setMobileMenuOpen(false)}
            className="w-full py-3 bg-gradient-to-r from-rose-600 to-amber-600 text-white font-bold text-center rounded-xl text-xs uppercase tracking-wider mt-2 shadow-md shadow-rose-600/20"
          >
            Book Couple Pass
          </a>
        </div>
      )}
    </nav>
  );
}
