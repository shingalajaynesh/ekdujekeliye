'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../../config';
import {
  getOrCreateDeviceId,
  savePreparedEvent,
  getPreparedEvent,
  getPendingOfflineScans,
  markScansSynced,
  getLocalScanStats,
  clearOfflineScansForEvent,
  reconcileOfflineScansWithServer,
  PreparedEventData
} from '../../../../services/scannerDb';
import { canUseOfflineCrypto, computeSha256Hex } from '../../../../services/offlineCrypto';
import { ServerGateStats } from '../types';
import { formatToDDMMYYYY } from '../../../../utils/dateFormat';
import {
  getScannerAuthHeader,
  isSlowMobileConnection,
  recordNetworkLatency,
  clearNetworkDegraded,
  isScannerAuthFailure
} from '../utils/scannerAuth';

export function useScannerStats(
  activeEventId: string,
  isAuthenticated = true,
  stationInfo?: {
    stationNumber?: number | null;
    gate?: string | null;
    deviceId?: string | null;
    onAuthError?: (message?: string) => void;
  }
) {
  const [storedDeviceId, setStoredDeviceId] = useState<string>('EDKL-GATE-INIT');
  const deviceId = stationInfo?.deviceId || storedDeviceId;
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [preparedEvent, setPreparedEvent] = useState<PreparedEventData | null>(null);
  const [isPrepping, setIsPrepping] = useState<boolean>(false);
  const [prepSuccessMessage, setPrepSuccessMessage] = useState<string | null>(null);
  const [offlineCryptoReady, setOfflineCryptoReady] = useState<boolean>(false);
  const [offlineCryptoMessage, setOfflineCryptoMessage] = useState<string>('Offline Cryptographic Verification: UNSUPPORTED');
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [syncedCount, setSyncedCount] = useState<number>(0);
  const [conflictCount, setConflictCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [serverStats, setServerStats] = useState<ServerGateStats | null>(null);
  const [resetNonce, setResetNonce] = useState<number>(0);

  const onAuthErrorRef = useRef(stationInfo?.onAuthError);
  useEffect(() => {
    onAuthErrorRef.current = stationInfo?.onAuthError;
  }, [stationInfo?.onAuthError]);

  // Initialize Device ID & Network Listeners
  useEffect(() => {
    getOrCreateDeviceId().then(setStoredDeviceId);

    const updateOnlineStatus = () => {
      setIsOnline(navigator.onLine);
    };

    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus();

    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
    };
  }, []);

  // Load Local Stats & Prepared Event Data
  const refreshLocalStats = useCallback(async () => {
    if (!activeEventId) return;
    const prep = await getPreparedEvent(activeEventId);
    setPreparedEvent(prep);
    if (prep?.publicKey?.publicKeySpkiBase64 || prep?.roster) {
      const hasRosterHashes = Boolean(prep?.roster && Object.values(prep.roster).some((r) => Boolean(r?.tokenHash)));
      const status = await canUseOfflineCrypto(prep.publicKey?.publicKeySpkiBase64 || '', hasRosterHashes);
      setOfflineCryptoReady(status.ready);
      setOfflineCryptoMessage(`Offline Cryptographic Verification: ${status.ready ? 'READY' : 'UNSUPPORTED'}`);
    } else {
      setOfflineCryptoReady(false);
      setOfflineCryptoMessage('Offline Cryptographic Verification: UNSUPPORTED');
    }

    const stats = await getLocalScanStats(activeEventId);
    setPendingCount(stats.pending || 0);
    setSyncedCount(stats.synced || 0);
    setConflictCount(stats.conflicts || 0);
  }, [activeEventId]);

  useEffect(() => {
    refreshLocalStats();
  }, [refreshLocalStats]);

  const statsAbortRef = useRef<AbortController | null>(null);
  const autoPrepAttemptedRef = useRef<Set<string>>(new Set());
  const lastAutoPrepAtRef = useRef<number>(0);
  const prevPresentCountRef = useRef<number | null>(null);
  const [presentDropVersion, setPresentDropVersion] = useState<number>(0);
  const isSyncingRef = useRef<boolean>(false);
  const syncFailuresRef = useRef<number>(0);
  const syncCooldownUntilRef = useRef<number>(0);

  // Server Stats Polling (Abort-safe & network-adaptive so E/2G bandwidth stays free for /scan)
  const fetchServerStats = useCallback(async () => {
    if (!isOnline || !activeEventId || !isAuthenticated) return;
    const authHeader = getScannerAuthHeader();
    if (!authHeader) return;

    if (statsAbortRef.current) {
      statsAbortRef.current.abort();
    }
    const controller = new AbortController();
    statsAbortRef.current = controller;
    const startedAt = performance.now();

    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/stats?eventId=${encodeURIComponent(activeEventId)}`, {
        headers: { Authorization: authHeader },
        signal: controller.signal
      });
      recordNetworkLatency(performance.now() - startedAt, !res.ok && res.status >= 500);
      if (!res.ok) {
        const errData = await res.clone().json().catch(() => null);
        if (isScannerAuthFailure(res.status, errData)) {
          onAuthErrorRef.current?.(errData?.error || 'Station authorization expired or revoked. Please re-enter PIN.');
        }
        return;
      }
      if (res.ok) {
        const data: ServerGateStats = await res.json();
        setServerStats(data);
        if (
          prevPresentCountRef.current !== null &&
          typeof data.presentCount === 'number' &&
          data.presentCount < prevPresentCountRef.current
        ) {
          setPresentDropVersion((v) => v + 1);
        }
        if (typeof data.presentCount === 'number') {
          prevPresentCountRef.current = data.presentCount;
        }
        if (data.lastResetAt && activeEventId && typeof window !== 'undefined') {
          const ackKey = `edkl_scanner_reset_ack_${activeEventId}`;
          const lastAck = localStorage.getItem(ackKey);
          const resetMs = new Date(data.lastResetAt).getTime();
          const ackMs = lastAck ? new Date(lastAck).getTime() : 0;
          if (!Number.isNaN(resetMs) && resetMs > ackMs) {
            await clearOfflineScansForEvent(activeEventId, resetMs);
            try {
              localStorage.setItem(ackKey, data.lastResetAt);
            } catch (_) {}
            await refreshLocalStats();
            setResetNonce((n) => n + 1);
          }
        }
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        recordNetworkLatency(2500, true);
      }
    }
  }, [isOnline, activeEventId, isAuthenticated, refreshLocalStats]);

  // Listen for same-browser scanner reset events dispatched from Krishna Super Admin
  useEffect(() => {
    if (typeof window === 'undefined' || !activeEventId) return;
    const handleResetBroadcast = async (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (!detail?.eventId || detail.eventId === activeEventId) {
        await clearOfflineScansForEvent(activeEventId);
        await refreshLocalStats();
        setResetNonce((n) => n + 1);
        fetchServerStats();
      }
    };
    window.addEventListener('edkl:scanner-reset', handleResetBroadcast);
    return () => window.removeEventListener('edkl:scanner-reset', handleResetBroadcast);
  }, [activeEventId, refreshLocalStats, fetchServerStats]);

  useEffect(() => {
    fetchServerStats();

    const baseInterval = isSlowMobileConnection() ? 24000 : 12000;
    const jitterMs = Math.floor(Math.random() * 2500);
    const intervalMs = baseInterval + jitterMs;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchServerStats();
      }
    }, intervalMs);

    return () => {
      clearInterval(interval);
      if (statsAbortRef.current) {
        statsAbortRef.current.abort();
      }
    };
  }, [fetchServerStats]);

  // Prepare Event Offline (supports silent background pre-fetch for BookMyShow-style instant failover)
  const handlePrepareOffline = useCallback(async (silent: unknown = false): Promise<boolean> => {
    const isSilent = silent === true;
    if (!activeEventId || !isOnline) return false;
    const authHeader = getScannerAuthHeader();
    if (!authHeader) return false;

    if (!isSilent) {
      setIsPrepping(true);
      setPrepSuccessMessage(null);
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/prepare`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader
        },
        body: JSON.stringify({ eventId: activeEventId })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        if (isScannerAuthFailure(res.status, errData)) {
          onAuthErrorRef.current?.(errData?.error || 'Station authorization expired or denied. Please re-enter PIN.');
          return false;
        }
        throw new Error(errData?.error || 'Failed to download offline cryptographic keys.');
      }

      const data: PreparedEventData = await res.json();
      const hasRosterHashes = Boolean(data.roster && Object.values(data.roster).some((r) => Boolean(r?.tokenHash)));
      const cryptoStatus = await canUseOfflineCrypto(data.publicKey?.publicKeySpkiBase64 || '', hasRosterHashes);
      setOfflineCryptoReady(cryptoStatus.ready);
      setOfflineCryptoMessage(`Offline Cryptographic Verification: ${cryptoStatus.ready ? 'READY' : 'UNSUPPORTED'}`);

      if (!cryptoStatus.ready) {
        setPreparedEvent(null);
        throw new Error('Offline secure QR verification is not supported on this browser/device.');
      }

      await savePreparedEvent(data);
      if (data.eventId && activeEventId && data.eventId !== activeEventId) {
        await savePreparedEvent({ ...data, eventId: activeEventId });
      }
      if (Array.isArray(data.admittedPassIds)) {
        await reconcileOfflineScansWithServer(activeEventId, data.admittedPassIds);
      }
      setPreparedEvent(data);
      await refreshLocalStats();
      if (!isSilent) {
        setPrepSuccessMessage(`Offline ready for ${data.eventName} (${formatToDDMMYYYY(data.eventDate)})`);
        toast.success(`Offline database ready for ${data.eventName}!`);
        setTimeout(() => setPrepSuccessMessage(null), 4000);
      }
      return true;
    } catch (err: any) {
      if (!isSilent) {
        toast.error(`Offline preparation error: ${err.message}`);
      }
      return false;
    } finally {
      if (!isSilent) {
        setIsPrepping(false);
      }
    }
  }, [activeEventId, isOnline, refreshLocalStats]);

  // Auto-prepare & refresh offline cryptographic keys & roster when unlocked, stale (> 15m), rotated, changed, or reduced
  useEffect(() => {
    if (!isOnline || !activeEventId || !isAuthenticated) return;
    const authHeader = getScannerAuthHeader();
    if (!authHeader) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled) return;
      const existing = await getPreparedEvent(activeEventId);
      const isFresh = Boolean(existing?.cachedAt && (Date.now() - new Date(existing.cachedAt).getTime() < 15 * 60 * 1000));
      const cachedKeyFingerprint = existing?.publicKey?.publicKeySpkiBase64
        ? ((await computeSha256Hex(existing.publicKey.publicKeySpkiBase64))?.slice(0, 16) || '')
        : '';
      const serverKeyRotated = Boolean(
        serverStats?.qrKeyFingerprint &&
        cachedKeyFingerprint &&
        serverStats.qrKeyFingerprint !== cachedKeyFingerprint
      );
      const cachedRosterCount = existing?.roster ? Object.keys(existing.roster).length : 0;
      const rosterGrew = Boolean(
        typeof serverStats?.totalConfirmed === 'number' &&
        serverStats.totalConfirmed > cachedRosterCount
      );
      const rosterMissing = cachedRosterCount === 0 && (serverStats?.totalConfirmed ?? 0) > 0;
      const autoPrepCooldownElapsed = Date.now() - lastAutoPrepAtRef.current >= 5 * 60 * 1000;
      const shouldRefreshForRosterGrowth = rosterMissing || (rosterGrew && autoPrepCooldownElapsed);
      const attemptKey = `${activeEventId}:${serverStats?.qrKeyFingerprint || 'init'}:c${rosterGrew ? serverStats?.totalConfirmed : cachedRosterCount}:d${presentDropVersion}`;

      if ((!isFresh || serverKeyRotated || shouldRefreshForRosterGrowth || presentDropVersion > 0) && !autoPrepAttemptedRef.current.has(attemptKey)) {
        lastAutoPrepAtRef.current = Date.now();
        const prepSucceeded = await handlePrepareOffline(true);
        if (prepSucceeded) {
          autoPrepAttemptedRef.current.add(attemptKey);
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeEventId, isOnline, isAuthenticated, serverStats?.qrKeyFingerprint, serverStats?.totalConfirmed, presentDropVersion, handlePrepareOffline]);

  // Synchronize Offline Batches to MongoDB (chunked, race-safe, backoff-protected)
  const handleSyncScans = useCallback(async (silent: unknown = false) => {
    const isSilent = silent === true;
    if (!isOnline || !activeEventId || !isAuthenticated || isSyncingRef.current) return;
    if (isSilent && Date.now() < syncCooldownUntilRef.current) return;

    const authHeader = getScannerAuthHeader();
    if (!authHeader) return;

    if (!isSilent) {
      syncCooldownUntilRef.current = 0;
    }

    isSyncingRef.current = true;
    setIsSyncing(true);

    try {
      const pendingScans = (await getPendingOfflineScans(activeEventId)).sort((a, b) => {
        const timeA = new Date(a.scannedAtDevice || 0).getTime();
        const timeB = new Date(b.scannedAtDevice || 0).getTime();
        return timeA - timeB;
      });
      if (pendingScans.length === 0) {
        syncFailuresRef.current = 0;
        syncCooldownUntilRef.current = 0;
        if (!isSilent) {
          toast('No pending offline scans to sync.', { icon: 'ℹ️' });
        }
        return;
      }

      const CHUNK_SIZE = 25;
      let totalProcessed = 0;
      let latestLiveStats: ServerGateStats | null = null;

      for (let i = 0; i < pendingScans.length; i += CHUNK_SIZE) {
        const chunk = pendingScans.slice(i, i + CHUNK_SIZE);
        const controller = new AbortController();
        const chunkTimeout = setTimeout(() => controller.abort(), 20000);
        let res: Response;
        try {
          res = await fetch(`${API_BASE_URL}/api/admin/scanner/sync`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: authHeader
            },
            body: JSON.stringify({
              deviceId,
              eventId: activeEventId,
              stationNumber: stationInfo?.stationNumber ?? undefined,
              gate: stationInfo?.gate || undefined,
              scans: chunk
            }),
            signal: controller.signal
          });
        } finally {
          clearTimeout(chunkTimeout);
        }

        const data = await res.json().catch(() => null);
        if (!res.ok) {
          if (isScannerAuthFailure(res.status, data)) {
            syncFailuresRef.current = 0;
            onAuthErrorRef.current?.(data?.error || 'Station session expired while syncing offline scans. Re-enter PIN to upload saved scans.');
            return;
          }
          throw new Error(data?.error || 'Server error syncing offline batch.');
        }

        if (data?.results && Array.isArray(data.results)) {
          await markScansSynced(data.results);
          totalProcessed += data.processedCount || data.results.length;
        } else {
          totalProcessed += chunk.length;
        }
        if (data?.liveStats) {
          latestLiveStats = data.liveStats;
        }
      }

      syncFailuresRef.current = 0;
      syncCooldownUntilRef.current = 0;
      clearNetworkDegraded();

      if (latestLiveStats) {
        setServerStats(latestLiveStats);
      }

      await refreshLocalStats();
      await fetchServerStats();
      if (!isSilent) {
        toast.success(`Sync complete: ${totalProcessed} scan(s) synced.`);
      }
    } catch (err: any) {
      syncFailuresRef.current = Math.min(syncFailuresRef.current + 1, 5);
      const backoffMs = Math.min(60000, 10000 * Math.pow(2, syncFailuresRef.current - 1));
      syncCooldownUntilRef.current = Date.now() + backoffMs;
      await refreshLocalStats();
      if (!isSilent) {
        toast.error(`Sync failed: ${err?.name === 'AbortError' ? 'Connection timed out' : err.message}`);
      }
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  }, [isOnline, activeEventId, isAuthenticated, deviceId, stationInfo?.stationNumber, stationInfo?.gate, refreshLocalStats, fetchServerStats]);

  // Auto-sync pending offline scans in background when online, on reconnect, and on focus
  useEffect(() => {
    if (!isOnline || !activeEventId || !isAuthenticated || pendingCount === 0) return;

    const timer = setTimeout(() => {
      handleSyncScans(true);
    }, 1500);

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        handleSyncScans(true);
      }
    }, 15000);

    const triggerImmediateSync = () => {
      if (!navigator.onLine) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncCooldownUntilRef.current = 0;
      handleSyncScans(true);
    };

    window.addEventListener('online', triggerImmediateSync);
    window.addEventListener('focus', triggerImmediateSync);
    document.addEventListener('visibilitychange', triggerImmediateSync);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener('online', triggerImmediateSync);
      window.removeEventListener('focus', triggerImmediateSync);
      document.removeEventListener('visibilitychange', triggerImmediateSync);
    };
  }, [isOnline, activeEventId, isAuthenticated, pendingCount, handleSyncScans]);

  return {
    deviceId,
    isOnline,
    preparedEvent,
    isPrepping,
    prepSuccessMessage,
    offlineCryptoReady,
    offlineCryptoMessage,
    pendingCount,
    syncedCount,
    conflictCount,
    isSyncing,
    serverStats,
    resetNonce,
    setServerStats,
    refreshLocalStats,
    fetchServerStats,
    handlePrepareOffline,
    handleSyncScans
  };
}
