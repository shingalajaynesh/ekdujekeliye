'use client';

import React, { useState, useEffect } from 'react';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { AdminLogin } from './auth/AdminLogin';
import { AdminLayout } from '../../components/admin/layout/AdminLayout';
import { DashboardPage } from './dashboard/DashboardPage';
import { ScannerPage } from './scanner/ScannerPage';
import { EventsPage } from './events/EventsPage';
import { RegistrationsPage } from './registrations/RegistrationsPage';
import { WhatsAppPage } from './whatsapp/WhatsAppPage';
import { WhatsAppInboxPage } from './whatsapp/WhatsAppInboxPage';
import { VipPassesPage } from './vip-passes/VipPassesPage';
import { Team100Page } from './team100/Team100Page';
import { SettingsPage } from './settings/SettingsPage';
import { EventCardsManagerPage } from '../super-admin/event-cards/EventCardsManagerPage';
import { BatchExportModal } from './reports/BatchExportModal';
import { apiClient } from '../../services/apiClient';
import { QuickUnlockModal } from './auth/QuickUnlockModal';
import { FinancePage } from './finance/FinancePage';
import { FeedbackDashboardPage } from '../super-admin/feedback/FeedbackDashboardPage';
import { WhatsAppBroadcastPage } from '../super-admin/whatsapp/WhatsAppBroadcastPage';
import { ActivitiesManagementPage } from '../super-admin/activities/ActivitiesManagementPage';
import { FreeSeatsPage } from '../super-admin/free-seats/FreeSeatsPage';
import { BookOrdersPage } from './book-orders/BookOrdersPage';
import { AdminSection } from '../../types';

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
      {visitedSections.has('dashboard') && (
        <div className={activeSection === 'dashboard' ? 'block' : 'hidden'}>
          <DashboardPage />
        </div>
      )}
      {/* Scanner accesses device hardware camera; mount strictly when active to release camera stream on tab switch */}
      {activeSection === 'scanner' && <ScannerPage />}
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
      {visitedSections.has('vip_passes') && (
        <div className={activeSection === 'vip_passes' ? 'block' : 'hidden'}>
          <VipPassesPage />
        </div>
      )}
      {visitedSections.has('free_seats') && (
        <div className={activeSection === 'free_seats' ? 'block' : 'hidden'}>
          <FreeSeatsPage readOnly={role !== 'superadmin'} />
        </div>
      )}
      {visitedSections.has('book_orders') && (
        <div className={activeSection === 'book_orders' ? 'block' : 'hidden'}>
          <BookOrdersPage />
        </div>
      )}
      {visitedSections.has('team100') && (
        <div className={activeSection === 'team100' ? 'block' : 'hidden'}>
          <Team100Page />
        </div>
      )}
      {role === 'superadmin' && visitedSections.has('finance') && (
        <div className={activeSection === 'finance' ? 'block' : 'hidden'}>
          <FinancePage />
        </div>
      )}
      {visitedSections.has('whatsapp') && (
        <div className={activeSection === 'whatsapp' ? 'block' : 'hidden'}>
          <WhatsAppPage />
        </div>
      )}
      {visitedSections.has('whatsapp_inbox') && (
        <div className={activeSection === 'whatsapp_inbox' ? 'block' : 'hidden'}>
          <WhatsAppInboxPage />
        </div>
      )}
      {visitedSections.has('whatsapp_broadcast') && (
        <div className={activeSection === 'whatsapp_broadcast' ? 'block' : 'hidden'}>
          <WhatsAppBroadcastPage />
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
      {visitedSections.has('event_cards') && (
        <div className={activeSection === 'event_cards' ? 'block' : 'hidden'}>
          <EventCardsManagerPage />
        </div>
      )}
      {visitedSections.has('settings') && (
        <div className={activeSection === 'settings' ? 'block' : 'hidden'}>
          <SettingsPage />
        </div>
      )}

      {/* Export Modal (Admin/Super Admin only) */}
      {role !== 'staff' && (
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
