'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AdminRole, AdminSection, Program } from '../../../types';
import { eventsApi } from '../../../services/admin/eventsApi';
import { authApi } from '../../../services/authApi';
import { apiClient, clearApiClientCache } from '../../../services/apiClient';
import { parseDateToISO } from '../../../utils/dateFormat';
import { safeLocalStorage, safeSessionStorage } from '../../../utils/safeStorage';
import toast from 'react-hot-toast';

interface AdminContextType {
  isAuthenticated: boolean;
  setIsAuthenticated: (val: boolean) => void;
  password: string;
  setPassword: (val: string) => void;
  role: AdminRole;
  setRole: (role: AdminRole) => void;
  activeSection: AdminSection;
  setActiveSection: (sec: AdminSection) => void;
  selectedProgramId: string;
  setSelectedProgramId: (id: string) => void;
  programs: Program[];
  refreshPrograms: () => Promise<void>;
  loadingPrograms: boolean;
  logout: () => void;
  currentUser?: any;
  setCurrentUser: (user: any) => void;
  featureCatalog: any[];
  globalFeatureFlags: Record<string, boolean>;
  isScopedToSelectedEvents: boolean;
  hasFeature: (featureKey: string) => boolean;
}

const AdminContext = createContext<AdminContextType | null>(null);

/**
 * Computes India Standard Time date in YYYY-MM-DD format
 */
export const getIndiaTodayString = (): string => {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
};

/**
 * Computes the primary default upcoming event based on strict business hierarchy:
 * 1. Nearest future dated event (date >= today in Asia/Kolkata, sorted date ASC, time ASC)
 * 2. Date TBA active operational event
 * 3. Most recent non-archived event
 * 4. Fallback: first event or null
 */
export const computeDefaultUpcomingEvent = (
  programs: Program[],
  allowedEventIds?: string[]
): Program | null => {
  let eligible = programs.filter(
    (p) => p.status !== 'archived' && p.status !== 'cancelled'
  );

  // Normal Admin assigned events constraint
  if (allowedEventIds && allowedEventIds.length > 0) {
    eligible = eligible.filter((p) => allowedEventIds.includes(p.id));
  }

  if (eligible.length === 0) return null;

  const todayStr = getIndiaTodayString();
  const operationalStatuses = new Set(['upcoming', 'few_seats', 'housefull', 'registration_open', 'published']);

  // 1. Future dated operational events
  const futureDated = eligible
    .filter(
      (p) =>
        Boolean(p.status && operationalStatuses.has(p.status)) &&
        p.date &&
        p.date !== 'TBD' &&
        p.status !== 'date_tba' &&
        p.isDateFinal !== false &&
        parseDateToISO(p.date) >= todayStr
    )
    .sort((a, b) => {
      const isoA = parseDateToISO(a.date) || '';
      const isoB = parseDateToISO(b.date) || '';
      const dateCmp = isoA.localeCompare(isoB);
      if (dateCmp !== 0) return dateCmp;
      return (a.time || '').localeCompare(b.time || '');
    });

  if (futureDated.length > 0) {
    return futureDated[0];
  }

  // 2. Date TBA operational event
  const tbaEvent = eligible.find(
    (p) =>
      Boolean(p.status && operationalStatuses.has(p.status)) &&
      (p.date === 'TBD' || p.status === 'date_tba' || p.isDateFinal === false)
  );

  if (tbaEvent) {
    return tbaEvent;
  }

  // 3. Most recent non-archived event
  const sortedRecent = [...eligible].sort((a, b) => {
    const isoA = parseDateToISO(a.date) || '';
    const isoB = parseDateToISO(b.date) || '';
    return isoB.localeCompare(isoA);
  });

  return sortedRecent[0] || null;
};

