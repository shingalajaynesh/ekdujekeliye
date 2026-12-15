'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../../config';
import { Program } from '../../../../types';
import {
  isPassScannedOnThisDevice,
  getPendingOfflineScans,
  saveOfflineScan,
  OfflineScan,
  PreparedEventData
} from '../../../../services/scannerDb';
import { verifyQrTokenOffline } from '../../../../services/offlineCrypto';
import { playScanFeedback } from '../../../../services/scannerFeedback';
import { ScanDisplayResult, ServerGateStats } from '../types';
import {
  getScannerAuthHeader,
  isSlowMobileConnection,
  isNetworkDegraded,
  recordNetworkLatency,
  isScannerAuthFailure
} from '../utils/scannerAuth';

interface UseScanProcessorProps {
  activeEventId: string;
  deviceId: string;
  selectedGate?: string;
  stationNumber?: number | null;
  allowedTiers?: string[];
  stationQuota?: number;
  stationAdmittedCount?: number;
  isOnline: boolean;
  currentProgram?: Program;
  preparedEvent: PreparedEventData | null;
  refreshLocalStats: () => Promise<void>;
  fetchServerStats: () => Promise<void>;
  setServerStats: React.Dispatch<React.SetStateAction<ServerGateStats | null>>;
  recordAdmittedPass: (passId: string) => void;
  onPassAdmitted?: (newStationCount?: number, result?: ScanDisplayResult) => void;
  onAuthError?: (message?: string) => void;
  resetNonce?: number;
}

function isOfflineCategoryAndGateAllowed(
  rosterItem: NonNullable<PreparedEventData['roster']>[string] | undefined,
  allowedTiers: string[] | undefined,
  selectedGate: string | undefined,
  preparedEvent: PreparedEventData | null
): { allowed: boolean; message?: string } {
  const hasTierRestriction = Boolean(
    allowedTiers &&
    allowedTiers.length > 0 &&
    !allowedTiers.some((t) => String(t).toUpperCase().trim() === 'ALL')
  );

  if (hasTierRestriction) {
    if (!rosterItem) {
      return {
        allowed: false,
        message: 'Pass category could not be verified offline for this restricted scanner station.'
      };
    }

    const normAllowed = (allowedTiers || []).map((t) => String(t).toUpperCase().trim());
    const tier = String(rosterItem.tierCode || '').toUpperCase().trim();
    const zone = String(rosterItem.zoneName || rosterItem.zoneId || '').toUpperCase().trim();
    const zoneIdUpper = String(rosterItem.zoneId || '').toUpperCase().trim();
    const regIsVip = Boolean(rosterItem.isVip);
    const categories = preparedEvent?.eventConfig?.categories || [];
    const matchedCat = categories.find(
      (c) =>
        (zoneIdUpper && String(c.zoneId || c.id || '').toUpperCase() === zoneIdUpper) ||
        (tier && String(c.id || '').toUpperCase() === tier) ||
        (zone && String(c.name || '').toUpperCase() === zone)
    );
    const matchedCatId = matchedCat ? String(matchedCat.id || '').toUpperCase() : '';
    const matchedZoneId = matchedCat ? String(matchedCat.zoneId || '').toUpperCase() : '';

    const tierOk = normAllowed.some((allowed) => {
      if (allowed === 'ALL') return true;
      if (tier && (tier === allowed || (allowed === 'VIP' && tier === 'VVIP'))) return true;
      if (matchedCatId && matchedCatId === allowed) return true;
      if (zoneIdUpper && zoneIdUpper === allowed) return true;
      if (matchedZoneId && matchedZoneId === allowed) return true;
      if (zone && zone.includes(allowed)) return true;
      if (allowed === 'FL' && zone.includes('FOREVER')) return true;
      if (allowed === 'BL' && zone.includes('BELOVED')) return true;
      if (allowed === 'PL' && zone.includes('PURE')) return true;
      if (allowed === 'HB' && zone.includes('HEARTBEAT')) return true;
      if (allowed === 'WH' && zone.includes('WARM')) return true;
      if (allowed === 'VVIP' && (regIsVip || rosterItem.freeSeatType === 'VVIP' || rosterItem.vipCategory === 'VVIP')) return true;
      if (allowed === 'VIP' && regIsVip) return true;
      return false;
    });

    if (!tierOk) {
      const catLabel = rosterItem.zoneName || rosterItem.tierCode || 'Other Category';
      return {
        allowed: false,
        message: rosterItem.gate
          ? `WRONG GATE! This pass is for "${catLabel}". Please direct couple to ${rosterItem.gate}.`
          : `CATEGORY MISMATCH! This scanner only accepts selected categories; pass is for "${catLabel}".`
      };
    }
  } else if (
    selectedGate &&
    selectedGate !== 'All Gates' &&
    rosterItem?.gate &&
    rosterItem.gate !== 'All Gates'
  ) {
    const cleanTarget = rosterItem.gate.toLowerCase();
    const cleanSelected = selectedGate.toLowerCase();
    if (!cleanTarget.includes(cleanSelected) && !cleanSelected.includes(cleanTarget)) {
      return {
        allowed: false,
        message: `WRONG GATE! Pass belongs to ${rosterItem.gate}, scanned at ${selectedGate}.`
      };
    }
  }

  return { allowed: true };
}

