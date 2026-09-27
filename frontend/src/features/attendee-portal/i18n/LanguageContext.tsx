'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { SupportedLanguage, TranslationDictionary, translations } from './translations';
import { DashboardSection } from '../types';

interface LanguageContextType {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: TranslationDictionary;
  sectionLabels: Record<DashboardSection, string>;
  resolveBadge: (status: string, attendanceStatus?: string) => string;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

const STORAGE_KEY = 'edkl_portal_lang';

export function LanguageProvider({ children, initialLanguage }: { children: React.ReactNode; initialLanguage?: SupportedLanguage }) {
  const [language, setLangState] = useState<SupportedLanguage>(initialLanguage || 'gu');

  useEffect(() => {
    if (initialLanguage) {
      setLangState(initialLanguage);
      return;
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as SupportedLanguage;
      if (saved && (saved === 'en' || saved === 'gu' || saved === 'hi')) {
        setLangState(saved);
        document.documentElement.lang = saved;
      } else {
        // Default to Gujarati for Ek Duje Ke Liye primary community
        setLangState('gu');
        document.documentElement.lang = 'gu';
      }
    } catch {}
  }, [initialLanguage]);

  const setLanguage = (newLang: SupportedLanguage) => {
    setLangState(newLang);
    try {
      localStorage.setItem(STORAGE_KEY, newLang);
      document.documentElement.lang = newLang;
    } catch {}
  };

  const currentTranslations = translations[language] || translations.en;

  const sectionLabels: Record<DashboardSection, string> = {
    home: currentTranslations.sections.home,
    passes: currentTranslations.sections.passes,
    activities: currentTranslations.sections.activities,
    memories: currentTranslations.sections.memories,
    history: currentTranslations.sections.history,
    payments: currentTranslations.sections.payments,
    profile: currentTranslations.sections.profile,
    support: currentTranslations.sections.support,
    more: currentTranslations.sections.more
  };

  const resolveBadge = (status: string, attendanceStatus?: string): string => {
    const s = String(status || '').toUpperCase();
    const a = String(attendanceStatus || '').toUpperCase();

    if (a === 'ATTENDED') return currentTranslations.badges.attended;
    if (s === 'ACTIVE') return currentTranslations.badges.active;
    if (s === 'USED') return currentTranslations.badges.used;
    if (s === 'AWAITING_PASS') return currentTranslations.badges.awaitingPass;
    if (s === 'PENDING') return currentTranslations.badges.pending;
    if (s === 'APPROVED') return currentTranslations.badges.approved;
    if (s === 'CANCELLED') return currentTranslations.badges.cancelled;
    if (a === 'AWAITING_ENTRY') return currentTranslations.badges.awaitingEntry;
    return s || currentTranslations.badges.active;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: currentTranslations, sectionLabels, resolveBadge }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function usePortalLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    // Fallback if rendered outside provider
    const fallbackT = translations.gu;
    return {
      language: 'gu' as SupportedLanguage,
      setLanguage: () => {},
      t: fallbackT,
      sectionLabels: {
        home: fallbackT.sections.home,
        passes: fallbackT.sections.passes,
        activities: fallbackT.sections.activities,
        memories: fallbackT.sections.memories,
        history: fallbackT.sections.history,
        payments: fallbackT.sections.payments,
        profile: fallbackT.sections.profile,
        support: fallbackT.sections.support,
        more: fallbackT.sections.more
      },
      resolveBadge: (status: string) => status
    };
  }
  return context;
}
