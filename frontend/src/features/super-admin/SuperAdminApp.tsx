'use client';

import React, { useState, useEffect } from 'react';
import { AdminProvider, useAdmin } from '../admin/context/AdminContext';
import { AdminLogin } from '../admin/auth/AdminLogin';
import { AdminLayout } from '../../components/admin/layout/AdminLayout';
import { SuperAdminDashboard } from './dashboard/SuperAdminDashboard';
import { ScannerManagementPage } from './scanner/ScannerManagementPage';
import { EventsPage } from '../admin/events/EventsPage';
import { RegistrationsPage } from '../admin/registrations/RegistrationsPage';
import { VipPassesPage } from '../admin/vip-passes/VipPassesPage';
import { Team100Page } from '../admin/team100/Team100Page';
import { TrackingLinksPage } from '../admin/tracking-links/TrackingLinksPage';
import { FinancePage } from '../admin/finance/FinancePage';
import { WhatsAppPage } from '../admin/whatsapp/WhatsAppPage';
import { WhatsAppInboxPage } from '../admin/whatsapp/WhatsAppInboxPage';
import { WhatsAppBroadcastPage } from './whatsapp/WhatsAppBroadcastPage';
import { SettingsPage } from '../admin/settings/SettingsPage';
import { ResourcesPage } from '../admin/resources/ResourcesPage';
import { IntegrationsPage } from '../admin/integrations/IntegrationsPage';
import { StoragePage } from './storage/StoragePage';
import { FeedbackDashboardPage } from './feedback/FeedbackDashboardPage';
import { StaffManagementPage } from './staff/StaffManagementPage';
import { PromoCodesPage } from './promo-codes/PromoCodesPage';
import { ActivitiesManagementPage } from './activities/ActivitiesManagementPage';
import { InfluencersPage } from './influencers/InfluencersPage';
import { BioLinksManagerPage } from './bio-links/BioLinksManagerPage';
import { EventCardsManagerPage } from './event-cards/EventCardsManagerPage';
import { OrganizerAgreementsPage } from './organizer-agreements/OrganizerAgreementsPage';
import { FreeSeatsPage } from './free-seats/FreeSeatsPage';
import { BookOrdersPage } from '../admin/book-orders/BookOrdersPage';
import { CityLeadsAdminPage } from '../admin/city-leads/CityLeadsAdminPage';
import { BatchExportModal } from '../admin/reports/BatchExportModal';
import { settingsApi } from '../../services/admin/settingsApi';
import { apiClient } from '../../services/apiClient';
import { QuickUnlockModal } from '../admin/auth/QuickUnlockModal';
import toast from 'react-hot-toast';

