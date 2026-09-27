'use client';

import React from 'react';
import { DashboardSection } from '../types';
import { usePortalLanguage } from '../i18n/LanguageContext';
import {
  LayoutDashboardIcon,
  TicketIcon,
  ActivityIcon,
  ImageIcon,
  UsersIcon
} from '@/components/Icons';

const items: DashboardSection[] = ['home', 'passes', 'activities', 'memories', 'more'];

const navIcons: Record<DashboardSection, React.ReactNode> = {
  home: <LayoutDashboardIcon className="w-4 h-4" />,
  passes: <TicketIcon className="w-4 h-4" />,
  activities: <ActivityIcon className="w-4 h-4" />,
  memories: <ImageIcon className="w-4 h-4" />,
  more: <UsersIcon className="w-4 h-4" />,
  history: null,
  payments: null,
  profile: null,
  support: null
};

export function DashboardBottomNav({
  activeSection,
  onSelectSection,
  hidden
}: {
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  hidden: string[];
}) {
  const { sectionLabels } = usePortalLanguage();
  const visible = items.filter(key => !hidden.includes(key));

  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-50 px-2 py-1.5 pb-safe bg-white/95 backdrop-blur-xl border-t border-stone-200/90 shadow-2xl flex items-center justify-around select-none"
      style={{ willChange: 'transform', transform: 'translateZ(0)' }}
      aria-label="Mobile account navigation"
    >
      {visible.map(key => {
        const isActive = activeSection === key || (key === 'more' && !items.includes(activeSection));
        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelectSection(key)}
            className={`flex flex-col items-center justify-center gap-1 py-1 px-2 rounded-xl transition-all duration-150 cursor-pointer min-w-[60px] min-h-[48px] touch-manipulation active:scale-90 ${
              isActive
                ? 'text-rose-600 font-extrabold'
                : 'text-stone-500 hover:text-stone-900 font-semibold'
            }`}
          >
            <div className={`p-1.5 rounded-xl transition-colors ${isActive ? 'bg-rose-50 text-rose-600' : 'text-stone-500'}`}>
              {navIcons[key]}
            </div>
            <span className="text-[10px] tracking-tight truncate max-w-[68px] leading-none">
              {sectionLabels[key]}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