function parseSectionFromUrl(): AdminSection | null {
  if (typeof window === 'undefined') return null;
  const urlParams = new URLSearchParams(window.location.search);
  const secParam = (urlParams.get('section') || urlParams.get('tab') || '').toLowerCase().trim();
  if (!secParam) return null;
  if (secParam === 'vip' || secParam === 'vip_passes' || secParam === 'vip-passes') return 'vip_passes';
  if (secParam === 'free_seats' || secParam === 'free-seats' || secParam === 'freeseats') return 'free_seats';
  if (secParam === 'vvip_guests' || secParam === 'vvip-guests' || secParam === 'vvip') return 'vvip_guests';
  if (secParam === 'book_orders' || secParam === 'book-orders' || secParam === 'books') return 'book_orders';
  if (secParam === 'city_leads' || secParam === 'city-leads' || secParam === 'leads' || secParam === 'request-show') return 'city_leads';
  if (secParam === 'tracking_links' || secParam === 'tracking-links') return 'tracking_links';
  if (secParam === 'organizer_agreements' || secParam === 'agreements') return 'organizer_agreements';
  if (secParam === 'team100' || secParam === 'team-100' || secParam === 'scoreboard') return 'team100';
  if (secParam === 'registrations') return 'registrations';
  if (secParam === 'programs' || secParam === 'events') return 'programs';
  if (secParam === 'scanner') return 'scanner';
  if (secParam === 'whatsapp') return 'whatsapp';
  if (secParam === 'whatsapp_inbox' || secParam === 'inbox') return 'whatsapp_inbox';
  if (secParam === 'whatsapp_broadcast' || secParam === 'broadcast') return 'whatsapp_broadcast';
  if (secParam === 'event_cards' || secParam === 'event-cards' || secParam === 'eventcards') return 'event_cards';
  if (secParam === 'bio_links' || secParam === 'bio-links') return 'bio_links';
  if (secParam === 'settings') return 'settings';
  if (secParam === 'storage' || secParam === 'archive' || secParam === 'vault') return 'storage';
  if (secParam === 'finance' || secParam === 'revenue') return 'finance';
  if (secParam === 'staff' || secParam === 'users') return 'staff';
  if (secParam === 'promo_codes' || secParam === 'promos' || secParam === 'promo-codes') return 'promo_codes';
  if (secParam === 'feedback' || secParam === 'reviews') return 'feedback';
  if (secParam === 'activities') return 'activities';
  if (secParam === 'influencers') return 'influencers';
  if (secParam === 'resources') return 'resources';
  if (secParam === 'integrations') return 'integrations';
  if (secParam === 'dashboard') return 'dashboard';
  return null;
}

function resolveActivePortal(initialRole?: AdminRole): 'krishna' | 'karna' | 'vidura' {
  if (typeof window !== 'undefined') {
    const p = window.location.pathname || '';
    if (p.includes('/1177/krishna')) return 'krishna';
    if (p.includes('/0703/karna') || p.includes('/staff')) return 'karna';
    if (p.includes('/0703/vidura') || p.includes('/admin')) return 'vidura';
  }
  if (initialRole === 'superadmin') return 'krishna';
  if (initialRole === 'staff') return 'karna';
  return 'vidura';
}

function getPortalToken(portal: 'krishna' | 'karna' | 'vidura'): string | null {
  const candidates =
    portal === 'krishna'
      ? ['edkl_krishna_token', 'edkl_superadmin_token']
      : portal === 'karna'
      ? ['edkl_karna_token', 'edkl_staff_token']
      : ['edkl_vidura_token', 'edkl_admin_token'];

  for (const key of candidates) {
    const val = safeLocalStorage.getItem(key) || safeSessionStorage.getItem(key);
    if (val && val.includes('.')) {
      return val;
    }
  }
  return null;
}

