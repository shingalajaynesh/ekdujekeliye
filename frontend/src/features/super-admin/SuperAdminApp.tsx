'use client';

import React, { useState, useEffect } from 'react';
import { AdminProvider, useAdmin } from '../admin/context/AdminContext';
import { AdminLogin } from '../admin/auth/AdminLogin';
import { AdminLayout } from '../../components/admin/layout/AdminLayout';
import { SuperAdminDashboard } from './dashboard/SuperAdminDashboard';
import { ScannerPage } from '../admin/scanner/ScannerPage';
import { EventsPage } from '../admin/events/EventsPage';
import { RegistrationsPage } from '../admin/registrations/RegistrationsPage';
import { VipPassesPage } from '../admin/vip-passes/VipPassesPage';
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
    refreshPrograms
  } = useAdmin();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [lockedUser, setLockedUser] = useState<any>(null);

  useEffect(() => {
    const checkSavedSession = async () => {
      // 1. Check for modern 21-day JWT session token (edkl_staff_token)
      const savedToken = typeof window !== 'undefined'
        ? (localStorage.getItem('edkl_staff_token') || sessionStorage.getItem('edkl_staff_token'))
        : null;

      if (savedToken) {
        try {
          const res = await apiClient<{ authenticated: boolean; user?: any }>('/api/auth/me', {
            headers: { Authorization: `Bearer ${savedToken}` },
            skipCache: true
          });
          if (res.authenticated && res.user) {
            const cleanPhone = String(res.user.phone || res.user.identifier || '').replace(/\D/g, '').slice(-10);
            const isAuthorizedSuper = (res.user.role === 'SUPER_ADMIN' && cleanPhone === '8320594829') || res.user.identifier === 'admin';

            if (isAuthorizedSuper) {
              setPassword(savedToken);
              setRole('superadmin');
              setIsAuthenticated(true);
              setLockedUser(res.user);

              // Check 24-hour fast lock window
              const nowSeconds = Math.floor(Date.now() / 1000);
              if (res.user.unlockedUntil && res.user.unlockedUntil < nowSeconds) {
                setIsLocked(true);
              } else {
                setIsLocked(false);
              }

              if (typeof window !== 'undefined') {
                if (res.user.phone) localStorage.setItem('edkl_staff_phone', res.user.phone);
                if (res.user.name) localStorage.setItem('edkl_staff_name', res.user.name);
                if (res.user.role) localStorage.setItem('edkl_staff_role', res.user.role);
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
        ? (sessionStorage.getItem('superAdminPassword') || sessionStorage.getItem('adminPassword') || localStorage.getItem('adminPassword'))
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
            sessionStorage.setItem('superAdminPassword', savedPass);
            sessionStorage.setItem('superAdminRole', 'superadmin');
            sessionStorage.setItem('adminPassword', savedPass);
            sessionStorage.setItem('adminRole', 'superadmin');
          } else {
            setIsAuthenticated(false);
          }
        } catch (_) {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('superAdminPassword');
            sessionStorage.removeItem('superAdminRole');
            sessionStorage.removeItem('adminPassword');
            sessionStorage.removeItem('adminRole');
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
      localStorage.setItem('edkl_staff_token', updatedToken);
      sessionStorage.setItem('edkl_staff_token', updatedToken);
      if (user?.phone) localStorage.setItem('edkl_staff_phone', user.phone);
      if (user?.name) localStorage.setItem('edkl_staff_name', user.name);
      if (user?.role) localStorage.setItem('edkl_staff_role', user.role);
    }
    setIsLocked(false);
    setLockedUser(user);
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
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center gap-3 text-slate-800 text-xs font-bold">
        <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin" />
        <span>Initializing Super Admin Command Center...</span>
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

  // Strict Super Admin Access Guard: only 8320594829 or master password can access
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
            Super Administrator privileges are strictly reserved for <strong>+91 8320594829</strong>. Your account is authorized for event operations.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
            <a
              href="/1908/admin"
              className="w-full sm:w-auto px-4 py-2.5 bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white font-bold text-xs rounded-xl shadow-md transition-all"
            >
              Event Operations (/1908/admin)
            </a>
            <a
              href="/1908/staff"
              className="w-full sm:w-auto px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all"
            >
              Gate Check-In (/1908/staff)
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AdminLayout isSuperAdmin={true}>
      {/* Super Admin Privileged Views */}
      {activeSection === 'dashboard' && <SuperAdminDashboard />}
      {activeSection === 'scanner' && <ScannerPage />}
      {activeSection === 'programs' && <EventsPage />}
      {activeSection === 'registrations' && <RegistrationsPage />}
      {activeSection === 'staff' && <StaffManagementPage />}
      {activeSection === 'vip_passes' && <VipPassesPage />}
      {activeSection === 'finance' && <FinancePage />}
      {activeSection === 'promo_codes' && <PromoCodesPage />}
      {activeSection === 'feedback' && <FeedbackDashboardPage />}
      {activeSection === 'activities' && <ActivitiesManagementPage />}
      {activeSection === 'influencers' && <InfluencersPage />}
      {activeSection === 'bio_links' && <BioLinksManagerPage />}
      {activeSection === 'event_cards' && <EventCardsManagerPage />}
      {activeSection === 'storage' && <StoragePage />}
      {activeSection === 'whatsapp' && <WhatsAppPage />}
      {activeSection === 'whatsapp_inbox' && <WhatsAppInboxPage />}
      {activeSection === 'whatsapp_broadcast' && <WhatsAppBroadcastPage />}
      {activeSection === 'settings' && <SettingsPage />}
      {activeSection === 'resources' && <ResourcesPage />}
      {activeSection === 'integrations' && <IntegrationsPage />}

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
