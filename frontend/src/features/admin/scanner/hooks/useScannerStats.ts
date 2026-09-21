'use client';

import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../../config';
import {
  getOrCreateDeviceId,
  savePreparedEvent,
  getPreparedEvent,
  getPendingOfflineScans,
  markScansSynced,
  getLocalScanStats,
  PreparedEventData
} from '../../../../services/scannerDb';
import { canUseOfflineEd25519 } from '../../../../services/offlineCrypto';
import { ServerGateStats } from '../types';
import { formatToDDMMYYYY } from '../../../../utils/dateFormat';

export function useScannerStats(activeEventId: string) {
  const [deviceId, setDeviceId] = useState<string>('EDKL-GATE-INIT');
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

  // Initialize Device ID & Network Listeners
  useEffect(() => {
    getOrCreateDeviceId().then(setDeviceId);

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
    if (prep?.publicKey?.publicKeySpkiBase64) {
      const ready = await canUseOfflineEd25519(prep.publicKey.publicKeySpkiBase64);
      setOfflineCryptoReady(ready);
      setOfflineCryptoMessage(`Offline Cryptographic Verification: ${ready ? 'READY' : 'UNSUPPORTED'}`);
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

  // Server Stats Polling
  const fetchServerStats = useCallback(async () => {
    if (!isOnline || !activeEventId) return;
    try {
      const savedPass = sessionStorage.getItem('staffPassword') || sessionStorage.getItem('adminPassword') || '';
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/stats?eventId=${encodeURIComponent(activeEventId)}`, {
        headers: { Authorization: `Bearer ${savedPass}` }
      });
      if (res.ok) {
        const data: ServerGateStats = await res.json();
        setServerStats(data);
      }
    } catch (_) {}
  }, [isOnline, activeEventId]);

  useEffect(() => {
    fetchServerStats();

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchServerStats();
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [fetchServerStats]);

  // Prepare Event Offline
  const handlePrepareOffline = async () => {
    if (!activeEventId) return;
    setIsPrepping(true);
    setPrepSuccessMessage(null);

    try {
      const savedPass = sessionStorage.getItem('staffPassword') || sessionStorage.getItem('adminPassword') || '';
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/prepare`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${savedPass}`
        },
        body: JSON.stringify({ eventId: activeEventId })
      });

      if (!res.ok) throw new Error('Failed to download offline cryptographic keys.');

      const data: PreparedEventData = await res.json();
      const cryptoReady = await canUseOfflineEd25519(data.publicKey?.publicKeySpkiBase64 || '');
      setOfflineCryptoReady(cryptoReady);
      setOfflineCryptoMessage(`Offline Cryptographic Verification: ${cryptoReady ? 'READY' : 'UNSUPPORTED'}`);

      if (!cryptoReady) {
        setPreparedEvent(null);
        throw new Error('Offline secure QR verification is not supported on this browser/device.');
      }

      await savePreparedEvent(data);
      setPreparedEvent(data);
      setPrepSuccessMessage(`Offline ready for ${data.eventName} (${formatToDDMMYYYY(data.eventDate)})`);
      toast.success(`Offline database ready for ${data.eventName}!`);
      setTimeout(() => setPrepSuccessMessage(null), 4000);
    } catch (err: any) {
      toast.error(`Offline preparation error: ${err.message}`);
    } finally {
      setIsPrepping(false);
    }
  };

  // Synchronize Offline Batches to MongoDB
  const handleSyncScans = async () => {
    if (!isOnline || !activeEventId || isSyncing) return;
    setIsSyncing(true);

    try {
      const pendingScans = await getPendingOfflineScans(activeEventId);
      if (pendingScans.length === 0) {
        toast('No pending offline scans to sync.', { icon: 'ℹ️' });
        setIsSyncing(false);
        return;
      }

      const savedPass = sessionStorage.getItem('staffPassword') || sessionStorage.getItem('adminPassword') || '';
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${savedPass}`
        },
        body: JSON.stringify({
          deviceId,
          eventId: activeEventId,
          scans: pendingScans
        })
      });

      if (!res.ok) throw new Error('Server error syncing offline batch.');

      const data = await res.json();
      if (data.results && Array.isArray(data.results)) {
        await markScansSynced(data.results);
      }

      await refreshLocalStats();
      await fetchServerStats();
      toast.success(`Sync complete: ${data.processedCount || pendingScans.length} scan(s) synced.`);
    } catch (err: any) {
      toast.error(`Sync failed: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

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
    setServerStats,
    refreshLocalStats,
    fetchServerStats,
    handlePrepareOffline,
    handleSyncScans
  };
}
