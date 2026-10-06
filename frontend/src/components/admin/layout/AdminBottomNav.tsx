'use client';

import React from 'react';
import { useAdmin } from '../../../features/admin/context/AdminContext';
import { AdminSection } from '../../../types';
import { safeLocalStorage, safeSessionStorage } from '../../../utils/safeStorage';

interface AdminBottomNavProps {
  onOpenQuickActions: () => void;
  onOpenFullMenu: () => void;
  isSuperAdmin?: boolean;
}

interface BottomTabItem {
  id: AdminSection | 'menu';
  label: string;
  isMenuTrigger?: boolean;
  icon: (props: { className?: string }) => React.JSX.Element;
}

// Bespoke, pixel-aligned vector icons with uniform 1.75 strokeWidth
const OverviewIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <rect width="7" height="9" x="3" y="3" rx="1.5" />
    <rect width="7" height="5" x="14" y="3" rx="1.5" />
    <rect width="7" height="9" x="14" y="12" rx="1.5" />
    <rect width="7" height="5" x="3" y="16" rx="1.5" />
  </svg>
);

const RegistrationsIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const ScannerIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7V5a2 2 0 0 1 2-2h2" />
    <path d="M17 3h2a2 2 0 0 1 2 2v2" />
    <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
    <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
    <line x1="7" y1="12" x2="17" y2="12" />
    <rect width="6" height="6" x="9" y="9" rx="1" />
  </svg>
);

const VipIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="5" />
    <path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.204 0l-3.58 2.687a.5.5 0 0 1-.81-.47l1.514-8.526" />
  </svg>
);

const WhatsAppIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
  </svg>
);

const FinanceIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="14" x="2" y="5" rx="2" />
    <line x1="2" y1="10" x2="22" y2="10" />
    <path d="M6 15h2" />
    <path d="M10 15h4" />
  </svg>
);

const ProgramsIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
    <path d="M13 5v2" />
    <path d="M13 17v2" />
    <path d="M13 11v2" />
  </svg>
);

const MenuIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <line x1="4" y1="7" x2="20" y2="7" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="4" y1="17" x2="20" y2="17" />
  </svg>
);

export const AdminBottomNav: React.FC<AdminBottomNavProps> = ({
  onOpenQuickActions,
  isSuperAdmin = false
}) => {
  const { activeSection, setActiveSection, role, currentUser } = useAdmin();

  // 5 Balanced First-Class Tabs tailored for each role
  const getTabs = (): BottomTabItem[] => {
    const userFeatures = currentUser?.features || (() => {
      if (typeof window !== 'undefined') {
        try {
          const raw = safeLocalStorage.getItem('edkl_current_user') || safeSessionStorage.getItem('edkl_current_user');
          if (raw) return JSON.parse(raw).features;
        } catch {}
      }
      return null;
    })();

    if (role === 'staff') {
      const staffTabs: BottomTabItem[] = [
        { id: 'registrations', label: 'Registrations', icon: RegistrationsIcon },
        { id: 'scanner', label: 'Scanner', icon: ScannerIcon }
      ];
      if (userFeatures?.vip_passes === true) {
        staffTabs.push({ id: 'vip_passes', label: 'VIP Desk', icon: VipIcon });
      }
      if (userFeatures?.whatsapp === true) {
        staffTabs.push({ id: 'whatsapp', label: 'WhatsApp', icon: WhatsAppIcon });
      }
      staffTabs.push({ id: 'dashboard', label: 'Overview', icon: OverviewIcon });
      staffTabs.push({ id: 'menu', label: 'Menu', isMenuTrigger: true, icon: MenuIcon });
      return staffTabs;
    }

    if (isSuperAdmin) {
      return [
        { id: 'dashboard', label: 'Overview', icon: OverviewIcon },
        { id: 'registrations', label: 'Registrations', icon: RegistrationsIcon },
        { id: 'scanner', label: 'Scanner', icon: ScannerIcon },
        { id: 'finance', label: 'Finance', icon: FinanceIcon },
        { id: 'menu', label: 'Menu', isMenuTrigger: true, icon: MenuIcon }
      ];
    }

    // Default: Event Admin (Only grant finance, VIP, whatsapp if toggled ON for that number!)
    const hasFinance = userFeatures?.finance === true;
    const hasVip = userFeatures?.vip_passes === true;
    const hasWhatsapp = userFeatures?.whatsapp === true;

    return [
      { id: 'dashboard', label: 'Overview', icon: OverviewIcon },
      { id: 'registrations', label: 'Registrations', icon: RegistrationsIcon },
      { id: 'scanner', label: 'Scanner', icon: ScannerIcon },
      hasFinance
        ? { id: 'finance', label: 'Finance', icon: FinanceIcon }
        : hasVip
        ? { id: 'vip_passes', label: 'VIP Passes', icon: VipIcon }
        : hasWhatsapp
        ? { id: 'whatsapp', label: 'WhatsApp', icon: WhatsAppIcon }
        : { id: 'programs', label: 'Slots', icon: ProgramsIcon },
      { id: 'menu', label: 'Menu', isMenuTrigger: true, icon: MenuIcon }
    ];
  };

  const tabs = getTabs();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-[45] bg-white/95 backdrop-blur-xl border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] lg:hidden transform-gpu will-change-transform select-none touch-manipulation pb-[max(env(safe-area-inset-bottom),8px)]"
      role="navigation"
      aria-label="Mobile Application Navigation"
    >
      <div className="flex items-center justify-around h-[58px] px-1 max-w-lg mx-auto w-full">
        {tabs.map((tab) => {
          const isMenu = tab.isMenuTrigger;
          const isActive = !isMenu && activeSection === tab.id;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (isMenu) {
                  onOpenQuickActions();
                } else {
                  setActiveSection(tab.id as AdminSection);
                }
              }}
              className={`flex-1 flex flex-col items-center justify-center h-full min-w-0 transition-all active:scale-95 cursor-pointer relative ${
                isActive
                  ? 'text-[#881337]'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
            >
              {/* Active Top Bar Indicator */}
              {isActive && (
                <span className="absolute top-0 w-6 h-[2.5px] rounded-full bg-[#881337]" />
              )}

              <Icon className={`w-5 h-5 flex-shrink-0 transition-transform ${isActive ? 'scale-105 stroke-[2.2]' : 'stroke-[1.75]'}`} />

              <span
                className={`text-[9.5px] sm:text-[10px] tracking-tight mt-1 truncate max-w-full px-0.5 text-center leading-none ${
                  isActive ? 'font-black text-[#881337]' : 'font-medium text-stone-500'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