const SuperAdminAppContent = () => {
  const {
    isAuthenticated,
    setIsAuthenticated,
    setPassword,
    role,
    setRole,
    activeSection,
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
      // 1. Check for dedicated Krishna session token (edkl_krishna_token)
      const savedToken = typeof window !== 'undefined'
        ? (localStorage.getItem('edkl_krishna_token') || sessionStorage.getItem('edkl_krishna_token') || localStorage.getItem('edkl_superadmin_token') || sessionStorage.getItem('edkl_superadmin_token'))
        : null;

      if (savedToken) {
        try {
          const res = await apiClient<{ authenticated: boolean; user?: any }>('/api/auth/me', {
            headers: { Authorization: `Bearer ${savedToken}` },
            skipCache: true
          });
          if (res.authenticated && res.user) {
            const cleanPhone = String(res.user.phone || '').replace(/\D/g, '').slice(-10);
            const cleanEmail = String(res.user.email || res.user.identifier || '').trim().toLowerCase();
            const superAdminEmails = [
              'shingala.jaynesh@gmail.com',
              'ekdujekeliyeprogram@gmail.com',
              'programekdujekeliye@gmail.com',
              'privacy.ekdujekeliye@gmail.com'
            ];
            const isAuthorizedSuper = res.user.role === 'SUPER_ADMIN' && (
              cleanPhone === '8320594829' ||
              superAdminEmails.includes(cleanEmail) ||
              res.user.identifier === 'admin'
            );

            if (isAuthorizedSuper) {
              setPassword(savedToken);
              setRole('superadmin');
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
                localStorage.setItem('edkl_krishna_token', savedToken);
                sessionStorage.setItem('edkl_krishna_token', savedToken);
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
                localStorage.setItem('edkl_current_user', JSON.stringify(res.user));
                sessionStorage.setItem('edkl_current_user', JSON.stringify(res.user));
              }

              setCheckingAuth(false);
              return;
            }
          }
        } catch {
          // Token invalid/expired - continue to password check
        }
      }

      // 2. Legacy / Master password fallback
      const savedPass = typeof window !== 'undefined'
        ? (sessionStorage.getItem('krishnaPassword') || sessionStorage.getItem('superAdminPassword') || sessionStorage.getItem('adminPassword') || localStorage.getItem('adminPassword'))
        : null;
      if (savedPass) {
        try {
          const res = await apiClient<{ role: 'superadmin' | 'admin' | 'staff'; authenticated: boolean }>(
            '/api/auth/verify',
            { authPassword: savedPass, skipCache: true }
          );
          if (res.authenticated && res.role === 'superadmin') {
            setPassword(savedPass);
            setRole('superadmin');
            setIsAuthenticated(true);
            setCurrentUser(null);
            if (typeof window !== 'undefined') {
              localStorage.removeItem('edkl_karna_phone');
              localStorage.removeItem('edkl_karna_name');
              localStorage.removeItem('edkl_staff_phone');
              localStorage.removeItem('edkl_staff_name');
              localStorage.removeItem('edkl_current_user');
              sessionStorage.removeItem('edkl_current_user');
            }
            sessionStorage.setItem('krishnaPassword', savedPass);
            sessionStorage.setItem('krishnaRole', 'superadmin');
            sessionStorage.setItem('superAdminPassword', savedPass);
            sessionStorage.setItem('superAdminRole', 'superadmin');
            sessionStorage.setItem('adminPassword', savedPass);
            sessionStorage.setItem('adminRole', 'superadmin');
          } else {
            setIsAuthenticated(false);
          }
        } catch (_) {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('krishnaPassword');
            sessionStorage.removeItem('krishnaRole');
            sessionStorage.removeItem('superAdminPassword');
            sessionStorage.removeItem('superAdminRole');
            sessionStorage.removeItem('adminPassword');
            sessionStorage.removeItem('adminRole');
            localStorage.removeItem('krishnaPassword');
            localStorage.removeItem('krishnaRole');
            localStorage.removeItem('superAdminPassword');
            localStorage.removeItem('superAdminRole');
            localStorage.removeItem('adminPassword');
            localStorage.removeItem('adminRole');
          }
        }
      }
      setCheckingAuth(false);
    };

    checkSavedSession();
  }, [setIsAuthenticated, setPassword, setRole]);

  const handleFastUnlock = (updatedToken: string, user: any) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('edkl_krishna_token', updatedToken);
      sessionStorage.setItem('edkl_krishna_token', updatedToken);
      localStorage.setItem('edkl_superadmin_token', updatedToken);
      sessionStorage.setItem('edkl_superadmin_token', updatedToken);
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
    if (user) {
      setCurrentUser(user);
    }
    setIsAuthenticated(true);
    refreshPrograms();
  };

  const handleClearAllData = async () => {
    if (!confirm('DANGER: Are you sure you want to completely wipe all submissions? This cannot be undone.')) {
      return;
    }
    const confirmText = prompt('Type DELETE to confirm complete database clear:');
    if (confirmText !== 'DELETE') {
      toast('Action cancelled.', { icon: 'ℹ️' });
    } else {
      try {
        await settingsApi.clearAllData();
        toast.success('All submissions data cleared successfully.');
        window.location.reload();
      } catch (err: any) {
        toast.error(err.message || 'Failed to clear data.');
      }
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center gap-3 text-slate-800 text-xs font-bold" suppressHydrationWarning>
        <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin" />
        <span suppressHydrationWarning>Initializing Krishna Command Center...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AdminLogin isSuperAdmin={true} />;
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

  // Strict Krishna Access Guard: only 8320594829 or master password can access
  const isSuperPhone = !lockedUser?.phone || String(lockedUser.phone).replace(/\D/g, '').slice(-10) === '8320594829';
  if (role !== 'superadmin' || !isSuperPhone) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="p-6 bg-white border border-rose-200 text-slate-800 rounded-3xl max-w-md shadow-xl space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto text-xl font-bold">
            !
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">Access Denied</h2>
          <p className="text-xs text-slate-600 font-medium leading-relaxed">
            Krishna privileges are strictly reserved for <strong>+91 8320594829</strong>. Your account is authorized for event operations.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
            <a
              href="/0703/vidura"
              className="w-full sm:w-auto px-4 py-2.5 bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white font-bold text-xs rounded-xl shadow-md transition-all"
            >
              Vidura Operations (/0703/vidura)
            </a>
            <a
              href="/0703/karna"
              className="w-full sm:w-auto px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all"
            >
              Karna Check-In (/0703/karna)
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AdminLayout isSuperAdmin={true}>
      {/* Super Admin Privileged Views - Kept alive once visited for 0ms instant tab switching */}
      {visitedSections.has('dashboard') && (
        <div className={activeSection === 'dashboard' ? 'block' : 'hidden'}>
          <SuperAdminDashboard />
        </div>
      )}
      {/* Garuda Scanner Fleet Management Hub */}
      {activeSection === 'scanner' && <ScannerManagementPage />}
      {visitedSections.has('programs') && (
        <div className={activeSection === 'programs' ? 'block' : 'hidden'}>
          <EventsPage />
        </div>
      )}
      {visitedSections.has('registrations') && (
        <div className={activeSection === 'registrations' ? 'block' : 'hidden'}>
          <RegistrationsPage />
        </div>
      )}
      {visitedSections.has('staff') && (
        <div className={activeSection === 'staff' ? 'block' : 'hidden'}>
          <StaffManagementPage />
        </div>
      )}
      {visitedSections.has('vip_passes') && (
        <div className={activeSection === 'vip_passes' ? 'block' : 'hidden'}>
          <VipPassesPage />
        </div>
      )}
      {visitedSections.has('team100') && (
        <div className={activeSection === 'team100' ? 'block' : 'hidden'}>
          <Team100Page />
        </div>
      )}
      {visitedSections.has('tracking_links') && (
        <div className={activeSection === 'tracking_links' ? 'block' : 'hidden'}>
          <TrackingLinksPage />
        </div>
      )}
      {visitedSections.has('free_seats') && (
        <div className={activeSection === 'free_seats' ? 'block' : 'hidden'}>
          <FreeSeatsPage />
        </div>
      )}
      {visitedSections.has('book_orders') && (
        <div className={activeSection === 'book_orders' ? 'block' : 'hidden'}>
          <BookOrdersPage />
        </div>
      )}
      {visitedSections.has('city_leads') && (
        <div className={activeSection === 'city_leads' ? 'block' : 'hidden'}>
          <CityLeadsAdminPage />
        </div>
      )}
      {visitedSections.has('vvip_guests') && (
        <div className={activeSection === 'vvip_guests' ? 'block' : 'hidden'}>
          <FreeSeatsPage initialTab="VVIP_GUEST" />
        </div>
      )}
      {visitedSections.has('finance') && (
        <div className={activeSection === 'finance' ? 'block' : 'hidden'}>
          <FinancePage />
        </div>
      )}
      {visitedSections.has('promo_codes') && (
        <div className={activeSection === 'promo_codes' ? 'block' : 'hidden'}>
          <PromoCodesPage />
        </div>
      )}
      {visitedSections.has('feedback') && (
        <div className={activeSection === 'feedback' ? 'block' : 'hidden'}>
          <FeedbackDashboardPage />
        </div>
      )}
      {visitedSections.has('activities') && (
        <div className={activeSection === 'activities' ? 'block' : 'hidden'}>
          <ActivitiesManagementPage />
        </div>
      )}
      {visitedSections.has('influencers') && (
        <div className={activeSection === 'influencers' ? 'block' : 'hidden'}>
          <InfluencersPage />
        </div>
      )}
      {visitedSections.has('bio_links') && (
        <div className={activeSection === 'bio_links' ? 'block' : 'hidden'}>
          <BioLinksManagerPage />
        </div>
      )}
      {visitedSections.has('event_cards') && (
        <div className={activeSection === 'event_cards' ? 'block' : 'hidden'}>
          <EventCardsManagerPage />
        </div>
      )}
      {visitedSections.has('organizer_agreements') && (
        <div className={activeSection === 'organizer_agreements' ? 'block' : 'hidden'}>
          <OrganizerAgreementsPage />
        </div>
      )}
      {visitedSections.has('storage') && (
        <div className={activeSection === 'storage' ? 'block' : 'hidden'}>
          <StoragePage />
        </div>
      )}
      {visitedSections.has('whatsapp') && (
        <div className={activeSection === 'whatsapp' ? 'block' : 'hidden'}>
          <WhatsAppPage isSectionActive={activeSection === 'whatsapp'} />
        </div>
      )}
      {visitedSections.has('whatsapp_inbox') && (
        <div className={activeSection === 'whatsapp_inbox' ? 'block' : 'hidden'}>
          <WhatsAppInboxPage isSectionActive={activeSection === 'whatsapp_inbox'} />
        </div>
      )}
      {visitedSections.has('whatsapp_broadcast') && (
        <div className={activeSection === 'whatsapp_broadcast' ? 'block' : 'hidden'}>
          <WhatsAppBroadcastPage />
        </div>
      )}
      {visitedSections.has('settings') && (
        <div className={activeSection === 'settings' ? 'block' : 'hidden'}>
          <SettingsPage />
        </div>
      )}
      {visitedSections.has('resources') && (
        <div className={activeSection === 'resources' ? 'block' : 'hidden'}>
          <ResourcesPage />
        </div>
      )}
      {visitedSections.has('integrations') && (
        <div className={activeSection === 'integrations' ? 'block' : 'hidden'}>
          <IntegrationsPage />
        </div>
      )}

      {/* Global Batch Export Modal */}
      <BatchExportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
      />
    </AdminLayout>
  );
};

export const SuperAdminApp = () => {
  return (
    <AdminProvider initialRole="superadmin">
      <SuperAdminAppContent />
    </AdminProvider>
  );
};
