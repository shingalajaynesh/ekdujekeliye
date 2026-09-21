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
import { SettingsPage } from './settings/SettingsPage';
import { BatchExportModal } from './reports/BatchExportModal';
import { apiClient } from '../../services/apiClient';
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
    activeSection
  } = useAdmin();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [showExportModal, setShowExportModal] = useState(false);

  useEffect(() => {
    const checkSavedSession = async () => {
      const storageKey = isStaffPortal ? 'staffPassword' : 'adminPassword';
      const roleKey = isStaffPortal ? 'staffRole' : 'adminRole';
      const savedPass = typeof window !== 'undefined'
        ? (sessionStorage.getItem(storageKey) || localStorage.getItem(storageKey))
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
            sessionStorage.setItem(storageKey, savedPass);
            sessionStorage.setItem(roleKey, effectiveRole);
          }
        } catch {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem(storageKey);
            sessionStorage.removeItem(roleKey);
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

  return (
    <AdminLayout isSuperAdmin={false}>
      {/* Normal Admin Operational Views Only */}
      {activeSection === 'dashboard' && <DashboardPage />}
      {activeSection === 'scanner' && <ScannerPage />}
      {activeSection === 'programs' && <EventsPage />}
      {activeSection === 'registrations' && <RegistrationsPage />}
      {activeSection === 'vip_passes' && <VipPassesPage />}
      {activeSection === 'whatsapp' && <WhatsAppPage />}
      {activeSection === 'whatsapp_inbox' && <WhatsAppInboxPage />}
      {activeSection === 'settings' && <SettingsPage />}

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
