'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { mvApi } from '@/services/mvApi';
import type { MvSettings, MvUser } from '@/types/mv';

interface AuthContextValue {
  user: MvUser | null;
  settings: MvSettings | null;
  loading: boolean;
  error: string | null;
  refreshAll: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  logout: () => Promise<void>;
  canCreateBookings: boolean;
  canDeleteBookings: boolean;
  canSeeFinanceSummary: boolean;
  canSeeFinancialAmounts: boolean;
  canAddPayments: boolean;
  canDeletePayments: boolean;
  canViewInvoices: boolean;
  canCreateInvoices: boolean;
  canManageSettings: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<MvUser | null>(null);
  const [settings, setSettings] = useState<MvSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await mvApi.getSettings();
      setSettings(res.data);
    } catch {
      // Ignore secondary settings error if session dropped
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meRes, settingsRes] = await Promise.all([
        mvApi.me(),
        mvApi.getSettings()
      ]);
      setUser(meRes.data.user);
      setSettings(settingsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace session');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
    const onUnauthorized = () => {
      setUser(null);
      router.replace('/login');
    };
    window.addEventListener('mv:unauthorized', onUnauthorized);
    return () => window.removeEventListener('mv:unauthorized', onUnauthorized);
  }, [refreshAll, router]);

  const logout = useCallback(async () => {
    try {
      await mvApi.logout();
    } finally {
      setUser(null);
      setSettings(null);
      router.replace('/login');
    }
  }, [router]);

  const role = user?.role;

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        loading,
        error,
        refreshAll,
        refreshSettings,
        logout,
        canCreateBookings: role === 'OWNER' || role === 'BOOKING_OPS',
        canDeleteBookings: role === 'OWNER',
        canSeeFinanceSummary: role === 'OWNER' || role === 'ACCOUNTS',
        canSeeFinancialAmounts: Boolean(role && role !== 'MEDIA_DESIGN'),
        canAddPayments: role === 'OWNER' || role === 'BOOKING_OPS' || role === 'ACCOUNTS',
        canDeletePayments: role === 'OWNER' || role === 'ACCOUNTS',
        canViewInvoices: role === 'OWNER' || role === 'ACCOUNTS' || role === 'BOOKING_OPS',
        canCreateInvoices: role === 'OWNER' || role === 'ACCOUNTS',
        canManageSettings: role === 'OWNER'
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
