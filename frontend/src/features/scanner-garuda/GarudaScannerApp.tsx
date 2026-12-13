'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { API_BASE_URL } from '../../config';
import { useScannerCamera } from '../admin/scanner/hooks/useScannerCamera';
import { useScanProcessor } from '../admin/scanner/hooks/useScanProcessor';
import { useScannerStats } from '../admin/scanner/hooks/useScannerStats';
import { useRecentAdmissions, clearStoredRecentAdmissions } from '../admin/scanner/hooks/useRecentAdmissions';
import { CameraViewport } from '../admin/scanner/components/CameraViewport';
import { ScanResultCard } from '../admin/scanner/components/ScanResultCard';
import { ExpandedPhotoModal } from '../admin/scanner/components/ExpandedPhotoModal';
import { ManualEntryForm } from '../admin/scanner/components/ManualEntryForm';
import { RecentAdmissionsCard } from '../admin/scanner/components/RecentAdmissionsCard';
import { ScannerStationData, ScanDisplayResult } from '../admin/scanner/types';
import { ShieldCheckIcon, RefreshCwIcon, AlertTriangleIcon, LightbulbIcon } from '../../components/Icons';
import {
  isGarudaTokenValidForContext,
  clearGarudaSessionState,
  isScannerAuthFailure,
  normalizeLast10Phone
} from '../admin/scanner/utils/scannerAuth';

const GARUDA_SESSION_EVENT_KEY = 'edkl_garuda_session_event';

// A station session is valid only when its token matches the event, station, and optional URL phone.
// Expired tokens stay usable strictly while offline so a guard is never locked out mid-shift.
function hasValidGarudaSession(
  eventId: string,
  expectedPhone?: string | null,
  expectedEventIds?: string[]
): boolean {
  if (typeof window === 'undefined' || !eventId) return false;
  const token = localStorage.getItem('edkl_garuda_token') || sessionStorage.getItem('edkl_garuda_token') || '';
  const savedStation = localStorage.getItem('edkl_garuda_station');
  const savedStationNum = savedStation && !isNaN(Number(savedStation)) ? Number(savedStation) : null;
  if (!token || !savedStationNum) return false;

  const eventCandidates = Array.from(new Set([eventId, ...(expectedEventIds || [])].filter(Boolean)));
  const storedSessionEvent = localStorage.getItem(GARUDA_SESSION_EVENT_KEY);
  if (storedSessionEvent && !eventCandidates.includes(storedSessionEvent)) {
    return false;
  }

  // The login for this exact event key already bound the token to the server's canonical event id,
  // so only compare token.eventId when there is no stored session event (legacy sessions).
  const check = isGarudaTokenValidForContext(token, {
    expectedEventIds: storedSessionEvent ? [] : eventCandidates,
    expectedPhone,
    expectedStationNumber: savedStationNum,
    allowExpiredOffline: true
  });
  return check.valid;
}

