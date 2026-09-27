'use client';

import React from 'react';
import { DashboardSection } from '../types';
import { usePortalLanguage } from '../i18n/LanguageContext';
import {
  LayoutDashboardIcon,
  TicketIcon,
  ActivityIcon,
  ImageIcon,
  CheckSquareIcon,
  DollarSignIcon,
  UsersIcon,
  MessageCircleIcon
} from '@/components/Icons';

const sectionIcons: Record<DashboardSection, React.ReactNode> = {
  home: <LayoutDashboardIcon className="w-4 h-4 flex-shrink-0" />,
  passes: <TicketIcon className="w-4 h-4 flex-shrink-0" />,
  activities: <ActivityIcon className="w-4 h-4 flex-shrink-0" />,
  memories: <ImageIcon className="w-4 h-4 flex-shrink-0" />,
  history: <CheckSquareIcon className="w-4 h-4 flex-shrink-0" />,
  payments: <DollarSignIcon className="w-4 h-4 flex-shrink-0" />,
  profile: <UsersIcon className="w-4 h-4 flex-shrink-0" />,
  support: <MessageCircleIcon className="w-4 h-4 flex-shrink-0" />,
  more: <LayoutDashboardIcon className="w-4 h-4 flex-shrink-0" />
};

export function DashboardSidebar({
  activeSection,
  onSelectSection,
  sections
}: {
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  sections: DashboardSection[];
}) {
  const { sectionLabels, language } = usePortalLanguage();

  const motto =
    language === 'gu'
      ? 'સાથે વિતાવેલો થોડો સમય.\nજીવનભરની અણમોલ યાદો.'
      : language === 'hi'
      ? 'साथ बिताया थोड़ा सा समय।\nजीवन भर की अनमोल यादें।'
      : 'A little time together.\nA lifetime of memories.';

  return (
    <aside className="hidden lg:block w-64 flex-shrink-0 space-y-4 sticky top-24 self-start">
      <div className="bg-white border border-stone-200/80 rounded-3xl p-3 shadow-xl shadow-stone-900/5 space-y-1">
        <div className="px-3.5 py-2.5">
          <span className="text-[10px] font-bold tracking-widest text-stone-400 uppercase block">
            Attendee Portal
          </span>
        </div>

        <nav aria-label="Couple account sections" className="space-y-1">
          {sections.map(key => {
            const isActive = activeSection === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectSection(key)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-rose-50 text-rose-700 shadow-xs border border-rose-200/80'
                    : 'text-stone-600 hover:text-stone-950 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className={isActive ? 'text-rose-600' : 'text-stone-400'}>
                    {sectionIcons[key]}
                  </span>
                  <span>{sectionLabels[key]}</span>
                </div>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Couple Motto Card */}
      <div className="bg-gradient-to-br from-rose-50 via-white to-amber-50 border border-rose-200/60 rounded-3xl p-5 text-center shadow-xs">
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-rose-700 block mb-1">
          Ek Duje Ke Liye
        </span>
        <p className="text-xs font-semibold text-stone-600 leading-relaxed whitespace-pre-line">
          {motto}
        </p>
      </div>
    </aside>
  );
}
