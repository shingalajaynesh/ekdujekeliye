'use client';

import React, { useEffect } from 'react';
import Image from 'next/image';
import { useAdmin } from '../../../features/admin/context/AdminContext';
import { AdminSection } from '../../../types';
import { NORMAL_ADMIN_NAVIGATION, STAFF_ADMIN_NAVIGATION, groupAdminNavItems } from '../../../constants/adminNavigation';
import { SUPER_ADMIN_NAVIGATION } from '../../../constants/superAdminNavigation';
import { safeLocalStorage, safeSessionStorage } from '../../../utils/safeStorage';
import {
  LayoutDashboardIcon,
  TicketIcon,
  UsersIcon,
  SettingsIcon,
  LogOutIcon,
  DollarSignIcon,
  MessageCircleIcon,
  MessageSquareIcon,
  CameraIcon,
  ActivityIcon,
  ArchiveIcon,
  ShieldCheckIcon,
  AwardIcon,
  StarIcon,
  SendIcon,
  TagIcon,
  VideoIcon,
  LinkIcon,
  ImageIcon,
  TrophyIcon,
  FileTextIcon,
  SparklesIcon,
  CrownIcon,
  BookOpenIcon,
  CalendarIcon,
  GlobeIcon,
  ClockIcon,
  MapPinIcon
} from '../../Icons';

interface AdminSidebarProps {
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  isSuperAdmin?: boolean;
}

