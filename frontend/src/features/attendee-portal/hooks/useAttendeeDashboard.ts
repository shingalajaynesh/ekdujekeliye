'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { attendeeApi, AttendeeDashboardData } from '@/services/attendeeApi';
import { ApiError } from '@/services/apiClient';
import { authApi } from '@/services/authApi';
import { DashboardSection } from '../types';
import { sectionLabels } from '../components/PortalShared';

export function useAttendeeDashboard() {
  const router = useRouter();
  const [data, setData] = useState<AttendeeDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isOuterNumber, setIsOuterNumber] = useState(false);
  const [outerPhone, setOuterPhone] = useState('');
  const [activeSection, setSection] = useState<DashboardSection>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const requestId = useRef(0);

  const load = useCallback(
    async (page = 1) => {
      const id = ++requestId.current;
      setLoading(true);
      setError('');
      try {
        const result = await attendeeApi.getDashboard(page);
        if (id !== requestId.current) return;
        setData(previous => {
          if (page === 1 || !previous) return result;
          const tickets = [
            ...previous.activePasses,
            ...previous.pastEvents,
            ...result.activePasses,
            ...result.pastEvents
          ];
          const unique = [...new Map(tickets.map(t => [t.inquiryId, t])).values()];
          const transactions = [
            ...new Map(
              [...(previous.transactions || []), ...(result.transactions || [])].map(t => [t.id, t])
            ).values()
          ];
          return {
            ...result,
            activePasses: unique.filter(t => !t.isPast),
            pastEvents: unique.filter(t => t.isPast),
            transactions,
            transactionsTruncated: previous.transactionsTruncated || result.transactionsTruncated,
            summary: {
              ...result.summary,
              activeTickets: unique.filter(t => t.status === 'ACTIVE' && !t.isPast).length,
              pastEventsCount: unique.filter(t => t.isPast).length,
              attendedCount: unique.filter(t => t.attendanceStatus === 'ATTENDED').length
            }
          };
        });
      } catch (err: any) {
        if (id !== requestId.current) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace('/login');
          return;
        }
        if (err instanceof ApiError && (err.status === 403 || err.data?.isOuterNumber || (err.message && err.message.includes('DASHBOARD_ACCESS_RESTRICTED')))) {
          setIsOuterNumber(true);
          setOuterPhone(err.data?.phone || '');
          setError(err.data?.message || err.message || 'The attendee dashboard is reserved for registered couple accounts.');
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load your account.');
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    const requests = requestId;
    void load();
    return () => {
      requests.current++;
    };
  }, [load]);

  useEffect(() => {
    const sync = () => {
      const section = new URLSearchParams(window.location.search).get('section');
      setSection(section && section in sectionLabels ? (section as DashboardSection) : 'home');
    };
    sync();
    window.addEventListener('popstate', sync, { passive: true });
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const setActiveSection = useCallback((section: DashboardSection) => {
    const url = new URL(window.location.href);
    url.searchParams.set('section', section);
    url.searchParams.delete('receipt');
    window.history.pushState(null, '', url);
    setSection(section);
    setSearchQuery('');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await authApi.logout();
      router.replace('/login');
    } catch {
      setError('Unable to sign out. Please retry.');
    }
  }, [router]);

  const matches = useCallback(
    (text: string) => {
      if (!searchQuery.trim()) return true;
      return text.toLowerCase().includes(searchQuery.trim().toLowerCase());
    },
    [searchQuery]
  );

  return {
    data,
    loading,
    error,
    isOuterNumber,
    outerPhone,
    activeSection,
    setActiveSection,
    searchQuery,
    setSearchQuery,
    matches,
    handleLogout,
    reload: () => load(),
    loadMore: () => load((data?.page || 1) + 1)
  };
}