export const AdminProvider = ({
  children,
  initialSection,
  initialRole
}: {
  children: React.ReactNode;
  initialSection?: AdminSection;
  initialRole?: AdminRole;
}) => {
  const activePortal = resolveActivePortal(initialRole);
  const currentUserStorageKey = `edkl_current_user_${activePortal}`;

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [featureCatalog, setFeatureCatalog] = useState<any[]>([]);
  const [globalFeatureFlags, setGlobalFeatureFlags] = useState<Record<string, boolean>>({});
  const [currentUser, setCurrentUserState] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      const saved =
        safeLocalStorage.getItem(currentUserStorageKey) ||
        safeSessionStorage.getItem(currentUserStorageKey);
      if (saved) {
        try { return JSON.parse(saved); } catch {}
      }
    }
    return null;
  });

  const setCurrentUser = useCallback((user: any) => {
    // Keep the same object when /api/auth/me returns an identical user. A new object here
    // re-creates refreshPrograms, which re-runs the sync effect, which calls /api/auth/me
    // again: a request loop of /auth/me + /events/summary several times a second.
    setCurrentUserState((prev: any) =>
      prev && user && JSON.stringify(prev) === JSON.stringify(user) ? prev : user
    );
    if (typeof window !== 'undefined') {
      if (user) {
        safeLocalStorage.setItem(currentUserStorageKey, JSON.stringify(user));
        safeSessionStorage.setItem(currentUserStorageKey, JSON.stringify(user));
      } else {
        safeLocalStorage.removeItem(currentUserStorageKey);
        safeSessionStorage.removeItem(currentUserStorageKey);
      }
    }
  }, [currentUserStorageKey]);

  const [password, setPassword] = useState<string>('');
  const [role, setRole] = useState<AdminRole>(() => {
    if (initialRole) return initialRole;
    if (typeof window !== 'undefined') {
      const savedRole = sessionStorage.getItem('adminRole') || localStorage.getItem('adminRole');
      if (savedRole === 'superadmin' || savedRole === 'admin' || savedRole === 'staff') {
        return savedRole;
      }
    }
    return 'admin';
  });

  const isScopedToSelectedEvents = React.useMemo(() => {
    if (role === 'superadmin' || role === 'guest') return false;
    if (!currentUser) return role === 'staff';
    if (currentUser.eventAccessMode === 'ALL') return false;
    if (currentUser.eventAccessMode === 'SELECTED') {
      return !Array.isArray(currentUser.assignedEvents) || !currentUser.assignedEvents.includes('all');
    }
    if (Array.isArray(currentUser.assignedEvents) && currentUser.assignedEvents.length > 0) {
      return !currentUser.assignedEvents.includes('all');
    }
    return false;
  }, [role, currentUser]);

  const hasFeature = useCallback(
    (featureKey: string): boolean => {
      if (!featureKey) return true;
      if (role === 'superadmin') return true;
      if (globalFeatureFlags && globalFeatureFlags[featureKey] === false) return false;

      const effective = currentUser?.effectiveFeatures || currentUser?.features || null;
      if (effective) {
        return effective[featureKey] === true;
      }

      // Safe defaults while /api/auth/me hydrates
      if (role === 'staff') {
        return ['registrations', 'scanner', 'dashboard'].includes(featureKey);
      }
      if (role === 'admin') {
        return [
          'dashboard',
          'programs',
          'registrations',
          'scanner',
          'book_orders',
          'city_leads',
          'team100',
          'event_cards',
          'export_data',
          'send_pass',
          'registrations_edit',
          'registrations_approve'
        ].includes(featureKey);
      }
      return false;
    },
    [role, currentUser, globalFeatureFlags]
  );
  const [activeSection, setActiveSectionState] = useState<AdminSection>(() => {
    const fromUrl = parseSectionFromUrl();
    if (fromUrl) return fromUrl;
    if (initialSection) return initialSection;
    return 'dashboard';
  });

  const setActiveSection = useCallback((sec: AdminSection) => {
    setActiveSectionState(sec);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', sec);
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  useEffect(() => {
    const handleUrlSync = () => {
      const parsed = parseSectionFromUrl();
      if (parsed) {
        setActiveSectionState(parsed);
      }
    };
    handleUrlSync();
    window.addEventListener('popstate', handleUrlSync);
    return () => window.removeEventListener('popstate', handleUrlSync);
  }, []);
  const [selectedProgramId, setSelectedProgramIdState] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('admin_selected_program_id');
      if (saved) return saved;
    }
    return '';
  });
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loadingPrograms, setLoadingPrograms] = useState<boolean>(true);
  const isFetchingRef = React.useRef(false);
  const lastFetchedAtRef = React.useRef(0);

  const setSelectedProgramId = (id: string) => {
    setSelectedProgramIdState(id);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('admin_selected_program_id', id);
    }
  };

  const refreshPrograms = useCallback(async () => {
    if (!isAuthenticated) {
      setLoadingPrograms(false);
      return;
    }
    if (isFetchingRef.current) return;
    try {
      isFetchingRef.current = true;
      lastFetchedAtRef.current = Date.now();
      setLoadingPrograms(true);
      const data = await eventsApi.getEventsSummary();
      const rawList = data || [];
      const uniqueMap = new Map<string, Program>();
      const seenIdentifiers = new Set<string>();
      for (const item of rawList) {
        const idKey = String(item.id || '').trim().toLowerCase();
        const slugKey = String(item.slug || '').trim().toLowerCase();
        if ((idKey && seenIdentifiers.has(idKey)) || (slugKey && seenIdentifiers.has(slugKey))) {
          continue;
        }
        const primaryKey = item.id || item.slug || String((item as any)._id);
        if (idKey) seenIdentifiers.add(idKey);
        if (slugKey) seenIdentifiers.add(slugKey);
        uniqueMap.set(primaryKey, item);
      }
      let list = Array.from(uniqueMap.values());

      // Role-based boundary filtering
      if (role === 'staff') {
        list = list.filter((p) => p.visibleToStaff === true);
      } else if (role === 'admin') {
        list = list.filter((p) => p.visibleToAdmin !== false);
      }

      // Per-user assigned event scoping (Karna & Vidura)
      if (role !== 'superadmin' && currentUser) {
        const mode = currentUser.eventAccessMode;
        const assigned = Array.isArray(currentUser.assignedEvents) ? currentUser.assignedEvents : [];
        const hasAllToken = assigned.includes('all');
        const enforceSelected =
          mode === 'SELECTED' || (mode !== 'ALL' && assigned.length > 0 && !hasAllToken);

        if (enforceSelected && !hasAllToken) {
          const allowedSet = new Set(assigned.map((id: any) => String(id)));
          list = list.filter((p) => allowedSet.has(String(p.id || p._id || '')) || allowedSet.has(String(p.slug || '')));
        }
      }

      setPrograms((prev) => {
        if (prev.length === list.length) {
          const isIdentical = prev.every((p, idx) => {
            const nextP = list[idx];
            return p.id === nextP?.id && p.updatedAt === nextP?.updatedAt && p.status === nextP?.status && p.name === nextP?.name;
          });
          if (isIdentical) return prev;
        }
        return list;
      });

      // Automatically default to the nearest upcoming active event
      const defaultEvent = computeDefaultUpcomingEvent(list);
      const savedId = typeof window !== 'undefined' ? sessionStorage.getItem('admin_selected_program_id') : null;

      if (role === 'staff' || isScopedToSelectedEvents) {
        // Scoped operators & Staff cannot view 'all' global view; force single/scoped event
        if (list.length === 1) {
          setSelectedProgramIdState(list[0].id);
          if (typeof window !== 'undefined') sessionStorage.setItem('admin_selected_program_id', list[0].id);
        } else if (savedId && savedId !== 'all' && list.some((p) => p.id === savedId || p.slug === savedId)) {
          setSelectedProgramIdState(savedId);
        } else if (defaultEvent) {
          setSelectedProgramIdState(defaultEvent.id);
          if (typeof window !== 'undefined') sessionStorage.setItem('admin_selected_program_id', defaultEvent.id);
        } else if (list.length > 0) {
          setSelectedProgramIdState(list[0].id);
          if (typeof window !== 'undefined') sessionStorage.setItem('admin_selected_program_id', list[0].id);
        } else {
          setSelectedProgramIdState('');
          if (typeof window !== 'undefined') sessionStorage.removeItem('admin_selected_program_id');
        }
      } else {
        // Unrestricted Admins and Super Admins
        if (savedId === 'all') {
          // Explicitly preserve 'all' scope when chosen by Admin or Super Admin!
          setSelectedProgramIdState('all');
        } else if (savedId && list.some((p) => p.id === savedId || p.slug === savedId)) {
          setSelectedProgramIdState(savedId);
        } else if (!savedId && defaultEvent) {
          // Only on initial uninitialized launch: default to nearest upcoming event
          setSelectedProgramIdState(defaultEvent.id);
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('admin_selected_program_id', defaultEvent.id);
          }
        } else if (savedId && defaultEvent) {
          // If the previously saved specific event no longer exists in list, fallback to defaultEvent
          setSelectedProgramIdState(defaultEvent.id);
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('admin_selected_program_id', defaultEvent.id);
          }
        } else if (list.length > 0) {
          setSelectedProgramIdState(list[0].id);
        } else {
          setSelectedProgramIdState('all');
        }
      }
    } catch (err) {
      console.error('Failed to fetch events in context:', err);
    } finally {
      setLoadingPrograms(false);
      isFetchingRef.current = false;
    }
  }, [role, isAuthenticated, currentUser, isScopedToSelectedEvents]);

  const lastUserSyncAtRef = React.useRef(0);
  const logoutRef = React.useRef<() => void>(() => {});

  const syncCurrentUser = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const token = getPortalToken(activePortal);
    if (!token) return;

    try {
      lastUserSyncAtRef.current = Date.now();
      const res = await apiClient<{
        authenticated: boolean;
        user?: any;
        featureCatalog?: any[];
        globalFeatureFlags?: Record<string, boolean>;
      }>('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
        skipCache: true
      });
      if (Array.isArray(res.featureCatalog)) {
        setFeatureCatalog(res.featureCatalog);
      }
      if (res.globalFeatureFlags && typeof res.globalFeatureFlags === 'object') {
        setGlobalFeatureFlags(res.globalFeatureFlags);
      }
      if (res.authenticated && res.user) {
        setCurrentUser(res.user);
        if (res.user.role) {
          const roleStr = res.user.role === 'SUPER_ADMIN' ? 'superadmin' : res.user.role === 'STAFF' ? 'staff' : 'admin';
          const effectiveRole = activePortal === 'karna' ? 'staff' : roleStr;
          setRole(effectiveRole as any);
        }
      } else if (res && res.authenticated === false) {
        toast.error('Your session has ended or been revoked.');
        logoutRef.current();
      }
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403) {
        toast.error(err.message || 'Your access session has been revoked, suspended, or expired.');
        logoutRef.current();
      }
    }
  }, [activePortal, setCurrentUser]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshPrograms();
      syncCurrentUser();
    } else {
      setLoadingPrograms(false);
    }
  }, [isAuthenticated, refreshPrograms, syncCurrentUser]);

  // Real-time synchronization: sync events and user features immediately on window focus or tab visibility, and periodically
  useEffect(() => {
    if (!isAuthenticated) return;

    const handleSync = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        if (Date.now() - lastFetchedAtRef.current > 10000) {
          refreshPrograms();
        }
        if (Date.now() - lastUserSyncAtRef.current > 15000) {
          syncCurrentUser();
        }
      }
    };

    window.addEventListener('focus', handleSync);
    document.addEventListener('visibilitychange', handleSync);

    // 25-second live sync interval for active staff desk and admin command centers
    const syncInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        if (Date.now() - lastFetchedAtRef.current > 10000) {
          refreshPrograms();
        }
        if (Date.now() - lastUserSyncAtRef.current > 20000) {
          syncCurrentUser();
        }
      }
    }, 25000);

    return () => {
      window.removeEventListener('focus', handleSync);
      document.removeEventListener('visibilitychange', handleSync);
      clearInterval(syncInterval);
    };
  }, [isAuthenticated, refreshPrograms, syncCurrentUser]);

  // Protect staff and event admin from restricted/toggled-off sections dynamically
  useEffect(() => {
    if (!isAuthenticated || role === 'superadmin' || role === 'guest') return;

    const superAdminOnlySections: AdminSection[] = ['staff', 'resources', 'integrations'];
    if (superAdminOnlySections.includes(activeSection) || !hasFeature(activeSection)) {
      const candidateOrder: AdminSection[] =
        role === 'staff'
          ? [
              'registrations',
              'scanner',
              'dashboard',
              'programs',
              'book_orders',
              'vip_passes',
              'free_seats',
              'vvip_guests',
              'team100',
              'event_cards',
              'tracking_links',
              'promo_codes',
              'bio_links',
              'whatsapp',
              'whatsapp_inbox',
              'whatsapp_broadcast',
              'feedback',
              'activities',
              'finance',
              'organizer_agreements',
              'influencers',
              'storage',
              'settings'
            ]
          : [
              'dashboard',
              'registrations',
              'scanner',
              'programs',
              'book_orders',
              'vip_passes',
              'free_seats',
              'vvip_guests',
              'team100',
              'event_cards',
              'tracking_links',
              'promo_codes',
              'bio_links',
              'whatsapp',
              'whatsapp_inbox',
              'whatsapp_broadcast',
              'feedback',
              'activities',
              'finance',
              'organizer_agreements',
              'influencers',
              'storage',
              'settings'
            ];

      const fallback = candidateOrder.find((sec) => hasFeature(sec));
      if (fallback && fallback !== activeSection) {
        setActiveSection(fallback);
      }
    }
  }, [isAuthenticated, role, activeSection, hasFeature, setActiveSection]);

  const logout = () => {
    if (typeof window !== 'undefined') {
      if (activePortal === 'krishna') {
        localStorage.removeItem('edkl_krishna_token');
        sessionStorage.removeItem('edkl_krishna_token');
        localStorage.removeItem('edkl_superadmin_token');
        sessionStorage.removeItem('edkl_superadmin_token');
        localStorage.removeItem('krishnaPassword');
        sessionStorage.removeItem('krishnaPassword');
        localStorage.removeItem('krishnaRole');
        sessionStorage.removeItem('krishnaRole');
        localStorage.removeItem('superAdminPassword');
        sessionStorage.removeItem('superAdminPassword');
        localStorage.removeItem('superAdminRole');
        sessionStorage.removeItem('superAdminRole');
      } else if (activePortal === 'karna') {
        localStorage.removeItem('edkl_karna_token');
        sessionStorage.removeItem('edkl_karna_token');
        localStorage.removeItem('edkl_staff_token');
        sessionStorage.removeItem('edkl_staff_token');
        localStorage.removeItem('karnaPassword');
        sessionStorage.removeItem('karnaPassword');
        localStorage.removeItem('karnaRole');
        sessionStorage.removeItem('karnaRole');
        localStorage.removeItem('staffPassword');
        sessionStorage.removeItem('staffPassword');
        localStorage.removeItem('staffRole');
        sessionStorage.removeItem('staffRole');
        localStorage.removeItem('edkl_karna_phone');
        localStorage.removeItem('edkl_karna_name');
        localStorage.removeItem('edkl_karna_role');
        localStorage.removeItem('edkl_staff_phone');
        localStorage.removeItem('edkl_staff_name');
        localStorage.removeItem('edkl_staff_role');
      } else {
        localStorage.removeItem('edkl_vidura_token');
        sessionStorage.removeItem('edkl_vidura_token');
        localStorage.removeItem('edkl_admin_token');
        sessionStorage.removeItem('edkl_admin_token');
        localStorage.removeItem('viduraPassword');
        sessionStorage.removeItem('viduraPassword');
        localStorage.removeItem('viduraRole');
        sessionStorage.removeItem('viduraRole');
        localStorage.removeItem('adminPassword');
        sessionStorage.removeItem('adminPassword');
        localStorage.removeItem('adminRole');
        sessionStorage.removeItem('adminRole');
      }

      safeLocalStorage.removeItem(currentUserStorageKey);
      safeSessionStorage.removeItem(currentUserStorageKey);
      safeLocalStorage.removeItem('edkl_current_user');
      safeSessionStorage.removeItem('edkl_current_user');
      clearApiClientCache();
      void authApi.logout().catch(() => {});
    }
    setCurrentUserState(null);
    setPassword('');
    setIsAuthenticated(false);
    setRole(initialRole || 'admin');
    setPrograms([]);
  };

  useEffect(() => {
    logoutRef.current = logout;
  });

  return (
    <AdminContext.Provider
      value={{
        isAuthenticated,
        setIsAuthenticated,
        password,
        setPassword,
        role,
        setRole,
        activeSection,
        setActiveSection,
        selectedProgramId,
        setSelectedProgramId,
        programs,
        refreshPrograms,
        loadingPrograms,
        logout,
        currentUser,
        setCurrentUser,
        featureCatalog,
        globalFeatureFlags,
        isScopedToSelectedEvents,
        hasFeature
      }}
    >
      {children}
    </AdminContext.Provider>
  );
};

export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};
