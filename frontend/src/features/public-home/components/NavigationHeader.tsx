'use client';

import React from 'react';
import Link from 'next/link';
import { TicketIcon, PhoneIcon, WhatsappIcon, BookOpenIcon } from '../../../components/Icons';

interface NavigationHeaderProps {
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  scrollToEvents: (e?: React.MouseEvent) => void;
}

const OFFICIAL_HELPLINES = [
  { number: '88666 32835', tel: '+918866632835', wa: '918866632835' },
  { number: '98985 32835', tel: '+919898532835', wa: '919898532835' },
  { number: '92135 32835', tel: '+919213532835', wa: '919213532835' }
];

export function NavigationHeader({
  mobileMenuOpen,
  setMobileMenuOpen,
  scrollToEvents
}: NavigationHeaderProps) {
  return (
    <header className="sticky top-0 z-50 transition-all shadow-xs">
      {/* 1. Official Royal Maroon & Gold Utility Bar (Brand Palette: #881337 -> #9F1239 -> #BE123C) */}
      <div className="bg-gradient-to-r from-[#881337] via-[#9F1239] to-[#881337] text-white border-b border-amber-500/25 px-3 sm:px-6 lg:px-12 py-1.5 sm:py-2 text-[11px] sm:text-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          {/* Left: Support Hours & Live Indicator */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-amber-300 text-[10px] sm:text-[11px]">
              <PhoneIcon className="w-3 h-3 text-amber-300 flex-shrink-0" />
              <span>Official Helplines:</span>
            </span>
            <span className="hidden md:inline text-rose-200/60">&bull;</span>
            <span className="hidden md:inline text-rose-100 text-[10px] font-medium">10 AM – 8 PM</span>
          </div>

          {/* Right: Numbers Strip + WhatsApp Link (Single-line horizontal, no awkward wrapping) */}
          <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar font-bold text-white text-xs whitespace-nowrap">
            {OFFICIAL_HELPLINES.map((item, idx) => (
              <React.Fragment key={item.tel}>
                {idx > 0 && <span className="text-amber-400/60 hidden xs:inline sm:inline">&bull;</span>}
                <a
                  href={`tel:${item.tel}`}
                  className="hover:text-amber-300 transition-colors inline-flex items-center gap-1"
                  title={`Call ${item.number}`}
                >
                  <span>{item.number}</span>
                </a>
              </React.Fragment>
            ))}

            <a
              href="https://wa.me/919213532835"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[10px] tracking-wider uppercase shadow-2xs border border-emerald-400/40 transition-all flex-shrink-0"
              title="Official WhatsApp Assistance"
            >
              <WhatsappIcon className="w-3 h-3 text-white flex-shrink-0" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>

      {/* 2. Main Navigation Bar */}
      <nav className="bg-white/95 backdrop-blur-xl border-b border-stone-200/80 px-3 sm:px-6 lg:px-12 py-2.5 sm:py-3.5 transition-all">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Logo & Name */}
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
          <div className="hidden lg:flex items-center gap-6 xl:gap-8 text-sm font-semibold text-stone-600">
            <a href="#events" className="hover:text-rose-600 transition-colors whitespace-nowrap">Upcoming Events</a>
            <a href="#book-section" className="hover:text-rose-600 transition-colors whitespace-nowrap inline-flex items-center gap-1.5">
              <span>પુસ્તક (Book)</span>
              <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-extrabold rounded-full border border-amber-300">નવું</span>
            </a>
            <Link href="/blog" className="hover:text-rose-600 transition-colors whitespace-nowrap">Blog &amp; Insights</Link>
            <a href="#experience" className="hover:text-rose-600 transition-colors whitespace-nowrap">The Experience</a>
            <Link href="/about" className="hover:text-rose-600 transition-colors whitespace-nowrap">About Us</Link>
            <a href="#gallery" className="hover:text-rose-600 transition-colors whitespace-nowrap">Gallery</a>
            <a href="#faq" className="hover:text-rose-600 transition-colors whitespace-nowrap">FAQ</a>
          </div>

          {/* Desktop Right Action Area: My Passes + Book Passes */}
          <div className="hidden lg:flex items-center gap-2.5 xl:gap-3 flex-shrink-0">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-stone-700 hover:text-stone-950 font-bold text-xs uppercase tracking-wider hover:bg-stone-100 transition-all cursor-pointer border border-stone-200/80 shadow-2xs"
            >
              <svg className="w-3.5 h-3.5 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
              </svg>
              <span>My Passes</span>
            </Link>

            <button
              onClick={scrollToEvents}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-rose-600/20 hover:scale-105 active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <TicketIcon className="w-4 h-4" />
              <span>Book Passes</span>
            </button>
          </div>

          {/* Mobile & Tablet Right Controls */}
          <div className="lg:hidden flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Navigation Menu"
              className="p-1.5 sm:p-2 text-stone-700 hover:text-stone-950 rounded-xl hover:bg-stone-100 transition-colors flex-shrink-0 cursor-pointer"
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
        </div>

        {/* Mobile & Tablet Menu Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden pt-4 pb-6 px-4 border-t border-stone-200 flex flex-col gap-4 text-sm font-semibold animate-fade-in bg-white/95 backdrop-blur-lg">
            {/* Helplines inside Mobile Menu */}
            <div className="p-3 bg-gradient-to-r from-rose-50/90 via-white to-amber-50/80 border border-rose-200/90 rounded-2xl space-y-2 shadow-2xs">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-900 block">
                Official Event Helplines &amp; Support:
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {OFFICIAL_HELPLINES.map((item) => (
                  <div key={item.tel} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-xl border border-rose-200/70 text-xs font-bold shadow-2xs">
                    <a
                      href={`tel:${item.tel}`}
                      className="inline-flex items-center gap-2 text-stone-900 hover:text-rose-600 transition-colors"
                    >
                      <PhoneIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                      <span>{item.number}</span>
                    </a>
                    <a
                      href={`https://wa.me/${item.wa}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200 text-[11px]"
                      title={`WhatsApp ${item.number}`}
                    >
                      <WhatsappIcon className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                      <span>Chat</span>
                    </a>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={(e) => {
                setMobileMenuOpen(false);
                scrollToEvents(e);
              }}
              className="text-left text-stone-700 hover:text-rose-600 py-1 font-semibold cursor-pointer"
            >
              Upcoming Events
            </button>
            <a
              href="#book-section"
              onClick={() => setMobileMenuOpen(false)}
              className="text-stone-700 hover:text-rose-600 py-1 font-bold flex items-center justify-between"
            >
              <span className="flex items-center gap-2">
                <BookOpenIcon className="w-4 h-4 text-rose-600 shrink-0" />
                <span>&apos;એક દૂજે કે લિયે&apos; પુસ્તક</span>
              </span>
              <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold border border-amber-300">₹199</span>
            </a>
            <Link
              href="/blog"
              onClick={() => setMobileMenuOpen(false)}
              className="text-stone-700 hover:text-rose-600 py-1 font-bold flex items-center justify-between"
            >
              <span>Blog &amp; Relationship Insights</span>
              <span className="text-[10px] bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full font-bold">New</span>
            </Link>
            <Link
              href="/biodata-maker"
              onClick={() => setMobileMenuOpen(false)}
              className="text-stone-700 hover:text-rose-600 py-1 font-bold flex items-center justify-between"
            >
              <span>Marriage Biodata Maker (Free)</span>
              <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold">Free PDF</span>
            </Link>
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
    </header>
  );
}

