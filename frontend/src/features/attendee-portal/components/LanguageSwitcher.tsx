'use client';

import React from 'react';
import { usePortalLanguage } from '../i18n/LanguageContext';
import { SupportedLanguage } from '../i18n/translations';

const languages: { code: SupportedLanguage; label: string; short: string }[] = [
  { code: 'gu', label: 'ગુજરાતી', short: 'ગુ' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'hi', label: 'हिन्दी', short: 'हि' }
];

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage } = usePortalLanguage();

  return (
    <div
      role="group"
      aria-label="Language selection"
      className="inline-flex items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 bg-white/95 border border-stone-200/90 rounded-xl sm:rounded-2xl shadow-xs backdrop-blur-md transition-all flex-shrink-0"
    >
      {/* Subtle Globe Glyph */}
      <div className="hidden md:flex items-center pl-1.5 pr-0.5 text-rose-600">
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M2 12h20" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      {languages.map(({ code, label, short }) => {
        const isSelected = language === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLanguage(code)}
            aria-pressed={isSelected}
            className={`px-1.5 sm:px-2.5 md:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold rounded-lg sm:rounded-xl transition-all duration-200 cursor-pointer select-none leading-none ${
              isSelected
                ? 'bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 text-white shadow-sm shadow-rose-600/30 scale-100'
                : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100/80 active:scale-95'
            }`}
            title={`Switch to ${label}`}
          >
            <span className={compact ? 'inline' : 'inline md:hidden'}>{short}</span>
            <span className={compact ? 'hidden' : 'hidden md:inline'}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