export function useScanProcessor({
  activeEventId,
  deviceId,
  selectedGate,
  stationNumber,
  allowedTiers,
  stationQuota,
  stationAdmittedCount,
  isOnline,
  currentProgram,
  preparedEvent,
  refreshLocalStats,
  fetchServerStats,
  setServerStats,
  recordAdmittedPass,
  onPassAdmitted,
  onAuthError,
  resetNonce = 0
}: UseScanProcessorProps) {
  const [latestResult, setLatestResult] = useState<ScanDisplayResult | null>(null);
  const [photoError, setPhotoError] = useState<boolean>(false);
  const [showPhotoModal, setShowPhotoModal] = useState<boolean>(false);
  const [manualCode, setManualCode] = useState<string>('');
  const [manualLoading, setManualLoading] = useState<boolean>(false);

  const onAuthErrorRef = useRef(onAuthError);
  useEffect(() => {
    onAuthErrorRef.current = onAuthError;
  }, [onAuthError]);

  const sequenceRef = useRef<number>(1);
  const dismissTimerRef = useRef<any>(null);

  // In-Memory Multi-Gate Admitted Pass Set for Real-Time Cross-Device Blacklisting
  const admittedPassesSetRef = useRef<Set<string>>(new Set());
  const lastDeltaTimeRef = useRef<number>(Date.now() - 5 * 60 * 1000);

  // Clear in-memory duplicate blacklist & visible result when Krishna Super Admin resets attendance
  useEffect(() => {
    if (!resetNonce) return;
    admittedPassesSetRef.current.clear();
    lastDeltaTimeRef.current = Date.now();
    sequenceRef.current = 1;
    setLatestResult(null);
  }, [resetNonce]);

  // Keep in-memory cross-gate blacklist aligned with server admittedPassIds + unsynced local pending scans
  useEffect(() => {
    if (!preparedEvent) return;
    let cancelled = false;
    const syncBlacklist = async () => {
      const nextSet = new Set(
        (Array.isArray(preparedEvent.admittedPassIds) ? preparedEvent.admittedPassIds : [])
          .map((pid) => String(pid).toUpperCase())
      );
      if (activeEventId) {
        const pendingLocal = await getPendingOfflineScans(activeEventId);
        if (cancelled) return;
        pendingLocal.forEach((scan) => {
          if (scan.passId) nextSet.add(String(scan.passId).toUpperCase());
        });
      }
      admittedPassesSetRef.current = nextSet;
    };
    syncBlacklist();
    return () => {
      cancelled = true;
    };
  }, [preparedEvent, activeEventId]);

  // Auto-dismiss feedback timer (3.6s)
  useEffect(() => {
    if (latestResult) {
      setPhotoError(false);
      setShowPhotoModal(false);
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);

      dismissTimerRef.current = setTimeout(() => {
        setLatestResult(null);
      }, 3600);
    } else {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    }

    return () => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    };
  }, [latestResult]);

  // Real-Time Multi-Gate Cross-Device Delta Synchronization (Overlap-protected & network-adaptive)
  const deltaBusyRef = useRef<boolean>(false);
  const deltaAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isOnline || !activeEventId) return;

    let isSubscribed = true;
    const fetchDeltas = async () => {
      if (deltaBusyRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

      const authHeader = getScannerAuthHeader();
      if (!authHeader) return;

      deltaBusyRef.current = true;
      if (deltaAbortRef.current) deltaAbortRef.current.abort();
      const controller = new AbortController();
      deltaAbortRef.current = controller;

      try {
        const sinceTs = lastDeltaTimeRef.current;
        const deltaStarted = performance.now();
        const res = await fetch(`${API_BASE_URL}/api/admin/scanner/deltas?eventId=${encodeURIComponent(activeEventId)}&since=${sinceTs}`, {
          headers: { Authorization: authHeader },
          signal: controller.signal
        });
        recordNetworkLatency(performance.now() - deltaStarted, !res.ok && res.status >= 500);
        if (!res.ok) {
          const errData = await res.clone().json().catch(() => null);
          if (isScannerAuthFailure(res.status, errData)) {
            onAuthErrorRef.current?.(errData?.error || 'Station session expired or unassigned. Please unlock again.');
          }
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (isSubscribed && data.admittedPassIds && Array.isArray(data.admittedPassIds)) {
            data.admittedPassIds.forEach((pid: string) => admittedPassesSetRef.current.add(pid.toUpperCase()));
            if (data.serverTimestamp) {
              lastDeltaTimeRef.current = data.serverTimestamp - 1000;
            }
          }
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          recordNetworkLatency(2500, true);
        }
      } finally {
        deltaBusyRef.current = false;
      }
    };

    fetchDeltas();
    const baseDeltaMs = isSlowMobileConnection() ? 10000 : 5000;
    const intervalMs = baseDeltaMs + Math.floor(Math.random() * 1200);
    const interval = setInterval(fetchDeltas, intervalMs);
    return () => {
      isSubscribed = false;
      clearInterval(interval);
      if (deltaAbortRef.current) deltaAbortRef.current.abort();
    };
  }, [isOnline, activeEventId]);

  const processOnlineScan = useCallback(async (qrToken: string, scanLocalId: string) => {
    const authHeader = getScannerAuthHeader();
    const currentSeq = sequenceRef.current++;

    // 2500ms realistic 4G/E timeout before seamlessly failing over to instant Ed25519 offline check
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);
    const scanStartedAt = performance.now();

    let res: Response;
    try {
      res = await fetch(`${API_BASE_URL}/api/admin/scanner/scan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader
        },
        body: JSON.stringify({
          qrToken,
          eventId: activeEventId,
          deviceId,
          scanLocalId,
          stationNumber: stationNumber !== null && stationNumber !== undefined ? stationNumber : undefined,
          gate: selectedGate || undefined,
          deviceSequence: currentSeq,
          scannedAtDevice: new Date().toISOString()
        }),
        signal: controller.signal
      });
      recordNetworkLatency(performance.now() - scanStartedAt, res.status >= 500);
    } catch (fetchErr: any) {
      recordNetworkLatency(performance.now() - scanStartedAt, true);
      // Re-throw so handleQrDetected can failover to offline cryptographic check in < 5ms
      throw fetchErr;
    } finally {
      clearTimeout(timeoutId);
    }

    const data = await res.json().catch(() => ({ error: 'Invalid server response' }));

    if (!res.ok) {
      if (isScannerAuthFailure(res.status, data)) {
        onAuthErrorRef.current?.(data?.error || 'Station session expired or unauthorized. Please re-enter your 4-digit PIN.');
        return;
      }
      if (res.status >= 500 && (preparedEvent?.publicKey?.publicKeySpkiBase64 || preparedEvent?.roster)) {
        throw new Error(`Server returned ${res.status}`);
      }
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'INVALID_SIGNATURE',
        title: res.status >= 500 ? 'SERVER ERROR' : 'SCAN FAILED',
        message: data.error || data.message || `Server responded with error ${res.status}. Please try again.`,
        scannedByDevice: deviceId,
        scannedByOperator: 'Security Guard',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    if (data.liveStats) {
      setServerStats(data.liveStats);
    }

    if (data.result === 'VALID') {
      if (data.passId) {
        admittedPassesSetRef.current.add(String(data.passId).toUpperCase());
        recordAdmittedPass(data.passId);
      }
      playScanFeedback('VALID');
      const validResult: ScanDisplayResult = {
        type: 'VALID',
        title: 'ENTRY APPROVED',
        message: data.message || 'Pass verified and attendance marked.',
        passId: data.passId,
        inquiryId: data.inquiryId,
        seatNumber: data.seatNumber || null,
        coupleName: data.coupleName,
        couplePhoto: data.couplePhoto,
        isVip: data.isVip,
        vipCategory: data.vipCategory,
        freeSeatType: data.freeSeatType,
        tags: data.tags,
        zoneName: data.zoneName,
        gate: data.gate,
        phoneNumber: data.phoneNumber,
        slotName: currentProgram?.name,
        scannedByDevice: data.scannedByDevice || deviceId,
        scannedByOperator: data.scannedByOperator || 'Security Guard',
        stationNumber: data.stationNumber ?? stationNumber,
        stationGate: data.stationGate || selectedGate,
        stationAdmittedCount: data.stationAdmittedCount,
        stationQuota: data.stationQuota,
        timestamp: new Date().toLocaleTimeString()
      };
      setLatestResult(validResult);
      if (onPassAdmitted) {
        onPassAdmitted(data.stationAdmittedCount, validResult);
      }
      if (data.liveStats) {
        setServerStats(data.liveStats);
      } else {
        fetchServerStats();
      }
    } else if (data.result === 'ALREADY_SCANNED') {
      if (data.passId) {
        admittedPassesSetRef.current.add(String(data.passId).toUpperCase());
      }
      playScanFeedback('ALREADY_SCANNED');
      setLatestResult({
        type: 'ALREADY_SCANNED',
        title: 'ALREADY SCANNED (DUPLICATE)',
        message: `This pass was already checked in at ${
          data.firstScannedAt ? new Date(data.firstScannedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'an earlier time'
        }.`,
        passId: data.passId,
        inquiryId: data.inquiryId,
        seatNumber: data.seatNumber || null,
        coupleName: data.coupleName,
        couplePhoto: data.couplePhoto,
        isVip: data.isVip,
        vipCategory: data.vipCategory,
        freeSeatType: data.freeSeatType,
        tags: data.tags,
        zoneName: data.zoneName,
        gate: data.gate,
        phoneNumber: data.phoneNumber,
        scannedByDevice: data.scannedByDevice || 'Gate Scanner',
        scannedByOperator: data.scannedByOperator || 'Security Guard',
        firstScannedAt: data.firstScannedAt,
        scanCount: data.scanCount || 2,
        stationNumber: data.currentStationNumber ?? stationNumber,
        stationGate: data.currentStationGate || selectedGate,
        timestamp: new Date().toLocaleTimeString()
      });
    } else if (data.result === 'TIER_MISMATCH') {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'TIER_MISMATCH',
        title: 'WRONG GATE — TIER MISMATCH',
        message: data.message || `Pass is for ${data.attendeeTier || 'another tier'}. Direct attendee to ${data.assignedGate || 'their assigned gate'}.`,
        passId: data.passId,
        inquiryId: data.inquiryId,
        seatNumber: data.seatNumber || null,
        coupleName: data.coupleName,
        couplePhoto: data.couplePhoto,
        isVip: data.isVip,
        attendeeTier: data.attendeeTier,
        assignedGate: data.assignedGate,
        stationNumber: data.stationNumber ?? stationNumber,
        stationGate: data.stationGate || selectedGate,
        scannedByDevice: deviceId,
        scannedByOperator: 'Security Guard',
        timestamp: new Date().toLocaleTimeString()
      });
    } else if (data.result === 'QUOTA_EXCEEDED') {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'QUOTA_EXCEEDED',
        title: 'SCANNER QUOTA REACHED',
        message: data.message || `Scanner capacity limit reached (${data.quota}/${data.quota}). Direct attendee to adjacent gate.`,
        stationNumber: data.stationNumber ?? stationNumber,
        stationGate: data.stationGate || selectedGate,
        stationQuota: data.quota,
        stationAdmittedCount: data.admittedCount,
        scannedByDevice: deviceId,
        scannedByOperator: 'Security Guard',
        timestamp: new Date().toLocaleTimeString()
      });
    } else if (data.result === 'WRONG_EVENT') {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'WRONG_EVENT',
        title: 'OLD SEMINAR PASS / WRONG BATCH',
        message: data.message || `Pass is registered for '${data.registeredForEvent || 'another session'}', not the current batch.`,
        passId: data.passId,
        inquiryId: data.inquiryId,
        seatNumber: data.seatNumber || null,
        coupleName: data.coupleName,
        couplePhoto: data.couplePhoto,
        isVip: data.isVip,
        vipCategory: data.vipCategory,
        freeSeatType: data.freeSeatType,
        tags: data.tags,
        zoneName: data.zoneName,
        gate: data.gate,
        phoneNumber: data.phoneNumber,
        scannedByDevice: deviceId,
        scannedByOperator: 'Security Guard',
        timestamp: new Date().toLocaleTimeString()
      });
    } else if (data.result === 'REVOKED') {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'INVALID_SIGNATURE',
        title: 'PASS CANCELLED / REVOKED',
        message: data.message || 'This pass has been cancelled or revoked.',
        passId: data.passId,
        scannedByDevice: deviceId,
        scannedByOperator: 'Gate Staff',
        timestamp: new Date().toLocaleTimeString()
      });
    } else if (data.result === 'UNKNOWN_PASS') {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'INVALID_SIGNATURE',
        title: 'PASS NOT FOUND',
        message: data.message || 'Pass record not found in system.',
        scannedByDevice: deviceId,
        scannedByOperator: 'Gate Staff',
        timestamp: new Date().toLocaleTimeString()
      });
    } else if (data.result === 'INVALID_SIGNATURE') {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'INVALID_SIGNATURE',
        title: 'INVALID PASS SIGNATURE',
        message: data.message || 'Cryptographic signature is invalid or tampered.',
        scannedByDevice: deviceId,
        scannedByOperator: 'Gate Staff',
        timestamp: new Date().toLocaleTimeString()
      });
    } else {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'INVALID_SIGNATURE',
        title: data.result || 'SCAN REJECTED',
        message: data.message || data.error || 'Scan could not be processed.',
        scannedByDevice: deviceId,
        scannedByOperator: 'Gate Staff',
        timestamp: new Date().toLocaleTimeString()
      });
    }
  }, [activeEventId, currentProgram?.name, deviceId, fetchServerStats, recordAdmittedPass, setServerStats]);

  const processOfflineScan = useCallback(async (qrToken: string, existingScanLocalId?: string) => {
    if (!preparedEvent || (!preparedEvent.publicKey?.publicKeySpkiBase64 && !preparedEvent.roster)) {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'INVALID_SIGNATURE',
        title: 'OFFLINE ROSTER MISSING',
        message: 'This device has not downloaded offline event keys. Connect to network and click Prepare Offline.',
        scannedByDevice: deviceId,
        scannedByOperator: 'Gate Staff (Offline)',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    const verifyResult = await verifyQrTokenOffline(
      qrToken,
      preparedEvent.publicKey?.publicKeySpkiBase64 || '',
      preparedEvent.roster
    );
    if (!verifyResult.valid || !verifyResult.payload) {
      playScanFeedback('INVALID');
      const isCryptoUnavailable = verifyResult.error === 'CRYPTO_UNAVAILABLE';
      setLatestResult({
        type: 'INVALID_SIGNATURE',
        title: isCryptoUnavailable ? 'OFFLINE CRYPTO NOT SUPPORTED' : 'SIGNATURE VERIFICATION FAILED',
        message: verifyResult.message || `Cryptographic check failed: ${verifyResult.error || 'Invalid token'}`,
        scannedByDevice: deviceId,
        scannedByOperator: 'Gate Staff (Offline)',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    const payload = verifyResult.payload;

    const allowedOfflineEventIds = preparedEvent.validEventIds?.length
      ? preparedEvent.validEventIds
      : [activeEventId];
    if (payload.eventId && !allowedOfflineEventIds.includes(payload.eventId)) {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'WRONG_EVENT',
        title: 'WRONG EVENT BATCH',
        message: 'Pass belongs to a different seminar date or batch.',
        passId: payload.passId,
        scannedByDevice: deviceId,
        scannedByOperator: 'Gate Staff (Offline)',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    if (Array.isArray(preparedEvent.revokedPassIds) && preparedEvent.revokedPassIds.includes(payload.passId)) {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'INVALID_SIGNATURE',
        title: 'PASS CANCELLED / REVOKED',
        message: 'This pass has been cancelled or revoked in the cached gate roster.',
        passId: payload.passId,
        scannedByDevice: deviceId,
        scannedByOperator: 'Gate Staff (Offline)',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    const isLocalDup = await isPassScannedOnThisDevice(activeEventId, payload.passId);
    const isMeshDup = admittedPassesSetRef.current.has(payload.passId.toUpperCase());
    const rosterItem = preparedEvent?.roster?.[payload.passId];

    if (isLocalDup || isMeshDup) {
      playScanFeedback('ALREADY_SCANNED');
      setLatestResult({
        type: 'ALREADY_SCANNED',
        title: isMeshDup ? 'ALREADY ADMITTED AT ANOTHER GATE' : 'ALREADY SCANNED ON THIS DEVICE',
        message: isMeshDup
          ? 'Cross-Gate Warning: This pass was already admitted at another entrance gate.'
          : 'Pass has already been admitted through this scanner device.',
        passId: payload.passId,
        inquiryId: rosterItem?.inquiryId,
        coupleName: rosterItem?.coupleName,
        couplePhoto: rosterItem?.couplePhoto,
        isVip: rosterItem?.isVip,
        vipCategory: (rosterItem as any)?.vipCategory,
        freeSeatType: (rosterItem as any)?.freeSeatType,
        tags: (rosterItem as any)?.tags,
        zoneName: (rosterItem as any)?.zoneName,
        gate: (rosterItem as any)?.gate,
        phoneNumber: rosterItem?.phoneNumber,
        scannedByDevice: deviceId,
        scannedByOperator: isMeshDup ? 'Gate Mesh Warning' : 'Gate Staff (Offline)',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    if (stationQuota && stationQuota > 0 && (stationAdmittedCount ?? 0) >= stationQuota) {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'QUOTA_EXCEEDED',
        title: 'SCANNER QUOTA REACHED',
        message: `Scanner limit (${stationQuota}/${stationQuota}) reached. Direct attendee to adjacent gate.`,
        passId: payload.passId,
        inquiryId: rosterItem?.inquiryId,
        coupleName: rosterItem?.coupleName,
        couplePhoto: rosterItem?.couplePhoto,
        stationNumber: stationNumber ?? null,
        stationGate: selectedGate || null,
        stationQuota,
        stationAdmittedCount: stationAdmittedCount ?? 0,
        scannedByDevice: deviceId,
        scannedByOperator: 'Gate Staff (Offline)',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    const restrictionCheck = isOfflineCategoryAndGateAllowed(
      rosterItem,
      allowedTiers,
      selectedGate,
      preparedEvent
    );
    if (!restrictionCheck.allowed) {
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'TIER_MISMATCH',
        title: 'WRONG GATE / TIER MISMATCH',
        message: restrictionCheck.message || 'This pass category is not permitted on this scanner.',
        passId: payload.passId,
        inquiryId: rosterItem?.inquiryId,
        coupleName: rosterItem?.coupleName,
        couplePhoto: rosterItem?.couplePhoto,
        isVip: rosterItem?.isVip,
        attendeeTier: rosterItem?.zoneName || rosterItem?.tierCode || 'General',
        assignedGate: rosterItem?.gate || undefined,
        stationGate: selectedGate || undefined,
        stationNumber: stationNumber ?? null,
        gate: rosterItem?.gate || undefined,
        phoneNumber: rosterItem?.phoneNumber,
        scannedByDevice: deviceId,
        scannedByOperator: 'Gate Staff (Offline)',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    const currentSeq = sequenceRef.current++;
    const newScan: OfflineScan = {
      scanLocalId: existingScanLocalId || `SCN-${deviceId}-${Date.now()}`,
      qrToken,
      passId: payload.passId,
      eventId: activeEventId,
      deviceId,
      stationNumber: stationNumber ?? null,
      gate: selectedGate || null,
      deviceSequence: currentSeq,
      scannedAtDevice: new Date().toISOString(),
      syncStatus: 'PENDING',
      coupleName: rosterItem?.coupleName,
      inquiryId: rosterItem?.inquiryId
    };

    await saveOfflineScan(newScan);
    await refreshLocalStats();
    admittedPassesSetRef.current.add(payload.passId.toUpperCase());
    recordAdmittedPass(payload.passId);

    playScanFeedback('VALID');
    const offlineValidResult: ScanDisplayResult = {
      type: 'VALID_OFFLINE',
      title: 'ENTRY APPROVED (OFFLINE)',
      message: 'Offline pass signature / roster digest verified. Saved to local device.',
      passId: payload.passId,
      inquiryId: rosterItem?.inquiryId,
      coupleName: rosterItem?.coupleName || 'Verified Attendee',
      couplePhoto: rosterItem?.couplePhoto || null,
      isVip: rosterItem?.isVip || false,
      vipCategory: (rosterItem as any)?.vipCategory,
      freeSeatType: (rosterItem as any)?.freeSeatType,
      tags: (rosterItem as any)?.tags,
      zoneName: (rosterItem as any)?.zoneName,
      gate: (rosterItem as any)?.gate,
      phoneNumber: rosterItem?.phoneNumber || '',
      slotName: currentProgram?.name,
      scannedByDevice: deviceId,
      scannedByOperator: 'Gate Staff (Offline)',
      timestamp: new Date().toLocaleTimeString()
    };
    setLatestResult(offlineValidResult);
    if (onPassAdmitted) {
      onPassAdmitted(undefined, offlineValidResult);
    }
  }, [activeEventId, allowedTiers, currentProgram?.name, deviceId, onPassAdmitted, preparedEvent, recordAdmittedPass, refreshLocalStats, selectedGate, stationAdmittedCount, stationNumber, stationQuota]);

  const handleQrDetected = useCallback(async (rawQrToken: string) => {
    const scanLocalId = `SCN-${deviceId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const hasOfflineRoster = Boolean(
      preparedEvent && (preparedEvent.publicKey?.publicKeySpkiBase64 || preparedEvent.roster)
    );

    try {
      // When venue network is down or severely congested (>1.3s/timeout) and local Ed25519 cache is ready,
      // admit immediately in <10ms and sync batched scans automatically once signal stabilizes.
      if (isOnline && !(isNetworkDegraded() && hasOfflineRoster)) {
        try {
          await processOnlineScan(rawQrToken, scanLocalId);
          return;
        } catch (netErr: any) {
          // If 4G/E network drops, times out, or returns 5xx at the gate, fail open to offline verification
          if (hasOfflineRoster) {
            console.warn('[Scanner] Network error during scan, failing over to offline cryptographic validation:', netErr?.message);
            await processOfflineScan(rawQrToken, scanLocalId);
            return;
          }
          throw netErr;
        }
      } else {
        await processOfflineScan(rawQrToken, scanLocalId);
      }
    } catch (err: any) {
      console.error('Scan processing error:', err);
      playScanFeedback('INVALID');
      setLatestResult({
        type: 'INVALID_SIGNATURE',
        title: 'Scan Error',
        message: err?.name === 'AbortError'
          ? 'Network is very slow (E/2G). Please tap "Prepare Offline" once when signal returns to scan instantaneously.'
          : (err.message || 'Error processing scan token.'),
        scannedByDevice: deviceId,
        scannedByOperator: 'Gate Staff',
        timestamp: new Date().toLocaleTimeString()
      });
    }
  }, [isOnline, processOnlineScan, processOfflineScan, deviceId, preparedEvent]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim() || !activeEventId) return;

    setManualLoading(true);
    const manualController = new AbortController();
    const manualTimeout = setTimeout(() => manualController.abort(), 4500);
    try {
      const authHeader = getScannerAuthHeader();
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/manual`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader
        },
        body: JSON.stringify({
          identifier: manualCode.trim(),
          eventId: activeEventId,
          deviceId,
          stationNumber: stationNumber || undefined,
          gate: selectedGate || undefined
        }),
        signal: manualController.signal
      });
      clearTimeout(manualTimeout);

      const data = await res.json().catch(() => ({ error: 'Invalid server response' }));

      if (!res.ok) {
        if (isScannerAuthFailure(res.status, data)) {
          onAuthErrorRef.current?.(data?.error || 'Station session expired or unauthorized. Please re-enter your 4-digit PIN.');
          return;
        }
        if (res.status >= 500) {
          throw new Error(data?.error || `Server error ${res.status}`);
        }
      }

      if (data.liveStats) {
        setServerStats(data.liveStats);
      }

      if (data.result === 'VALID') {
        playScanFeedback('VALID');
        if (data.passId) {
          admittedPassesSetRef.current.add(String(data.passId).toUpperCase());
          recordAdmittedPass(data.passId);
        }
        const manualValidResult: ScanDisplayResult = {
          type: 'VALID',
          title: 'MANUAL ENTRY APPROVED',
          message: data.message || 'Pass verified and attendance marked in database.',
          passId: data.passId,
          inquiryId: data.inquiryId,
          seatNumber: data.seatNumber || null,
          coupleName: data.coupleName,
          couplePhoto: data.couplePhoto,
          isVip: data.isVip,
          vipCategory: data.vipCategory,
          freeSeatType: data.freeSeatType,
          tags: data.tags,
          zoneName: data.zoneName,
          gate: data.gate,
          phoneNumber: data.phoneNumber,
          slotName: currentProgram?.name,
          scannedByDevice: data.scannedByDevice || deviceId,
          scannedByOperator: data.scannedByOperator || 'Admin',
          stationNumber: data.stationNumber || stationNumber || null,
          stationGate: data.stationGate || selectedGate || null,
          stationAdmittedCount: data.stationAdmittedCount,
          stationQuota: data.stationQuota,
          timestamp: new Date().toLocaleTimeString()
        };
        setLatestResult(manualValidResult);
        if (onPassAdmitted) {
          onPassAdmitted(data.stationAdmittedCount, manualValidResult);
        }
        setManualCode('');
        if (data.liveStats) {
          setServerStats(data.liveStats);
        } else {
          fetchServerStats();
        }
      } else if (data.result === 'TIER_MISMATCH') {
        playScanFeedback('INVALID');
        setLatestResult({
          type: 'TIER_MISMATCH',
          title: 'WRONG GATE / TIER MISMATCH',
          message: data.message || 'Attendee belongs to a different gate.',
          passId: data.passId,
          inquiryId: data.inquiryId,
          seatNumber: data.seatNumber || null,
          coupleName: data.coupleName,
          couplePhoto: data.couplePhoto,
          isVip: data.isVip,
          attendeeTier: data.attendeeTier,
          assignedGate: data.assignedGate,
          stationGate: data.stationGate || selectedGate,
          stationNumber: data.stationNumber || stationNumber,
          gate: data.assignedGate,
          phoneNumber: data.phoneNumber,
          scannedByDevice: deviceId,
          scannedByOperator: 'Gate Staff',
          timestamp: new Date().toLocaleTimeString()
        });
      } else if (data.result === 'QUOTA_EXCEEDED') {
        playScanFeedback('INVALID');
        setLatestResult({
          type: 'QUOTA_EXCEEDED',
          title: 'SCANNER CAPACITY REACHED',
          message: data.message || 'Scanner station has reached capacity limit.',
          stationNumber: data.stationNumber || stationNumber,
          stationQuota: data.quota,
          scannedByDevice: deviceId,
          timestamp: new Date().toLocaleTimeString()
        });
      } else if (data.result === 'WRONG_EVENT') {
        playScanFeedback('INVALID');
        setLatestResult({
          type: 'WRONG_EVENT',
          title: 'OLD SEMINAR / WRONG BATCH',
          message: data.message || 'This pass was registered for a different seminar.',
          passId: data.passId,
          inquiryId: data.inquiryId,
          seatNumber: data.seatNumber || null,
          coupleName: data.coupleName,
          couplePhoto: data.couplePhoto,
          isVip: data.isVip,
          phoneNumber: data.phoneNumber,
          registeredForEvent: data.registeredForEvent,
          registeredForDate: data.registeredForDate,
          scannedByDevice: deviceId,
          timestamp: new Date().toLocaleTimeString()
        });
      } else if (data.result === 'ALREADY_SCANNED') {
        if (data.passId) {
          admittedPassesSetRef.current.add(String(data.passId).toUpperCase());
        }
        playScanFeedback('ALREADY_SCANNED');
        setLatestResult({
          type: 'ALREADY_SCANNED',
          title: 'ALREADY SCANNED (DUPLICATE)',
          message: data.message || 'Pass was previously checked in.',
          passId: data.passId,
          inquiryId: data.inquiryId,
          seatNumber: data.seatNumber || null,
          coupleName: data.coupleName,
          couplePhoto: data.couplePhoto,
          isVip: data.isVip,
          vipCategory: data.vipCategory,
          freeSeatType: data.freeSeatType,
          tags: data.tags,
          zoneName: data.zoneName,
          gate: data.gate,
          phoneNumber: data.phoneNumber,
          scannedByDevice: data.scannedByDevice || 'Gate Scanner',
          scannedByOperator: data.scannedByOperator || 'Gate Staff',
          firstScannedAt: data.firstScannedAt,
          timestamp: new Date().toLocaleTimeString()
        });
      } else {
        playScanFeedback('INVALID');
        setLatestResult({
          type: 'INVALID_SIGNATURE',
          title: 'REGISTRATION NOT FOUND',
          message: data.message || 'No matching Registration No, Phone, or Pass ID found.',
          scannedByDevice: deviceId,
          scannedByOperator: 'Admin',
          timestamp: new Date().toLocaleTimeString()
        });
      }
    } catch (err: any) {
      // Offline Roster Fallback (Zero network / Dead Phone / Lost Pass)
      const cleanUpper = manualCode.trim().toUpperCase();
      const cleanDigits = manualCode.replace(/\D/g, '');
      let matchedItem: any = null;
      let matchedPassId: string | null = null;

      if (preparedEvent?.roster) {
        for (const [pid, item] of Object.entries(preparedEvent.roster)) {
          if (
            pid.toUpperCase() === cleanUpper ||
            item.passId?.toUpperCase() === cleanUpper ||
            item.inquiryId?.toUpperCase() === cleanUpper
          ) {
            matchedItem = item;
            matchedPassId = pid;
            break;
          }
          if (cleanDigits.length >= 10 && item.phoneNumber && item.phoneNumber.replace(/\D/g, '').endsWith(cleanDigits.slice(-10))) {
            matchedItem = item;
            matchedPassId = pid;
            break;
          }
        }
      }

      if (matchedItem && matchedPassId) {
        const isLocalDup = await isPassScannedOnThisDevice(activeEventId, matchedPassId);
        const isMeshDup = admittedPassesSetRef.current.has(matchedPassId.toUpperCase());

        if (isLocalDup || isMeshDup) {
          playScanFeedback('ALREADY_SCANNED');
          setLatestResult({
            type: 'ALREADY_SCANNED',
            title: isMeshDup ? 'ALREADY ADMITTED AT ANOTHER GATE' : 'ALREADY SCANNED ON THIS DEVICE',
            message: 'Pass was previously checked in.',
            passId: matchedPassId,
            inquiryId: matchedItem.inquiryId,
            coupleName: matchedItem.coupleName,
            couplePhoto: matchedItem.couplePhoto,
            isVip: matchedItem.isVip,
            zoneName: matchedItem.zoneName,
            gate: matchedItem.gate,
            phoneNumber: matchedItem.phoneNumber,
            scannedByDevice: deviceId,
            scannedByOperator: 'Gate Staff (Offline Roster)',
            timestamp: new Date().toLocaleTimeString()
          });
          return;
        }

        const currentSeq = sequenceRef.current++;
        const newScan: OfflineScan = {
          scanLocalId: `SCN-MANUAL-${deviceId}-${Date.now()}`,
          qrToken: `MANUAL-${matchedPassId}`,
          passId: matchedPassId,
          eventId: activeEventId,
          deviceId,
          stationNumber: stationNumber ?? null,
          gate: selectedGate || null,
          deviceSequence: currentSeq,
          scannedAtDevice: new Date().toISOString(),
          syncStatus: 'PENDING',
          coupleName: matchedItem.coupleName,
          inquiryId: matchedItem.inquiryId
        };
        await saveOfflineScan(newScan);
        await refreshLocalStats();
        admittedPassesSetRef.current.add(matchedPassId.toUpperCase());
        recordAdmittedPass(matchedPassId);

        playScanFeedback('VALID');
        setLatestResult({
          type: 'VALID_OFFLINE',
          title: 'OFFLINE ROSTER VERIFIED',
          message: 'Found in offline gate roster. Attendance marked locally.',
          passId: matchedPassId,
          inquiryId: matchedItem.inquiryId,
          coupleName: matchedItem.coupleName,
          couplePhoto: matchedItem.couplePhoto,
          isVip: matchedItem.isVip,
          vipCategory: matchedItem.vipCategory,
          freeSeatType: matchedItem.freeSeatType,
          tags: matchedItem.tags,
          zoneName: matchedItem.zoneName,
          gate: matchedItem.gate,
          phoneNumber: matchedItem.phoneNumber,
          slotName: currentProgram?.name,
          scannedByDevice: deviceId,
          scannedByOperator: 'Gate Staff (Offline)',
          timestamp: new Date().toLocaleTimeString()
        });
        setManualCode('');
        return;
      }

      toast.error(`Manual lookup failed: ${err.message || 'Check network or roster'}`);
    } finally {
      clearTimeout(manualTimeout);
      setManualLoading(false);
    }
  };

  return {
    latestResult,
    setLatestResult,
    photoError,
    setPhotoError,
    showPhotoModal,
    setShowPhotoModal,
    manualCode,
    setManualCode,
    manualLoading,
    handleQrDetected,
    handleManualSubmit
  };
}