export const GarudaScannerApp: React.FC = () => {
  const searchParams = useSearchParams();

  // 1. URL Query Parameters
  const paramPhone = searchParams.get('phone') || searchParams.get('mobile');
  const paramEvent = searchParams.get('event') || searchParams.get('eventId');

  // Active Event (resolve from /api/programs/options so live event remains visible after 8:30 PM start time)
  const [availableEvents, setAvailableEvents] = useState<Array<{ id: string; slug?: string; name: string; date?: string; status?: string }>>([]);
  const [activeEventId, setActiveEventId] = useState<string>(() => {
    if (paramEvent) return paramEvent;
    if (typeof window !== 'undefined') {
      return localStorage.getItem('edkl_garuda_active_event') || '';
    }
    return '';
  });

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE_URL}/api/programs/options`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        // Gate scanning is for today's event: drop past events (yesterday kept for shows running past midnight IST)
        // and list the nearest date first so a new device defaults to the live event.
        const yesterdayIst = new Date(Date.now() - 24 * 60 * 60 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        const list = (Array.isArray(data) ? data : data?.programs || data?.events || [])
          .filter((e: any) => e?.id && e.status !== 'completed' && e.status !== 'archived' && e.date !== 'TBD' && e.date !== 'TBA')
          .filter((e: any) => !/^\d{4}-\d{2}-\d{2}$/.test(String(e.date || '')) || e.date >= yesterdayIst)
          .sort((a: any, b: any) => String(a.date || '').localeCompare(String(b.date || '')));
        setAvailableEvents(list);
        if (!paramEvent && list.length > 0) {
          setActiveEventId((prev) => {
            const keepPrev = prev && list.some((e: any) => e.id === prev);
            const nextId = keepPrev ? prev : list[0].id;
            try {
              localStorage.setItem('edkl_garuda_active_event', nextId);
            } catch (_) {}
            return nextId;
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [paramEvent]);

  const activeEventMeta = useMemo(
    () =>
      availableEvents.find(
        (e) => e.id === activeEventId || e.slug === activeEventId || e.date === activeEventId
      ),
    [availableEvents, activeEventId]
  );

  const activeEventAliases = useMemo(
    () =>
      Array.from(
        new Set(
          [activeEventId, activeEventMeta?.id, activeEventMeta?.slug, activeEventMeta?.date].filter(
            (v): v is string => Boolean(v)
          )
        )
      ),
    [activeEventId, activeEventMeta]
  );

  // Guard & Station States from Storage
  const [stationNumber, setStationNumber] = useState<number | null>(() => {
    if (typeof window !== 'undefined') {
      if (hasValidGarudaSession(activeEventId, paramPhone)) {
        const saved = localStorage.getItem('edkl_garuda_station');
        if (saved && !isNaN(Number(saved))) return Number(saved);
      }
      if (activeEventId) {
        clearGarudaSessionState(activeEventId);
      }
    }
    return null;
  });

  const [currentStation, setCurrentStation] = useState<ScannerStationData | null>(() => {
    if (typeof window !== 'undefined' && activeEventId) {
      try {
        const cached = localStorage.getItem(`edkl_garuda_station_data_${activeEventId}`);
        return cached ? JSON.parse(cached) : null;
      } catch {
        return null;
      }
    }
    return null;
  });
  const [operatorName, setOperatorName] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('edkl_garuda_operator_name') || '';
    }
    return '';
  });
  const [operatorPhone, setOperatorPhone] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('edkl_garuda_operator_phone') || '';
    }
    return '';
  });

  // Login Form States (Mobile + PIN only)
  const [inputMobile, setInputMobile] = useState<string>(() => {
    if (paramPhone) return paramPhone.replace(/\D/g, '').slice(-10);
    if (typeof window !== 'undefined') {
      return localStorage.getItem('edkl_garuda_guard_mobile') || '';
    }
    return '';
  });
  const [inputPin, setInputPin] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');
  const [loginLoading, setLoginLoading] = useState<boolean>(false);
  // Real-Time Station Admitted Counter State (Resets accurately when Super Admin resets station)
  const [liveAdmittedCount, setLiveAdmittedCount] = useState<number>(0);

  const effectiveDeviceId = `GARUDA-${stationNumber ? String(stationNumber).padStart(2, '0') : 'INIT'}-${operatorPhone || 'SEC'}`;

  useEffect(() => {
    const cleanParamPhone = normalizeLast10Phone(paramPhone);
    if (!stationNumber && cleanParamPhone.length === 10) {
      setInputMobile(cleanParamPhone);
    }
  }, [paramPhone, stationNumber]);

  const handleAuthFailure = useCallback((reasonMsg?: string) => {
    clearGarudaSessionState(activeEventId);
    setStationNumber(null);
    setCurrentStation(null);
    setLiveAdmittedCount(0);
    setInputPin('');
    setLoginError(
      reasonMsg ||
        'Station session expired or unauthorized for this event. Enter your 4-digit PIN to unlock (any offline scans remain safely saved on device).'
    );
  }, [activeEventId]);

  // Fetch Station Details once authenticated
  const loadStationDetails = useCallback(async () => {
    if (!stationNumber || !activeEventId) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const savedToken = typeof window !== 'undefined'
        ? localStorage.getItem('edkl_garuda_token') || sessionStorage.getItem('edkl_garuda_token') || ''
        : '';
      if (!savedToken) {
        handleAuthFailure('No active station token found. Please enter your 4-digit PIN.');
        return;
      }

      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/stations?eventId=${encodeURIComponent(activeEventId)}`, {
        headers: { Authorization: `Bearer ${savedToken}` }
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        if (isScannerAuthFailure(res.status, errData)) {
          handleAuthFailure(errData?.error || 'Station access expired or unassigned. Please enter your 4-digit PIN.');
        }
        return;
      }

      const data = await res.json();
      if (data.stations && Array.isArray(data.stations)) {
        const found = data.stations.find((s: ScannerStationData) => s.stationNumber === stationNumber);
        if (!found) {
          handleAuthFailure(`Station #${stationNumber} is no longer assigned for this event. Please re-enter PIN.`);
          return;
        }
        if ((found as any).status === 'PAUSED') {
          handleAuthFailure(`Station #${stationNumber} (${found.gate || 'Gate'}) is currently PAUSED by Super Admin.`);
          return;
        }
        setCurrentStation(found);
        try {
          localStorage.setItem(`edkl_garuda_station_data_${activeEventId}`, JSON.stringify(found));
        } catch (_) {}
        if (found.operatorName && !operatorName) setOperatorName(found.operatorName);
        if (found.operatorPhone) {
          setOperatorPhone(found.operatorPhone);
          try {
            localStorage.setItem('edkl_garuda_operator_phone', found.operatorPhone);
          } catch (_) {}
        }
      }
    } catch (_) {
    }
  }, [activeEventId, stationNumber, operatorName, handleAuthFailure]);

  useEffect(() => {
    loadStationDetails();
  }, [loadStationDetails]);

  // Handle Guard Station Login via Mobile Number + PIN ONLY
  const handleStationLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    const cleanPhone = inputMobile.replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length !== 10) {
      setLoginError('Please enter a valid 10-digit mobile number.');
      return;
    }
    const cleanPin = inputPin.trim();
    if (!cleanPin) {
      setLoginError('Please enter the 4-digit Station Security PIN.');
      return;
    }

    setLoginLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/stations/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: activeEventId,
          mobile: cleanPhone,
          pin: cleanPin,
          deviceId: `GARUDA-GUARD-${cleanPhone}`
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setLoginError(data.error || 'Authentication failed. Please verify your mobile number and PIN.');
        return;
      }

      const stNum = data.station?.stationNumber;
      if (!stNum) {
        setLoginError('Station details could not be resolved for this account.');
        return;
      }

      // Store authenticated session (strictly isolated under Garuda token key)
      if (typeof window !== 'undefined') {
        localStorage.setItem('edkl_garuda_token', data.token);
        sessionStorage.setItem('edkl_garuda_token', data.token);
        localStorage.setItem('edkl_garuda_station', String(stNum));
        localStorage.setItem(GARUDA_SESSION_EVENT_KEY, activeEventId);
        localStorage.setItem('edkl_garuda_active_event', activeEventId);
        localStorage.setItem('edkl_garuda_guard_mobile', cleanPhone);
        if (data.station?.operatorName) {
          localStorage.setItem('edkl_garuda_operator_name', data.station.operatorName);
        }
        if (data.station?.operatorPhone) {
          localStorage.setItem('edkl_garuda_operator_phone', data.station.operatorPhone);
        }
      }

      setStationNumber(stNum);
      setCurrentStation(data.station);
      try {
        localStorage.setItem(`edkl_garuda_station_data_${activeEventId}`, JSON.stringify(data.station));
      } catch (_) {}
      if (data.station?.operatorName) setOperatorName(data.station.operatorName);
      if (data.station?.operatorPhone) setOperatorPhone(data.station.operatorPhone);
    } catch (err: any) {
      setLoginError(err.message || 'Network error while authenticating station.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogoutStation = () => {
    if (confirm('Disconnect from this station and return to login?')) {
      setStationNumber(null);
      setCurrentStation(null);
      setLiveAdmittedCount(0);
      setInputPin('');
      setLoginError('');
      clearStoredRecentAdmissions(activeEventId);
      clearGarudaSessionState(activeEventId);
    }
  };

  // Scanner Stats & Sync Hook
  const {
    isOnline,
    preparedEvent,
    isPrepping,
    pendingCount,
    isSyncing,
    serverStats,
    resetNonce,
    refreshLocalStats,
    fetchServerStats,
    setServerStats,
    handlePrepareOffline,
    handleSyncScans
  } = useScannerStats(activeEventId, Boolean(stationNumber), {
    stationNumber,
    gate: currentStation?.gate || null,
    deviceId: effectiveDeviceId,
    onAuthError: handleAuthFailure
  });

  // Return to PIN login when the saved station session belongs to another event, another phone, or its token expired.
  // Pending offline scans stay in IndexedDB and auto-sync after the guard unlocks again.
  useEffect(() => {
    if (!stationNumber) return;
    const enforceSession = () => {
      if (hasValidGarudaSession(activeEventId, paramPhone, activeEventAliases)) return;
      handleAuthFailure('Station session expired or switched event/guard. Please enter your 4-digit PIN.');
    };
    enforceSession();
    const timer = setInterval(enforceSession, 60 * 1000);
    return () => clearInterval(timer);
  }, [activeEventId, activeEventAliases, paramPhone, stationNumber, handleAuthFailure]);

  // Sync admitted count from station (respecting 0 on fresh/reset station)
  useEffect(() => {
    if (currentStation && typeof currentStation.admittedCount === 'number') {
      setLiveAdmittedCount((prev) =>
        currentStation.admittedCount === 0 ? 0 : Math.max(prev, currentStation.admittedCount)
      );
    }
  }, [currentStation]);

  // Refresh station counters immediately whenever Krishna Admin triggers a reset or server attendance changes
  useEffect(() => {
    if (resetNonce > 0) {
      setLiveAdmittedCount(0);
      setCurrentStation((st) => (st ? { ...st, admittedCount: 0, duplicateCount: 0 } : null));
      loadStationDetails();
    }
  }, [resetNonce, loadStationDetails]);

  useEffect(() => {
    if (isOnline && stationNumber) {
      loadStationDetails();
    }
  }, [isOnline, stationNumber, pendingCount, serverStats?.presentCount, loadStationDetails]);

  // Scoped & Server-Synced Recent Gate Admissions List (Online + Offline, Auto-Clears on Reset)
  const { recentScans, prependAdmission } = useRecentAdmissions({
    activeEventId,
    stationNumber,
    isOnline,
    isAuthenticated: Boolean(stationNumber),
    resetNonce,
    serverStats,
    pendingCount
  });

  const handlePassAdmitted = useCallback((newCount?: number, result?: ScanDisplayResult) => {
    setLiveAdmittedCount((prev) => {
      const updated = typeof newCount === 'number' && newCount > prev ? newCount : prev + 1;
      setCurrentStation((st) => {
        if (!st) return null;
        const nextSt = { ...st, admittedCount: updated };
        try {
          if (activeEventId) localStorage.setItem(`edkl_garuda_station_data_${activeEventId}`, JSON.stringify(nextSt));
        } catch (_) {}
        return nextSt;
      });
      return updated;
    });

    if (result) {
      prependAdmission(result);
    }
  }, [activeEventId, prependAdmission]);

  // Scan Processing Engine Hook
  const {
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
  } = useScanProcessor({
    activeEventId,
    deviceId: effectiveDeviceId,
    selectedGate: currentStation?.gate || 'All Gates',
    stationNumber,
    allowedTiers: currentStation?.allowedTiers,
    stationQuota: currentStation?.quota,
    stationAdmittedCount: liveAdmittedCount,
    isOnline,
    preparedEvent,
    refreshLocalStats,
    fetchServerStats,
    setServerStats,
    recordAdmittedPass: (passId: string) => camera.recordAdmittedPass(passId),
    onPassAdmitted: handlePassAdmitted,
    onAuthError: handleAuthFailure,
    resetNonce
  });

  // Camera Engine with Hardware Zoom Controls (Pause only during expanded photo modal for rapid multi-QR scanning)
  const camera = useScannerCamera({
    onQrDetected: handleQrDetected,
    isBlocked: Boolean(showPhotoModal)
  });

  // Auto-scroll ref for scan result card
  const resultCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (latestResult && resultCardRef.current) {
      resultCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [latestResult]);

  const quotaDisplay = currentStation?.quota ?? 0;

  // Render Secure Station Login Screen if no station is authenticated
  if (!stationNumber) {
    return (
      <div className="min-h-[100dvh] bg-[#FAF9F6] text-stone-900 flex flex-col justify-between pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] px-[max(1rem,env(safe-area-inset-left))] px-[max(1rem,env(safe-area-inset-right))] font-sans">
        <div className="max-w-md mx-auto w-full space-y-5 pt-2 sm:pt-6">
          {/* Header */}
          <div className="text-center space-y-1.5">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl sm:rounded-3xl bg-rose-600 text-white flex items-center justify-center mx-auto shadow-md">
              <ShieldCheckIcon className="w-8 h-8 sm:w-9 sm:h-9" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight uppercase">GARUDA GATE SECURITY</h1>
            <p className="text-xs text-stone-600 font-medium">
              {activeEventMeta ? `${activeEventMeta.name}${activeEventMeta.date ? ` (${activeEventMeta.date})` : ''}` : 'Event Entrance & Pass Verification'}
            </p>
          </div>

          {/* Secure Station Authentication Card */}
          <div className="bg-white border border-stone-200/90 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-4 sm:space-y-5">
            <div className="border-b border-stone-100 pb-2.5">
              <span className="text-xs font-black text-stone-800 uppercase tracking-wider block">
                Security Guard Station Unlock
              </span>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Enter your registered mobile number and 4-digit security PIN to unlock this scanner.
              </p>
            </div>

            {!paramEvent && availableEvents.length > 1 && (
              <div className="space-y-1">
                <label className="text-[11px] font-black text-stone-700 uppercase tracking-wider block">
                  Select Active Event:
                </label>
                <select
                  value={activeEventId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setActiveEventId(nextId);
                    try {
                      localStorage.setItem('edkl_garuda_active_event', nextId);
                    } catch (_) {}
                  }}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs font-bold text-stone-900 focus:bg-white focus:outline-rose-600"
                >
                  {availableEvents.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name} {ev.date ? `(${ev.date})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {loginError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-800 flex items-start gap-2">
                <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="flex-1">{loginError}</span>
              </div>
            )}

            <form onSubmit={handleStationLogin} className="space-y-3.5">
              {/* Guard Mobile Number */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black text-stone-700 uppercase tracking-wider block">
                    1. Guard Mobile Number:
                  </label>
                  <span className="text-[10px] text-stone-400 font-bold">10 digits</span>
                </div>
                <div className="relative">
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={10}
                    autoComplete="tel"
                    required
                    value={inputMobile}
                    onChange={(e) => setInputMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="e.g. 9825012345"
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm font-black text-stone-900 tracking-wider focus:bg-white focus:outline-rose-600 font-mono"
                  />
                </div>
              </div>

              {/* Station Security PIN */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black text-stone-700 uppercase tracking-wider block">
                    2. Station Security PIN:
                  </label>
                  <span className="text-[10px] text-stone-400 font-bold">4-digit PIN</span>
                </div>
                <div className="relative">
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoComplete="one-time-code"
                    required
                    value={inputPin}
                    onChange={(e) => setInputPin(e.target.value)}
                    placeholder="e.g. 3179"
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm font-black text-stone-900 tracking-widest focus:bg-white focus:outline-rose-600 font-mono"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loginLoading}
                className="w-full min-h-[44px] py-3 bg-stone-950 hover:bg-stone-850 disabled:opacity-50 text-white font-black rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer shadow-sm mt-2 flex items-center justify-center"
              >
                {loginLoading ? 'Verifying Guard Access...' : 'Unlock Gate Scanner'}
              </button>
            </form>
          </div>

          {/* Quick Help Tip */}
          <div className="bg-stone-100/70 border border-stone-200/60 rounded-2xl p-3 text-center text-xs text-stone-500 font-medium flex items-center justify-center gap-1.5">
            <LightbulbIcon className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Security guards can pair via QR code from the Super Admin screen or enter their registered mobile number and PIN.</span>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-[10px] text-stone-400 font-bold uppercase tracking-widest pt-3 pb-1">
          Ek Duje Ke Liye &bull; Security Gate Terminal
        </div>
      </div>
    );
  }

  // Active Viewfinder Screen for Authenticated Security Guards
  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-stone-900 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] px-[max(0.75rem,env(safe-area-inset-left))] px-[max(0.75rem,env(safe-area-inset-right))] flex flex-col items-center font-sans">
      <div className="w-full max-w-md mx-auto space-y-2.5 sm:space-y-3.5 pb-6">
        {/* Top Security Header with Station and Guard Identity */}
        <div className="bg-white border border-stone-200/90 rounded-2xl px-3.5 py-2 sm:px-4 sm:py-2.5 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-black text-xs uppercase tracking-tight text-stone-950 whitespace-nowrap">
                  GARUDA #{String(stationNumber).padStart(2, '0')}
                </span>
                <span className="text-[10px] font-extrabold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200/60 whitespace-nowrap">
                  {currentStation?.gate && currentStation.gate !== 'All Gates' ? currentStation.gate : 'Common Entry'}
                </span>
                {preparedEvent ? (
                  <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/70 whitespace-nowrap">
                    Offline Ready
                  </span>
                ) : isOnline ? (
                  <button
                    type="button"
                    onClick={() => handlePrepareOffline()}
                    disabled={isPrepping}
                    className="text-[9px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 px-1.5 py-0.5 rounded border border-amber-200 whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {isPrepping ? 'Caching...' : 'Prep Offline'}
                  </button>
                ) : null}
                {pendingCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSyncScans()}
                    disabled={!isOnline || isSyncing}
                    className="text-[9px] font-black text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 whitespace-nowrap cursor-pointer"
                  >
                    {isSyncing ? 'Syncing...' : `Sync (${pendingCount})`}
                  </button>
                )}
              </div>
              <span className="text-[10px] font-bold text-stone-500 truncate max-w-[130px] xs:max-w-[180px]">
                {currentStation?.name || 'Gate Scanner'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="text-right">
              <span className="text-[9px] text-stone-400 font-bold block uppercase tracking-wider">
                Admitted
              </span>
              <span className="text-sm font-black font-mono text-stone-950 leading-none">
                {liveAdmittedCount}
                {quotaDisplay > 0 && (
                  <span className="text-stone-400 text-xs font-normal"> / {quotaDisplay}</span>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogoutStation}
              className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
              title="Logout / Switch Station"
              aria-label="Logout / Switch Station"
            >
              <RefreshCwIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Precision Camera Viewfinder with Hardware Zoom Toggle */}
        <CameraViewport
          videoRef={camera.videoRef}
          canvasRef={camera.canvasRef}
          fileInputRef={camera.fileInputRef}
          cameraActive={camera.cameraActive}
          cameraError={camera.cameraError}
          facingMode={camera.facingMode}
          torchSupported={camera.torchSupported}
          torchOn={camera.torchOn}
          zoom={camera.zoom}
          digitalZoom={camera.digitalZoom}
          zoomSupported={camera.zoomSupported}
          onSetZoom={camera.applyZoom}
          isScanningCooldown={camera.isScanningCooldown}
          onToggleFacingMode={camera.handleToggleFacingMode}
          onToggleTorch={camera.toggleTorch}
          onImageFileSelected={camera.handleImageFileSelected}
          onStartCamera={camera.startCamera}
          onStopCamera={camera.stopCamera}
        />

        {/* Real-Time Scan Result Card (Green / Yellow / Red Alerts) */}
        {latestResult && (
          <div ref={resultCardRef} className="scroll-mt-3">
            <ScanResultCard
              latestResult={latestResult}
              photoError={photoError}
              setPhotoError={setPhotoError}
              onShowPhotoModal={() => setShowPhotoModal(true)}
              onDismiss={() => setLatestResult(null)}
              deviceId={`GARUDA-${String(stationNumber).padStart(2, '0')}`}
            />
          </div>
        )}

        {/* Enlarged Photo Modal for Identity Verification */}
        <ExpandedPhotoModal
          isOpen={showPhotoModal}
          couplePhoto={latestResult?.couplePhoto}
          coupleName={latestResult?.coupleName}
          inquiryId={latestResult?.inquiryId}
          passId={latestResult?.passId}
          photoError={photoError}
          onClose={() => setShowPhotoModal(false)}
        />

        {/* Manual ID Verification Backup Form */}
        <ManualEntryForm
          manualCode={manualCode}
          setManualCode={setManualCode}
          manualLoading={manualLoading}
          onSubmit={handleManualSubmit}
        />

        {/* Recent Gate Admissions (Online + Offline, Auto-Clears on Reset) */}
        <RecentAdmissionsCard recentScans={recentScans} />
      </div>
    </div>
  );
};

export default GarudaScannerApp;
