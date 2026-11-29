'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { API_BASE_URL } from '../../../../config';
import { ScanDisplayResult, ServerGateStats } from '../types';
import { getScannerAuthHeader, isSlowMobileConnection } from '../utils/scannerAuth';

interface UseRecentAdmissionsProps {
  activeEventId: string;
  stationNumber?: number | null;
  isOnline: boolean;
  isAuthenticated?: boolean;
  resetNonce?: number;
  serverStats?: ServerGateStats | null;
  pendingCount?: number;
}

function buildStorageKey(eventId: string, stationNumber?: number | null): string {
  return `edkl_recent_scans_${eventId || 'default'}_${stationNumber || 'admin'}`;
}

function readStoredAdmissions(storageKey: string): ScanDisplayResult[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearStoredRecentAdmissions(eventId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('edkl_garuda_recent_scans');
    const prefix = eventId ? `edkl_recent_scans_${eventId}_` : 'edkl_recent_scans_';
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) {
        localStorage.removeItem(k);
      }
    }
  } catch (_) {}
}

/**
 * Manages Recent Gate Admissions with event/station scoping, server feed sync, and instant reset clearing.
 */
export function useRecentAdmissions({
  activeEventId,
  stationNumber,
  isOnline,
  isAuthenticated = true,
  resetNonce = 0,
  serverStats,
  pendingCount = 0
}: UseRecentAdmissionsProps) {
  const storageKey = buildStorageKey(activeEventId, stationNumber);
  const [recentScans, setRecentScans] = useState<ScanDisplayResult[]>(() => readStoredAdmissions(storageKey));
  const lastFeedSyncAtRef = useRef<number>(0);

  // Reload scoped storage when event or station changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('edkl_garuda_recent_scans');
      } catch (_) {}
    }
    setRecentScans(readStoredAdmissions(storageKey));
  }, [storageKey]);

  const clearRecent = useCallback(() => {
    setRecentScans([]);
    clearStoredRecentAdmissions(activeEventId);
  }, [activeEventId]);

  // Clear immediately when Super Admin scanner reset signal fires or zero admissions exist on server
  useEffect(() => {
    if (resetNonce > 0) {
      clearRecent();
    }
  }, [resetNonce, clearRecent]);

  useEffect(() => {
    if (isOnline && serverStats && serverStats.presentCount === 0 && pendingCount === 0 && recentScans.length > 0) {
      clearRecent();
    }
  }, [isOnline, serverStats, pendingCount, recentScans.length, clearRecent]);

  // Reconcile recent gate admissions with authoritative server feed (throttled under multi-device congestion)
  const syncFromFeed = useCallback(async () => {
    if (!isOnline || !activeEventId || !isAuthenticated) return;
    const minIntervalMs = isSlowMobileConnection() ? 15000 : 4000;
    const now = Date.now();
    if (now - lastFeedSyncAtRef.current < minIntervalMs) return;
    lastFeedSyncAtRef.current = now;

    const authHeader = getScannerAuthHeader();
    if (!authHeader) return;

    try {
      const stationParam = stationNumber ? `&stationNumber=${encodeURIComponent(String(stationNumber))}` : '';
      const res = await fetch(
        `${API_BASE_URL}/api/admin/scanner/feed?eventId=${encodeURIComponent(activeEventId)}${stationParam}`,
        { headers: { Authorization: authHeader } }
      );
      if (!res.ok) return;
      const data = await res.json();
      const feedItems: any[] = Array.isArray(data?.feed) ? data.feed : [];
      const accepted = feedItems.filter((item) => item?.result === 'ACCEPTED' || !item?.result);

      if (accepted.length === 0 && pendingCount === 0) {
        clearRecent();
        return;
      }

      if (accepted.length > 0) {
        const mapped: ScanDisplayResult[] = accepted.slice(0, 10).map((item) => ({
          type: 'VALID',
          title: 'ENTRY APPROVED',
          message: 'Pass verified and attendance marked.',
          passId: item.passId,
          inquiryId: item.inquiryId,
          coupleName: item.coupleName || 'Couple Guest',
          couplePhoto: item.couplePhoto || null,
          isVip: Boolean(item.isVip),
          zoneName: item.zoneName || undefined,
          gate: item.gate || undefined,
          stationNumber: item.stationNumber || null,
          timestamp: item.timestamp
            ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            : ''
        }));

        setRecentScans((prev) => {
          const offlineLocal = pendingCount > 0 ? prev.filter((s) => s.type === 'VALID_OFFLINE') : [];
          const seen = new Set<string>();
          const merged: ScanDisplayResult[] = [];
          for (const item of [...offlineLocal, ...mapped]) {
            const key = String(item.passId || item.inquiryId || item.timestamp || '');
            if (key && seen.has(key)) continue;
            if (key) seen.add(key);
            merged.push(item);
            if (merged.length >= 10) break;
          }
          try {
            localStorage.setItem(storageKey, JSON.stringify(merged));
          } catch (_) {}
          return merged;
        });
      }
    } catch (_) {}
  }, [isOnline, activeEventId, isAuthenticated, stationNumber, pendingCount, storageKey, clearRecent]);

  useEffect(() => {
    syncFromFeed();
  }, [syncFromFeed, serverStats?.presentCount, serverStats?.lastResetAt]);

  const prependAdmission = useCallback(
    (result?: ScanDisplayResult) => {
      if (!result || (result.type !== 'VALID' && result.type !== 'VALID_OFFLINE')) return;
      setRecentScans((prev) => {
        const filtered = prev.filter((s) => {
          if (result.passId && s.passId === result.passId) return false;
          if (result.inquiryId && s.inquiryId === result.inquiryId) return false;
          return true;
        });
        const nextList = [result, ...filtered].slice(0, 10);
        try {
          localStorage.setItem(storageKey, JSON.stringify(nextList));
        } catch (_) {}
        return nextList;
      });
    },
    [storageKey]
  );

  return {
    recentScans,
    prependAdmission,
    clearRecent,
    syncFromFeed
  };
}
