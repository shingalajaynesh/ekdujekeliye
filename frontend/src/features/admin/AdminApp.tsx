'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { AdminLogin } from './auth/AdminLogin';
import { AdminLayout } from '../../components/admin/layout/AdminLayout';
import { apiClient } from '../../services/apiClient';
import { QuickUnlockModal } from './auth/QuickUnlockModal';
import { AdminSection } from '../../types';

const TabLoader = () => (
  <div className="py-12 flex items-center justify-center">
    <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
  </div>
);

const DashboardPage = dynamic(() => import('./dashboard/DashboardPage').then((m) => m.DashboardPage), { ssr: false, loading: TabLoader });
const ScannerPage = dynamic(() => import('./scanner/ScannerPage').then((m) => m.ScannerPage), { ssr: false, loading: TabLoader });
const EventsPage = dynamic(() => import('./events/EventsPage').then((m) => m.EventsPage), { ssr: false, loading: TabLoader });
const RegistrationsPage = dynamic(() => import('./registrations/RegistrationsPage').then((m) => m.RegistrationsPage), { ssr: false, loading: TabLoader });
const WhatsAppPage = dynamic(() => import('./whatsapp/WhatsAppPage').then((m) => m.WhatsAppPage), { ssr: false, loading: TabLoader });
const WhatsAppInboxPage = dynamic(() => import('./whatsapp/WhatsAppInboxPage').then((m) => m.WhatsAppInboxPage), { ssr: false, loading: TabLoader });
const VipPassesPage = dynamic(() => import('./vip-passes/VipPassesPage').then((m) => m.VipPassesPage), { ssr: false, loading: TabLoader });
const Team100Page = dynamic(() => import('./team100/Team100Page').then((m) => m.Team100Page), { ssr: false, loading: TabLoader });
const SettingsPage = dynamic(() => import('./settings/SettingsPage').then((m) => m.SettingsPage), { ssr: false, loading: TabLoader });
const EventCardsManagerPage = dynamic(() => import('../super-admin/event-cards/EventCardsManagerPage').then((m) => m.EventCardsManagerPage), { ssr: false, loading: TabLoader });
const BatchExportModal = dynamic(() => import('./reports/BatchExportModal').then((m) => m.BatchExportModal), { ssr: false });
const FinancePage = dynamic(() => import('./finance/FinancePage').then((m) => m.FinancePage), { ssr: false, loading: TabLoader });
const FeedbackDashboardPage = dynamic(() => import('../super-admin/feedback/FeedbackDashboardPage').then((m) => m.FeedbackDashboardPage), { ssr: false, loading: TabLoader });
const WhatsAppBroadcastPage = dynamic(() => import('../super-admin/whatsapp/WhatsAppBroadcastPage').then((m) => m.WhatsAppBroadcastPage), { ssr: false, loading: TabLoader });
const ActivitiesManagementPage = dynamic(() => import('../super-admin/activities/ActivitiesManagementPage').then((m) => m.ActivitiesManagementPage), { ssr: false, loading: TabLoader });
const FreeSeatsPage = dynamic(() => import('../super-admin/free-seats/FreeSeatsPage').then((m) => m.FreeSeatsPage), { ssr: false, loading: TabLoader });
const BookOrdersPage = dynamic(() => import('./book-orders/BookOrdersPage').then((m) => m.BookOrdersPage), { ssr: false, loading: TabLoader });
const CityLeadsAdminPage = dynamic(() => import('./city-leads/CityLeadsAdminPage').then((m) => m.CityLeadsAdminPage), { ssr: false, loading: TabLoader });
const TrackingLinksPage = dynamic(() => import('./tracking-links/TrackingLinksPage').then((m) => m.TrackingLinksPage), { ssr: false, loading: TabLoader });
const PromoCodesPage = dynamic(() => import('../super-admin/promo-codes/PromoCodesPage').then((m) => m.PromoCodesPage), { ssr: false, loading: TabLoader });
const BioLinksManagerPage = dynamic(() => import('../super-admin/bio-links/BioLinksManagerPage').then((m) => m.BioLinksManagerPage), { ssr: false, loading: TabLoader });
const OrganizerAgreementsPage = dynamic(() => import('../super-admin/organizer-agreements/OrganizerAgreementsPage').then((m) => m.OrganizerAgreementsPage), { ssr: false, loading: TabLoader });
const InfluencersPage = dynamic(() => import('../super-admin/influencers/InfluencersPage').then((m) => m.InfluencersPage), { ssr: false, loading: TabLoader });
const StoragePage = dynamic(() => import('../super-admin/storage/StoragePage').then((m) => m.StoragePage), { ssr: false, loading: TabLoader });