const iconMap: Record<string, React.FC<{ className?: string }>> = {
  LayoutDashboardIcon,
  CameraIcon,
  TicketIcon,
  UsersIcon,
  AwardIcon,
  TrophyIcon,
  StarIcon,
  DollarSignIcon,
  TagIcon,
  MessageCircleIcon,
  MessageSquareIcon,
  SendIcon,
  SettingsIcon,
  ActivityIcon,
  ArchiveIcon,
  ShieldCheckIcon,
  VideoIcon,
  LinkIcon,
  ImageIcon,
  FileTextIcon,
  SparklesIcon,
  CrownIcon,
  BookOpenIcon,
  CalendarIcon,
  GlobeIcon,
  ClockIcon,
  MapPinIcon
};

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  mobileOpen,
  setMobileOpen,
  isSuperAdmin = false
}) => {
  const { activeSection, setActiveSection, role, logout, currentUser, hasFeature } = useAdmin();
  // Determine user features (from context or safe storage fallback)
  const userFeatures = currentUser?.features || (() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = safeLocalStorage.getItem('edkl_current_user') || safeSessionStorage.getItem('edkl_current_user');
        if (raw) return JSON.parse(raw).features;
      } catch { }
    }
    return null;
  })();

  let navigationItems = isSuperAdmin
    ? SUPER_ADMIN_NAVIGATION
    : role === 'staff'
      ? STAFF_ADMIN_NAVIGATION
      : NORMAL_ADMIN_NAVIGATION;

  // Dynamic Plug & Play Switchboard Filtering for non-superadmin accounts
  if (!isSuperAdmin) {
    navigationItems = navigationItems.filter((item) => hasFeature(item.id));
  }

  // Lock body scroll when mobile sidebar drawer is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  return (
    <>
      <aside
        className={`fixed top-0 left-0 bottom-0 w-[280px] max-w-[85vw] lg:w-64 bg-white border-r border-slate-200 flex flex-col justify-between z-50 transition-transform duration-300 ease-in-out shadow-2xl lg:shadow-none ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
      >
        <div className="p-4 sm:p-5 space-y-5 flex flex-col h-full overflow-hidden">
          {/* Logo Brand & Mobile Close Button */}
          <div className="flex items-center justify-between pb-1 border-b border-slate-100 lg:border-none">
            <div className="flex items-center gap-3 min-w-0">
              <Image src="/logo.png" alt="Logo" width={36} height={36} className="h-8 w-8 sm:h-9 sm:w-9 object-contain flex-shrink-0" />
              <div className="min-w-0">
                <h2 className="font-extrabold text-slate-900 text-sm tracking-tight truncate">
                  {isSuperAdmin ? 'EDKL EventOS' : 'Ek Duje Ke Liye'}
                </h2>
                <span className={`text-[10px] font-extrabold tracking-wider uppercase block truncate ${isSuperAdmin ? 'text-purple-700' : role === 'staff' ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {isSuperAdmin ? 'Krishna' : role === 'staff' ? 'Karna' : 'Vidura'}
                </span>
              </div>
            </div>

            {/* Close Button on Mobile Drawer */}
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
              aria-label="Close Navigation Drawer"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {/* Navigation grouped by area (Today, Event, Couples, Communication, Revenue, Growth, System) */}
          <nav className="flex-grow overflow-y-auto pr-1 space-y-4" aria-label="Admin sections">
            {groupAdminNavItems(navigationItems).map(({ group, items }) => (
              <div key={group.id} role="group" aria-labelledby={`nav-group-${group.id}`}>
                <p
                  id={`nav-group-${group.id}`}
                  className="px-3.5 mb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 truncate"
                >
                  {group.label} <span className="normal-case font-bold tracking-normal text-slate-400/80">· {group.gujaratiLabel}</span>
                </p>
                <div className="space-y-1">
            {items.map((item) => {
              const IconComp = iconMap[item.iconName] || LayoutDashboardIcon;
              const isActive = activeSection === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveSection(item.id as AdminSection);
                    setMobileOpen(false);
                  }}
                  title={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full h-11 flex items-center gap-3 px-3.5 rounded-xl text-xs font-bold transition-all cursor-pointer min-w-0 ${isActive
                      ? isSuperAdmin
                        ? 'bg-purple-50 border border-purple-200 text-purple-900 shadow-xs'
                        : 'bg-rose-50 border border-rose-200 text-rose-800 shadow-xs'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                    }`}
                >
                  <IconComp className={`w-4 h-4 flex-shrink-0 ${isSuperAdmin ? (isActive ? 'text-purple-700' : 'text-purple-600') : (isActive ? 'text-rose-700' : 'text-rose-600')}`} />
                  <span className="truncate whitespace-nowrap text-left flex-1">{item.label}</span>
                </button>
              );
            })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer with Active Role, User Identity & Log Out */}
        {(() => {
          const userPhone = currentUser?.phone || (() => {
            if (typeof window !== 'undefined') {
              return safeLocalStorage.getItem('edkl_karna_phone') || safeLocalStorage.getItem('edkl_staff_phone') || null;
            }
            return null;
          })();

          const userName = currentUser?.name || (() => {
            if (typeof window !== 'undefined') {
              return safeLocalStorage.getItem('edkl_karna_name') || safeLocalStorage.getItem('edkl_staff_name') || null;
            }
            return null;
          })();

          const isMobileLogin = Boolean(userPhone);

          const formattedPhone = userPhone
            ? (() => {
              const digits = String(userPhone).replace(/\D/g, '').slice(-10);
              return digits.length === 10
                ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
                : String(userPhone);
            })()
            : null;

          const roleTitle = isSuperAdmin || role === 'superadmin'
            ? 'Krishna'
            : role === 'staff'
              ? 'Karna'
              : 'Vidura';

          const avatarInitials = isMobileLogin && userName
            ? userName
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((w: string) => w[0].toUpperCase())
              .join('') || (isSuperAdmin ? 'KR' : role === 'staff' ? 'KA' : 'VI')
            : (isSuperAdmin ? 'KR' : role === 'staff' ? 'KA' : 'VI');

          return (
            <div className="p-3.5 sm:p-4 border-t border-slate-200 space-y-2.5 bg-slate-50/70">
              <div className="flex items-start gap-2.5">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 shadow-2xs mt-0.5 ${isSuperAdmin
                      ? 'bg-purple-100 border border-purple-300 text-purple-800'
                      : role === 'staff'
                        ? 'bg-emerald-100 border border-emerald-300 text-emerald-800'
                        : 'bg-rose-100 border border-rose-200 text-rose-700'
                    }`}
                >
                  {avatarInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-extrabold text-slate-800 truncate" title={userName || roleTitle}>
                      {userName || roleTitle}
                    </p>
                    <span
                      className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded border ${isSuperAdmin
                          ? 'bg-purple-100 border-purple-200 text-purple-700'
                          : role === 'staff'
                            ? 'bg-emerald-100 border-emerald-200 text-emerald-700'
                            : 'bg-rose-100 border-rose-200 text-rose-700'
                        }`}
                    >
                      {isSuperAdmin ? 'Krishna' : role === 'staff' ? 'Karna' : 'Vidura'}
                    </span>
                  </div>

                  {isMobileLogin && formattedPhone ? (
                    <div className="flex flex-col gap-0.5 mt-0.5">
                      <span className="text-[11px] font-mono font-semibold text-slate-700 block truncate">
                        {formattedPhone}
                      </span>
                      <span className="text-[9.5px] text-emerald-700 font-bold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
                        Mobile Login (OTP)
                      </span>
                    </div>
                  ) : (
                    <div className="mt-0.5">
                      <span className="text-[10px] text-amber-800 font-bold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
                        Static Password Login
                      </span>
                    </div>
                  )}

                  {currentUser?.accessMode === 'TEMPORARY' && (
                    <div className="mt-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-900 flex items-center gap-1">
                      <ClockIcon className="w-3 h-3 text-amber-600 shrink-0" />
                      <span className="truncate">
                        {currentUser?.accessExpiresAt
                          ? `Temp till ${new Intl.DateTimeFormat('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: true
                            }).format(new Date(currentUser.accessExpiresAt))}`
                          : 'Temporary Access'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={logout}
                className="w-full h-9 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 font-bold rounded-xl text-xs transition-all border border-red-200 flex items-center justify-center gap-2 cursor-pointer min-h-[36px]"
              >
                <LogOutIcon className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="whitespace-nowrap">Log Out</span>
              </button>
            </div>
          );
        })()}
      </aside>

      {/* Mobile & Tablet Backdrop Overlay */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-40 lg:hidden animate-fade-in transition-opacity"
          aria-hidden="true"
        />
      )}
    </>
  );
};