interface AdminAppProps {
  initialSection?: AdminSection;
  isStaffPortal?: boolean;
}

const NormalAdminAppContent = ({ isStaffPortal = false }: { isStaffPortal?: boolean }) => {
  const {
    isAuthenticated,
    setIsAuthenticated,
    setPassword,
    role,
    setRole,
    activeSection,
    hasFeature,
    logout,
    refreshPrograms,
    setCurrentUser
  } = useAdmin();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [lockedUser, setLockedUser] = useState<any>(null);
  const [visitedSections, setVisitedSections] = useState<Set<string>>(() => new Set([activeSection]));

  useEffect(() => {
    setVisitedSections((prev) => {
      if (prev.has(activeSection)) return prev;
      const next = new Set(prev);
      next.add(activeSection);
      return next;
    });
  }, [activeSection]);

  useEffect(() => {
    const checkSavedSession = async () => {
      // 1. Check for dedicated session token (edkl_karna_token for Karna/staff, edkl_vidura_token for Vidura/admin)
      const storageTokenKey = isStaffPortal ? 'edkl_karna_token' : 'edkl_vidura_token';
      const fallbackTokenKey = isStaffPortal ? 'edkl_staff_token' : 'edkl_admin_token';
      const savedToken = typeof window !== 'undefined'
        ? (localStorage.getItem(storageTokenKey) || sessionStorage.getItem(storageTokenKey) || localStorage.getItem(fallbackTokenKey) || sessionStorage.getItem(fallbackTokenKey))
        : null;

      if (savedToken) {
        try {
          const res = await apiClient<{ authenticated: boolean; user?: any }>('/api/auth/me', {
            headers: { Authorization: `Bearer ${savedToken}` },
            skipCache: true
          });
          if (res.authenticated && res.user) {
            const roleStr = res.user.role === 'SUPER_ADMIN' ? 'superadmin' : res.user.role === 'STAFF' ? 'staff' : 'admin';
            const effectiveRole = isStaffPortal ? 'staff' : roleStr;
            setPassword(savedToken);
            setRole(effectiveRole as any);
            setIsAuthenticated(true);
            setLockedUser(res.user);
            setCurrentUser(res.user);

            // Check 24-hour fast lock window
            const nowSeconds = Math.floor(Date.now() / 1000);
            if (res.user.unlockedUntil && res.user.unlockedUntil < nowSeconds) {
              setIsLocked(true);
            } else {
              setIsLocked(false);
            }

            if (typeof window !== 'undefined') {
              localStorage.setItem(storageTokenKey, savedToken);
              sessionStorage.setItem(storageTokenKey, savedToken);
              if (res.user.phone) {
                localStorage.setItem('edkl_karna_phone', res.user.phone);
                localStorage.setItem('edkl_staff_phone', res.user.phone);
              }
              if (res.user.name) {
                localStorage.setItem('edkl_karna_name', res.user.name);
                localStorage.setItem('edkl_staff_name', res.user.name);
              }
              if (res.user.role) {
                localStorage.setItem('edkl_karna_role', res.user.role);
                localStorage.setItem('edkl_staff_role', res.user.role);
              }
            }

            setCheckingAuth(false);
            return;
          }
        } catch {
          // Token invalid/expired - continue to password check
        }
      }

      // 2. Legacy / Master password fallback
      const storageKey = isStaffPortal ? 'karnaPassword' : 'viduraPassword';
      const fallbackStorageKey = isStaffPortal ? 'staffPassword' : 'adminPassword';
      const roleKey = isStaffPortal ? 'karnaRole' : 'viduraRole';
      const savedPass = typeof window !== 'undefined'
        ? (sessionStorage.getItem(storageKey) || localStorage.getItem(storageKey) || sessionStorage.getItem(fallbackStorageKey) || localStorage.getItem(fallbackStorageKey))
        : null;

      if (savedPass) {
        try {
          const res = await apiClient<{ role: 'superadmin' | 'admin' | 'staff'; authenticated: boolean }>(
            '/api/auth/verify',
            { authPassword: savedPass }
          );
          if (res.authenticated) {
            const effectiveRole = isStaffPortal ? 'staff' : res.role;
            setPassword(savedPass);
            setRole(effectiveRole);
            setIsAuthenticated(true);
            setCurrentUser(null);
            if (typeof window !== 'undefined') {
              localStorage.removeItem('edkl_current_user');
              sessionStorage.removeItem('edkl_current_user');
            }
            sessionStorage.setItem(storageKey, savedPass);
            sessionStorage.setItem(roleKey, effectiveRole);
            sessionStorage.setItem(fallbackStorageKey, savedPass);
          }
        } catch {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem(storageKey);
            sessionStorage.removeItem(roleKey);
            sessionStorage.removeItem(fallbackStorageKey);
            sessionStorage.removeItem('adminPassword');
            sessionStorage.removeItem('adminRole');
            sessionStorage.removeItem('staffPassword');
            sessionStorage.removeItem('staffRole');
            localStorage.removeItem('adminPassword');
            localStorage.removeItem('adminRole');
            localStorage.removeItem('staffPassword');
            localStorage.removeItem('staffRole');
          }
        }
      }
      setCheckingAuth(false);
    };

    checkSavedSession();
  }, [setIsAuthenticated, setPassword, setRole, isStaffPortal]);

  const handleFastUnlock = (updatedToken: string, user: any) => {
    if (typeof window !== 'undefined') {
      const storageTokenKey = isStaffPortal ? 'edkl_karna_token' : 'edkl_vidura_token';
      const fallbackTokenKey = isStaffPortal ? 'edkl_staff_token' : 'edkl_admin_token';
      localStorage.setItem(storageTokenKey, updatedToken);
      sessionStorage.setItem(storageTokenKey, updatedToken);
      localStorage.setItem(fallbackTokenKey, updatedToken);
      sessionStorage.setItem(fallbackTokenKey, updatedToken);
      if (user?.phone) {
        localStorage.setItem('edkl_karna_phone', user.phone);
        localStorage.setItem('edkl_staff_phone', user.phone);
      }
      if (user?.name) {
        localStorage.setItem('edkl_karna_name', user.name);
        localStorage.setItem('edkl_staff_name', user.name);
      }
      if (user?.role) {
        localStorage.setItem('edkl_karna_role', user.role);
        localStorage.setItem('edkl_staff_role', user.role);
      }
    }
    setIsLocked(false);
    setLockedUser(user);
    setCurrentUser(user);
    setIsAuthenticated(true);
    refreshPrograms();
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center gap-3 text-slate-800 text-xs font-bold">
        <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin" />
        <span>{isStaffPortal ? 'Initializing Staff Gate Desk...' : 'Initializing Event Operations...'}</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AdminLogin isStaffPortal={isStaffPortal} />;
  }

  if (isLocked) {
    return (
      <QuickUnlockModal
        isOpen={true}
        onUnlocked={handleFastUnlock}
        onSwitchAccount={logout}
        staffName={lockedUser?.name}
        staffPhone={lockedUser?.phone}
        staffRole={lockedUser?.role}
      />
    );
  }

  return (
    <AdminLayout isSuperAdmin={false}>
      {/* Normal Admin Operational Views - Kept alive once visited for 0ms instant tab switching */}
      {hasFeature('dashboard') && visitedSections.has('dashboard') && (
        <div className={activeSection === 'dashboard' ? 'block' : 'hidden'}>
          <DashboardPage />
        </div>
      )}
      {/* Scanner accesses device hardware camera; mount strictly when active to release camera stream on tab switch */}
      {hasFeature('scanner') && activeSection === 'scanner' && <ScannerPage />}
      {hasFeature('programs') && visitedSections.has('programs') && (
        <div className={activeSection === 'programs' ? 'block' : 'hidden'}>
          <EventsPage />
        </div>
      )}
      {hasFeature('registrations') && visitedSections.has('registrations') && (
        <div className={activeSection === 'registrations' ? 'block' : 'hidden'}>
          <RegistrationsPage />
        </div>
      )}
      {hasFeature('vip_passes') && visitedSections.has('vip_passes') && (
        <div className={activeSection === 'vip_passes' ? 'block' : 'hidden'}>
          <VipPassesPage />
        </div>
      )}
      {hasFeature('free_seats') && visitedSections.has('free_seats') && (
        <div className={activeSection === 'free_seats' ? 'block' : 'hidden'}>
          <FreeSeatsPage />
        </div>
      )}
      {hasFeature('book_orders') && visitedSections.has('book_orders') && (
        <div className={activeSection === 'book_orders' ? 'block' : 'hidden'}>
          <BookOrdersPage />
        </div>
      )}
      {hasFeature('city_leads') && visitedSections.has('city_leads') && (
        <div className={activeSection === 'city_leads' ? 'block' : 'hidden'}>
          <CityLeadsAdminPage />
        </div>
      )}
      {hasFeature('team100') && visitedSections.has('team100') && (
        <div className={activeSection === 'team100' ? 'block' : 'hidden'}>
          <Team100Page />
        </div>
      )}
      {hasFeature('finance') && visitedSections.has('finance') && (
        <div className={activeSection === 'finance' ? 'block' : 'hidden'}>
          <FinancePage />
        </div>
      )}
      {hasFeature('vvip_guests') && visitedSections.has('vvip_guests') && (
        <div className={activeSection === 'vvip_guests' ? 'block' : 'hidden'}>
          <FreeSeatsPage initialTab="VVIP_GUEST" />
        </div>
      )}
      {hasFeature('tracking_links') && visitedSections.has('tracking_links') && (
        <div className={activeSection === 'tracking_links' ? 'block' : 'hidden'}>
          <TrackingLinksPage />
        </div>
      )}
      {hasFeature('promo_codes') && visitedSections.has('promo_codes') && (
        <div className={activeSection === 'promo_codes' ? 'block' : 'hidden'}>
          <PromoCodesPage />
        </div>
      )}
      {hasFeature('bio_links') && visitedSections.has('bio_links') && (
        <div className={activeSection === 'bio_links' ? 'block' : 'hidden'}>
          <BioLinksManagerPage />
        </div>
      )}
      {hasFeature('organizer_agreements') && visitedSections.has('organizer_agreements') && (
        <div className={activeSection === 'organizer_agreements' ? 'block' : 'hidden'}>
          <OrganizerAgreementsPage />
        </div>
      )}
      {hasFeature('influencers') && visitedSections.has('influencers') && (
        <div className={activeSection === 'influencers' ? 'block' : 'hidden'}>
          <InfluencersPage />
        </div>
      )}
      {hasFeature('storage') && visitedSections.has('storage') && (
        <div className={activeSection === 'storage' ? 'block' : 'hidden'}>
          <StoragePage />
        </div>
      )}
      {hasFeature('whatsapp') && visitedSections.has('whatsapp') && (
        <div className={activeSection === 'whatsapp' ? 'block' : 'hidden'}>
          <WhatsAppPage isSectionActive={activeSection === 'whatsapp'} />
        </div>
      )}
      {hasFeature('whatsapp_inbox') && visitedSections.has('whatsapp_inbox') && (
        <div className={activeSection === 'whatsapp_inbox' ? 'block' : 'hidden'}>
          <WhatsAppInboxPage isSectionActive={activeSection === 'whatsapp_inbox'} />
        </div>
      )}
      {hasFeature('whatsapp_broadcast') && visitedSections.has('whatsapp_broadcast') && (
        <div className={activeSection === 'whatsapp_broadcast' ? 'block' : 'hidden'}>
          <WhatsAppBroadcastPage />
        </div>
      )}
      {hasFeature('feedback') && visitedSections.has('feedback') && (
        <div className={activeSection === 'feedback' ? 'block' : 'hidden'}>
          <FeedbackDashboardPage />
        </div>
      )}
      {hasFeature('activities') && visitedSections.has('activities') && (
        <div className={activeSection === 'activities' ? 'block' : 'hidden'}>
          <ActivitiesManagementPage />
        </div>
      )}
      {hasFeature('event_cards') && visitedSections.has('event_cards') && (
        <div className={activeSection === 'event_cards' ? 'block' : 'hidden'}>
          <EventCardsManagerPage />
        </div>
      )}
      {hasFeature('settings') && visitedSections.has('settings') && (
        <div className={activeSection === 'settings' ? 'block' : 'hidden'}>
          <SettingsPage />
        </div>
      )}

      {/* Fallback when active section (or all modules) is turned OFF */}
      {!hasFeature(activeSection) && (
        <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-2 max-w-lg mx-auto my-8 shadow-xs">
          <p className="text-sm font-extrabold text-stone-900">
            This feature is currently disabled
          </p>
          <p className="text-xs text-stone-500">
            Super Administrator has turned this module OFF for your account. Contact Administrator to request access.
          </p>
        </div>
      )}

      {/* Export Modal (Admin/Super Admin only) */}
      {hasFeature('export_data') && (
        <BatchExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </AdminLayout>
  );
};

export const AdminApp: React.FC<AdminAppProps> = ({ initialSection, isStaffPortal = false }) => {
  return (
    <AdminProvider initialSection={initialSection} initialRole={isStaffPortal ? 'staff' : undefined}>
      <NormalAdminAppContent isStaffPortal={isStaffPortal} />
    </AdminProvider>
  );
};
