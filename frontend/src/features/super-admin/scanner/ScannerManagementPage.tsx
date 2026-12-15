'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../config';
import { useAdmin } from '../../admin/context/AdminContext';
import { LuxurySelect } from '../../../components/LuxurySelect';
import { ScannerStationData } from '../../admin/scanner/types';
import {
  ShieldCheckIcon,
  PlusIcon,
  CameraIcon,
  RadioIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  CopyIcon,
  Trash2Icon,
  XIcon,
  RefreshCwIcon,
  UsersIcon,
  ExternalLinkIcon,
  KeyIcon
} from '../../../components/Icons';
import { ScannerPage } from '../../admin/scanner/ScannerPage';
import { clearOfflineScansForEvent } from '../../../services/scannerDb';
import { clearStoredRecentAdmissions } from '../../admin/scanner/hooks/useRecentAdmissions';

interface LiveFeedItem {
  scanId: string;
  passId?: string;
  inquiryId?: string;
  result: string;
  deviceId: string;
  stationNumber?: number | null;
  gate?: string;
  operatorName?: string;
  operatorPhone?: string;
  zoneName?: string;
  isVip?: boolean;
  coupleName: string;
  timestamp: string;
}

function deriveZoneTierCode(zone: { id?: string; name?: string }): string {
  const zid = String(zone.id || '').toLowerCase();
  const zname = String(zone.name || '').toLowerCase();
  if (zid.includes('vvip') || zname.includes('vvip')) return 'VVIP';
  if (zid.includes('forever-love') || zname.includes('forever love')) return 'FL';
  if (zid.includes('beloved') || zname.includes('beloved')) return 'BL';
  if (zid.includes('pure-love') || zname.includes('pure love')) return 'PL';
  if (zid.includes('warm-hug') || zname.includes('warm hug')) return 'WH';
  if (zid.includes('heartbeat') || zname.includes('heartbeat')) return 'HB';
  return (zone.name || zone.id || 'GN').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'TR';
}

interface ScannerEventConfigState {
  eventId?: string | null;
  eventName?: string;
  hasZones?: boolean;
  isMegaEvent?: boolean;
  hasGates?: boolean;
  categories?: Array<{ id: string; zoneId: string; name: string; price: number; gate?: string; badge?: string; capacity?: number }>;
  gates?: string[];
}

import { safeLocalStorage, safeSessionStorage } from '../../../utils/safeStorage';
import { LoadErrorBanner } from '@/components/admin/LoadErrorBanner';

function getFleetAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (typeof window === 'undefined') return headers;

  const token =
    safeLocalStorage.getItem('edkl_krishna_token') ||
    safeSessionStorage.getItem('edkl_krishna_token') ||
    safeLocalStorage.getItem('edkl_superadmin_token') ||
    safeSessionStorage.getItem('edkl_superadmin_token') ||
    safeLocalStorage.getItem('edkl_vidura_token') ||
    safeSessionStorage.getItem('edkl_vidura_token') ||
    safeLocalStorage.getItem('edkl_karna_token') ||
    safeSessionStorage.getItem('edkl_karna_token') ||
    safeSessionStorage.getItem('krishnaPassword') ||
    safeLocalStorage.getItem('krishnaPassword') ||
    safeSessionStorage.getItem('superAdminPassword') ||
    safeLocalStorage.getItem('superAdminPassword') ||
    safeSessionStorage.getItem('adminPassword') ||
    safeLocalStorage.getItem('adminPassword') ||
    safeSessionStorage.getItem('staffPassword') ||
    safeLocalStorage.getItem('staffPassword') ||
    '';

  if (token) {
    headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
  }
  return headers;
}

export const ScannerManagementPage: React.FC = () => {
  const { programs, selectedProgramId, setSelectedProgramId, role } = useAdmin();
  const activeEventId = selectedProgramId !== 'all' ? selectedProgramId : programs[0]?.id || '';
  const currentProgram = programs.find((p) => p.id === activeEventId) || programs[0];
  const [eventConfig, setEventConfig] = useState<ScannerEventConfigState | null>(null);

  const isKrishna =
    role === 'superadmin' ||
    (typeof window !== 'undefined' &&
      Boolean(
        safeLocalStorage.getItem('edkl_krishna_token') ||
        safeSessionStorage.getItem('edkl_krishna_token') ||
        safeLocalStorage.getItem('edkl_superadmin_token') ||
        safeSessionStorage.getItem('edkl_superadmin_token') ||
        safeSessionStorage.getItem('krishnaPassword') ||
        safeLocalStorage.getItem('krishnaPassword') ||
        safeSessionStorage.getItem('superAdminPassword') ||
        safeLocalStorage.getItem('superAdminPassword')
      ));

  const [stations, setStations] = useState<ScannerStationData[]>([]);
  const [eventPresentCount, setEventPresentCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  // A failed fleet load stays visible, so "no stations" is never shown as real.
  const [fleetError, setFleetError] = useState<string | null>(null);
  const [liveFeed, setLiveFeed] = useState<LiveFeedItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedGateFilter, setSelectedGateFilter] = useState<string>('ALL');

  // Modals
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showBatchModal, setShowBatchModal] = useState<boolean>(false);
  const [showPairModal, setShowPairModal] = useState<boolean>(false);
  const [showTestCamera, setShowTestCamera] = useState<boolean>(false);
  const [showResetModal, setShowResetModal] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);

  // Pairing Modal State
  const [pairingStation, setPairingStation] = useState<ScannerStationData | null>(null);
  const [pairingQrUrl, setPairingQrUrl] = useState<string>('');
  const [pairingFullUrl, setPairingFullUrl] = useState<string>('');

  // Form State for Add / Edit
  const [editingStation, setEditingStation] = useState<ScannerStationData | null>(null);
  const [formStationNumber, setFormStationNumber] = useState<string>('1');
  const [formName, setFormName] = useState<string>('');
  const [formGate, setFormGate] = useState<string>('All Gates');
  const [formCustomGate, setFormCustomGate] = useState<string>('');
  const [formQuota, setFormQuota] = useState<string>('0');
  const [formTiers, setFormTiers] = useState<string[]>(['ALL']);
  const [formPin, setFormPin] = useState<string>('');
  const [formOperatorName, setFormOperatorName] = useState<string>('');
  const [formOperatorPhone, setFormOperatorPhone] = useState<string>('');
  const [isSavingStation, setIsSavingStation] = useState<boolean>(false);

  const isMegaEvent = Boolean(
    eventConfig?.isMegaEvent ||
    currentProgram?.isMegaEvent ||
    activeEventId === 'prog-25oct-mega-seminar-2026'
  );

  const dynamicTierOptions = useMemo(() => {
    const opts: Array<{ id: string; label: string; gate?: string }> = [
      { id: 'ALL', label: 'All Categories (Universal)' }
    ];
    if (eventConfig?.categories && eventConfig.categories.length > 0) {
      eventConfig.categories.forEach((c) => {
        if (!opts.some((o) => o.id === c.id)) {
          opts.push({
            id: c.id,
            label: `${c.name}${c.price ? ` (₹${Number(c.price).toLocaleString('en-IN')})` : ''}`,
            gate: c.gate
          });
        }
      });
    } else if (currentProgram?.hasZones && Array.isArray(currentProgram.zones) && currentProgram.zones.length > 0) {
      currentProgram.zones.forEach((z) => {
        const code = deriveZoneTierCode(z);
        if (!opts.some((o) => o.id === code)) {
          opts.push({
            id: code,
            label: `${z.name}${z.price ? ` (₹${Number(z.price).toLocaleString('en-IN')})` : ''}`,
            gate: z.gate
          });
        }
      });
    }
    const hasVvipOnStations = stations.some((s) => s.allowedTiers?.includes('VVIP'));
    if ((isMegaEvent || hasVvipOnStations) && !opts.some((o) => o.id === 'VVIP')) {
      opts.push({ id: 'VVIP', label: 'VVIP / Special Guest' });
    }
    return opts;
  }, [eventConfig, currentProgram, stations, isMegaEvent]);

  const dynamicGates = useMemo(() => {
    const gateSet = new Set<string>();
    (eventConfig?.gates || []).forEach((g) => {
      const clean = String(g || '').trim();
      if (clean && clean !== 'All Gates' && clean !== 'Gate Other') gateSet.add(clean);
    });
    (currentProgram?.zones || []).forEach((z) => {
      const clean = String(z.gate || '').trim();
      if (clean && clean !== 'All Gates' && clean !== 'Gate Other') gateSet.add(clean);
    });
    stations.forEach((s) => {
      const clean = String(s.gate || '').trim();
      if (clean && clean !== 'All Gates' && clean !== 'Gate Other') gateSet.add(clean);
    });
    return Array.from(gateSet);
  }, [eventConfig, currentProgram, stations]);

  // Close modals on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAddModal(false);
        setShowPairModal(false);
        setShowBatchModal(false);
        setShowTestCamera(false);
        setShowResetModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Batch Form State
  const [batchCount, setBatchCount] = useState<string>('4');
  const [batchPreset, setBatchPreset] = useState<'OCT25_STANDARD' | 'DYNAMIC_SPLIT' | 'UNIFORM'>('UNIFORM');

  useEffect(() => {
    setSelectedGateFilter('ALL');
    setStations([]);
    setEventConfig(null);
    setBatchPreset(isMegaEvent ? 'OCT25_STANDARD' : 'UNIFORM');
    setBatchCount(isMegaEvent ? '40' : '4');
  }, [activeEventId, isMegaEvent]);

  // Load Station Fleet & Authoritative Event Attendance Count
  const loadFleet = useCallback(async () => {
    if (!activeEventId) return;
    try {
      const [stationsRes, statsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/admin/scanner/stations?eventId=${encodeURIComponent(activeEventId)}`, {
          headers: getFleetAuthHeaders(),
          credentials: 'include'
        }),
        fetch(`${API_BASE_URL}/api/admin/scanner/stats?eventId=${encodeURIComponent(activeEventId)}`, {
          headers: getFleetAuthHeaders(),
          credentials: 'include'
        }).catch(() => null)
      ]);

      if (!stationsRes.ok) {
        setFleetError(`Server replied ${stationsRes.status}`);
      } else {
        setFleetError(null);
        const data = await stationsRes.json();
        if (data.stations) {
          setStations(data.stations);
        }
        if (data.eventConfig) {
          setEventConfig(data.eventConfig);
        }
      }
      if (statsRes && statsRes.ok) {
        const stData = await statsRes.json();
        if (typeof stData.presentCount === 'number') {
          setEventPresentCount(stData.presentCount);
        }
      }
    } catch (err) {
      console.error('[ScannerManagement] Load fleet error:', err);
      setFleetError(err instanceof Error && err.message ? err.message : 'Could not load.');
    } finally {
      setLoading(false);
    }
  }, [activeEventId]);

  // Load Live Activity Feed
  const loadLiveFeed = useCallback(async () => {
    if (!activeEventId) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/feed?eventId=${encodeURIComponent(activeEventId)}`, {
        headers: getFleetAuthHeaders(),
        credentials: 'include'
      });

      if (res.ok) {
        const data = await res.json();
        if (data.feed) {
          setLiveFeed(data.feed);
        }
      }
    } catch (_) {}
  }, [activeEventId]);

  useEffect(() => {
    setLoading(true);
    loadFleet();
    loadLiveFeed();

    const interval = setInterval(() => {
      loadFleet();
      loadLiveFeed();
    }, 3000);

    return () => clearInterval(interval);
  }, [loadFleet, loadLiveFeed]);

  // Open Pairing Modal (Login QR code generation without direct access token)
  const handleOpenPairing = async (station: ScannerStationData) => {
    setPairingStation(station);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ekdujekeliye.in';
      const cleanPhone = station.operatorPhone ? String(station.operatorPhone).replace(/\D/g, '').slice(-10) : '';
      const params = new URLSearchParams();
      if (cleanPhone) params.set('phone', cleanPhone);
      if (activeEventId) params.set('event', activeEventId);
      const queryStr = params.toString() ? `?${params.toString()}` : '';
      const fullUrl = `${origin}/0703/garuda${queryStr}`;

      setPairingFullUrl(fullUrl);
      const qr = await QRCode.toDataURL(fullUrl, {
        width: 320,
        margin: 2,
        color: { dark: '#000000', light: '#ffffff' }
      });
      setPairingQrUrl(qr);
      setShowPairModal(true);
    } catch (err: any) {
      toast.error(`Error: ${err.message}`);
    }
  };

  // Copy pairing URL to clipboard with bulletproof fallback
  const handleCopyPairingUrl = async () => {
    if (!pairingFullUrl) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(pairingFullUrl);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = pairingFullUrl;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      toast.success('Guard login link copied! (Guard must enter PIN)');
    } catch (_) {
      prompt('Copy this guard URL manually:', pairingFullUrl);
    }
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingStation(null);
    const nextNum = stations.length > 0 ? Math.max(...stations.map(s => s.stationNumber)) + 1 : 1;
    setFormStationNumber(String(nextNum));
    setFormName(`Scanner ${String(nextNum).padStart(2, '0')}`);
    setFormGate('All Gates');
    setFormCustomGate('');
    setFormQuota('0');
    setFormTiers(['ALL']);
    setFormPin(Math.floor(1000 + Math.random() * 9000).toString());
    setFormOperatorName('');
    setFormOperatorPhone('');
    setShowAddModal(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (station: ScannerStationData) => {
    setEditingStation(station);
    setFormStationNumber(String(station.stationNumber));
    setFormName(station.name);
    const stGate = station.gate || 'All Gates';
    const isPresetOrDynamic = stGate === 'All Gates' || dynamicGates.includes(stGate);
    setFormGate(isPresetOrDynamic ? stGate : 'Gate Other');
    setFormCustomGate(isPresetOrDynamic ? '' : stGate);
    setFormQuota(String(station.quota || 0));
    setFormTiers(station.allowedTiers && station.allowedTiers.length > 0 ? station.allowedTiers : ['ALL']);
    setFormPin(station.pin || Math.floor(1000 + Math.random() * 9000).toString());
    setFormOperatorName(station.operatorName || '');
    setFormOperatorPhone(station.operatorPhone || '');
    setShowAddModal(true);
  };

  // Quick 1-Click PIN Regeneration
  const handleRegenerateStationPin = async (station: ScannerStationData) => {
    const newPin = Math.floor(1000 + Math.random() * 9000).toString();
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/stations/${station.stationNumber}`, {
        method: 'PUT',
        headers: getFleetAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          eventId: activeEventId,
          pin: newPin,
          regeneratePin: true
        })
      });
      if (res.ok) {
        toast.success(`Station #${station.stationNumber} PIN updated to: ${newPin}`);
        loadFleet();
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.error || errData.message || 'Failed to regenerate station PIN.');
      }
    } catch (_) {
      toast.error('Failed to regenerate station PIN.');
    }
  };

  // Save Station (Create or Update)
  const handleSaveStation = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanPhone = formOperatorPhone.replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length !== 10) {
      toast.error('Guard Mobile Number (10 digits) is required. Cannot save station without a valid guard mobile number.');
      return;
    }

    const autoNumber = stations.length > 0 ? Math.max(...stations.map(s => s.stationNumber)) + 1 : 1;
    const num = Number(formStationNumber) || autoNumber;

    const resolvedFormGate = formGate === 'Gate Other'
      ? (formCustomGate.trim() || 'All Gates')
      : formGate;

    if (!activeEventId) {
      toast.error('Please select an event first.');
      return;
    }

    setIsSavingStation(true);
    try {
      if (editingStation) {
        // Update
        const res = await fetch(`${API_BASE_URL}/api/admin/scanner/stations/${editingStation.stationNumber}`, {
          method: 'PUT',
          headers: getFleetAuthHeaders(),
          credentials: 'include',
          body: JSON.stringify({
            eventId: activeEventId,
            name: formName,
            gate: resolvedFormGate,
            allowedTiers: formTiers,
            quota: Number(formQuota) || 0,
            pin: formPin.trim(),
            operatorName: formOperatorName.trim(),
            operatorPhone: cleanPhone
          })
        });

        if (res.ok) {
          toast.success(`Scanner Station #${num} updated!`);
          setShowAddModal(false);
          loadFleet();
        } else {
          let errorMsg = '';
          try {
            const errData = await res.json();
            errorMsg = errData.error || errData.message;
          } catch (_) {
            try {
              errorMsg = await res.text();
            } catch (__) {}
          }
          toast.error(errorMsg || `Failed to update station (HTTP ${res.status}).`);
        }
      } else {
        // Create
        const res = await fetch(`${API_BASE_URL}/api/admin/scanner/stations`, {
          method: 'POST',
          headers: getFleetAuthHeaders(),
          credentials: 'include',
          body: JSON.stringify({
            eventId: activeEventId,
            stationNumber: num,
            name: formName || `Scanner ${String(num).padStart(2, '0')}`,
            gate: resolvedFormGate,
            allowedTiers: formTiers,
            quota: Number(formQuota) || 0,
            pin: formPin.trim() || Math.floor(1000 + Math.random() * 9000).toString(),
            operatorName: formOperatorName.trim() || 'Security Guard',
            operatorPhone: cleanPhone
          })
        });

        if (res.ok) {
          toast.success(`Scanner Station #${num} created!`);
          setShowAddModal(false);
          loadFleet();
        } else {
          let errorMsg = '';
          try {
            const errData = await res.json();
            errorMsg = errData.error || errData.message;
          } catch (_) {
            try {
              errorMsg = await res.text();
            } catch (__) {}
          }
          toast.error(errorMsg || `Failed to create station (HTTP ${res.status}).`);
        }
      }
    } catch (err: any) {
      toast.error(`Error: ${err.message}`);
    } finally {
      setIsSavingStation(false);
    }
  };

  // Delete Station
  const handleDeleteStation = async (station: ScannerStationData) => {
    if (!confirm(`Are you sure you want to delete Scanner Station #${station.stationNumber} (${station.gate})?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/stations/${station.stationNumber}?eventId=${encodeURIComponent(activeEventId)}`, {
        method: 'DELETE',
        headers: getFleetAuthHeaders(),
        credentials: 'include'
      });

      if (res.ok) {
        toast.success(`Station #${station.stationNumber} deleted.`);
        loadFleet();
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.error || errData.message || 'Failed to delete station.');
      }
    } catch (err: any) {
      toast.error(`Error: ${err.message}`);
    }
  };

  // 1-Click Batch Generate Stations
  const handleBatchGenerate = async () => {
    if (!activeEventId) {
      toast.error('Please select an event first.');
      return;
    }
    const count = Number(batchCount) || (isMegaEvent ? 40 : 4);
    let customStations: any[] = [];

    if (batchPreset === 'OCT25_STANDARD' && isMegaEvent) {
      // 25 Oct Mega Seminar distribution:
      for (let i = 1; i <= count; i++) {
        let gate = 'Gate Privilege';
        let allowedTiers = ['ALL'];
        const quota = 0;

        if (i <= 6) {
          gate = 'Gate Privilege';
          allowedTiers = ['FL', 'BL', 'VVIP'];
        } else if (i <= 14) {
          gate = 'Gate C Lower';
          allowedTiers = ['PL'];
        } else if (i <= 22) {
          gate = 'Gate D Lower';
          allowedTiers = ['PL'];
        } else if (i <= 28) {
          gate = 'Gate C Upper';
          allowedTiers = ['HB'];
        } else if (i <= 34) {
          gate = 'Gate D Upper';
          allowedTiers = ['HB'];
        } else {
          gate = 'Gate A & B';
          allowedTiers = ['WH'];
        }

        customStations.push({
          stationNumber: i,
          name: `Scanner ${String(i).padStart(2, '0')}`,
          gate,
          allowedTiers,
          quota,
          status: 'ACTIVE'
        });
      }
    } else if (batchPreset === 'DYNAMIC_SPLIT') {
      const eventCats = dynamicTierOptions.filter((t) => t.id !== 'ALL');
      for (let i = 1; i <= count; i++) {
        const cat = eventCats.length > 0 ? eventCats[(i - 1) % eventCats.length] : null;
        customStations.push({
          stationNumber: i,
          name: cat ? `Scanner ${String(i).padStart(2, '0')} (${cat.id})` : `Scanner ${String(i).padStart(2, '0')}`,
          gate: cat?.gate ? cat.gate : 'All Gates',
          allowedTiers: cat ? [cat.id] : ['ALL'],
          quota: 0,
          status: 'ACTIVE'
        });
      }
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/stations/batch`, {
        method: 'POST',
        headers: getFleetAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          eventId: activeEventId,
          count,
          defaultGate: dynamicGates[0] || 'All Gates',
          stations: customStations.length > 0 ? customStations : undefined
        })
      });

      if (res.ok) {
        const data = await res.json();
        toast.success(`Successfully batch-provisioned ${data.createdCount} Scanner Stations!`);
        setShowBatchModal(false);
        loadFleet();
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.error || errData.message || 'Failed to batch create stations.');
      }
    } catch (err: any) {
      toast.error(`Error: ${err.message}`);
    }
  };

  // Toggle Tier selection in modal
  const handleToggleTier = (tierId: string) => {
    if (tierId === 'ALL') {
      setFormTiers(['ALL']);
      return;
    }

    let updated = formTiers.filter(t => t !== 'ALL');
    if (updated.includes(tierId)) {
      updated = updated.filter(t => t !== tierId);
    } else {
      updated.push(tierId);
    }

    if (updated.length === 0) updated = ['ALL'];
    setFormTiers(updated);
  };

  // Handle Reset All Pass & Scanner Status (Krishna Only)
  const handleResetAllStatus = async () => {
    if (!activeEventId) return;
    setResetting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/scanner/reset`, {
        method: 'POST',
        headers: getFleetAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({ eventId: activeEventId })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reset scanner status');
      }

      toast.success(
        `Reset complete: ${data.passesReset ?? 0} passes and ${data.stationsReset ?? 0} stations reset to clean status. Registrations remain intact!`
      );
      setLiveFeed([]);
      clearStoredRecentAdmissions(activeEventId);
      await clearOfflineScansForEvent(activeEventId);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('edkl:scanner-reset', { detail: { eventId: activeEventId, resetAt: data.resetAt } }));
      }
      setShowResetModal(false);
      loadFleet();
      loadLiveFeed();
    } catch (err: any) {
      console.error('[handleResetAllStatus error]:', err);
      toast.error(err.message || 'Failed to reset scanner status');
    } finally {
      setResetting(false);
    }
  };

  // Filtered Stations
  const filteredStations = useMemo(() => {
    return stations.filter(st => {
      const matchesSearch =
        String(st.stationNumber).includes(searchQuery) ||
        st.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        st.gate.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesGate = selectedGateFilter === 'ALL' || st.gate === selectedGateFilter;
      return matchesSearch && matchesGate;
    });
  }, [stations, searchQuery, selectedGateFilter]);

  // Aggregate Metrics
  const totalAdmittedAll = stations.reduce((sum, s) => sum + (s.admittedCount || 0), 0);
  const totalDuplicatesAll = stations.reduce((sum, s) => sum + (s.duplicateCount || 0), 0);
  const activeCount = stations.filter(s => s.status === 'ACTIVE').length;

  return (
    <div className="space-y-6 pb-20 font-sans text-stone-900">
      {fleetError && (
        <LoadErrorBanner
          title="Could not load scanner stations"
          gujaratiTitle="સ્કેનર સ્ટેશન લોડ થયા નથી"
          message={fleetError}
          hasStaleData={stations.length > 0}
          onRetry={() => loadFleet()}
        />
      )}
      {/* 1. Header & Controls Strip */}
      <div className="bg-white border border-stone-200/90 rounded-3xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h1 className="text-xl sm:text-2xl font-black tracking-tight uppercase">
                Garuda Gate Security Fleet
              </h1>
            </div>
            <p className="text-xs text-stone-500 font-medium">
              Dynamic Security Guard Scanner Provisioning, Gate Quotas, and Real-Time Admission Control
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isKrishna && (
              <button
                type="button"
                onClick={() => setShowResetModal(true)}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer border border-rose-700 hover:shadow-md"
                title="Reset all scanned pass statuses and station counters for this event (Krishna Only)"
              >
                <AlertTriangleIcon className="w-3.5 h-3.5 text-white" />
                <span>Reset All Pass Status</span>
                <span className="text-[10px] bg-rose-800/90 px-1.5 py-0.5 rounded font-black uppercase tracking-wider text-rose-100 ml-1 border border-rose-500/40">
                  Krishna Only
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>Add Scanner</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBatchModal(true)}
              className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-extrabold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCwIcon className="w-3.5 h-3.5" />
              <span>1-Click Batch (1 to N)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTestCamera(true)}
              className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <CameraIcon className="w-3.5 h-3.5 text-rose-600" />
              <span>Test Viewfinder</span>
            </button>
          </div>
        </div>

        {/* Event Switcher */}
        <div className="pt-2 border-t border-stone-100 flex items-center justify-between flex-wrap gap-3">
          <div className="w-full sm:w-80">
            <LuxurySelect
              label="Active Event Scope"
              value={activeEventId}
              onChange={(val) => setSelectedProgramId(val)}
              options={programs.map((p) => ({
                value: p.id,
                label: p.name,
                caption: p.date
              }))}
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-stone-500 font-bold">
            <RadioIcon className="w-4 h-4 text-emerald-600 animate-pulse" />
            <span>Live Mesh Synchronized &bull; Auto-refreshing every 3s</span>
          </div>
        </div>
      </div>

      {/* 2. Top Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Admitted */}
        <div className="bg-white border border-stone-200 rounded-3xl p-4 shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
            Total Attendees Admitted
          </span>
          <div className="text-2xl sm:text-3xl font-black font-mono text-stone-900">
            {Math.max(totalAdmittedAll, eventPresentCount).toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
            <CheckCircleIcon className="w-3.5 h-3.5" />
            <span>Live across all gates</span>
          </span>
        </div>

        {/* Active Guard Stations */}
        <div className="bg-white border border-stone-200 rounded-3xl p-4 shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
            Active Guard Stations
          </span>
          <div className="text-2xl sm:text-3xl font-black font-mono text-stone-900">
            {activeCount} <span className="text-sm font-normal text-stone-400">/ {stations.length}</span>
          </div>
          <span className="text-[11px] text-stone-600 font-bold">
            {stations.length - activeCount === 0 ? 'All stations active' : `${stations.length - activeCount} paused`}
          </span>
        </div>

        {/* Duplicates Blocked */}
        <div className="bg-white border border-stone-200 rounded-3xl p-4 shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
            Duplicate Attempts Blocked
          </span>
          <div className="text-2xl sm:text-3xl font-black font-mono text-amber-700">
            {totalDuplicatesAll}
          </div>
          <span className="text-[11px] text-amber-800 font-bold flex items-center gap-1">
            <AlertTriangleIcon className="w-3.5 h-3.5" />
            <span>Yellow warnings caught</span>
          </span>
        </div>

        {/* Rapid Deployment */}
        <div className="bg-white border border-stone-200 rounded-3xl p-4 shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
            Temporary Guard Portal
          </span>
          <div className="text-sm font-black font-mono text-purple-900 truncate">
            /0703/garuda
          </div>
          <p className="text-[10px] text-stone-500 font-medium">
            Guards connect via QR code with zero passwords or admin access.
          </p>
        </div>
      </div>

      {/* 3. Station Fleet Table & Search Controls */}
      <div className="bg-white border border-stone-200/90 rounded-3xl p-5 shadow-xs space-y-4">
        {/* Search & Gate Filters */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="w-full sm:w-72">
            <input
              type="text"
              placeholder="Search by scanner #, gate, or name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-medium text-stone-900 focus:bg-white focus:outline-rose-600"
            />
          </div>

          {/* Gate Selector Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1">
            <button
              type="button"
              onClick={() => setSelectedGateFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                selectedGateFilter === 'ALL'
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              All Gates
            </button>
            {dynamicGates.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGateFilter(g)}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition-all cursor-pointer ${
                  selectedGateFilter === g
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Fleet Grid */}
        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-stone-500 space-y-2">
            <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <span>Loading Garuda Scanner Fleet...</span>
          </div>
        ) : filteredStations.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mx-auto">
              <ShieldCheckIcon className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-stone-600">No scanner stations found matching your criteria.</p>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-4 py-2 bg-stone-900 text-white font-bold text-xs rounded-xl cursor-pointer"
            >
              Add First Scanner
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredStations.map((st) => {
              const quotaPercent = st.quota > 0 ? Math.min(100, ((st.admittedCount || 0) / st.quota) * 100) : 0;
              const isFull = st.quota > 0 && (st.admittedCount || 0) >= st.quota;
              const isNear = st.quota > 0 && quotaPercent >= 80 && !isFull;

              return (
                <div
                  key={st.stationNumber}
                  className={`border rounded-2xl p-4 transition-all relative flex flex-col justify-between space-y-3 bg-white shadow-xs hover:shadow-md ${
                    isFull
                      ? 'border-rose-400 bg-rose-50/20'
                      : isNear
                      ? 'border-amber-400 bg-amber-50/20'
                      : 'border-stone-200'
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-base font-black text-stone-950 font-mono">
                          #{String(st.stationNumber).padStart(2, '0')}
                        </span>
                        <span className="text-[11px] font-bold text-stone-700 bg-stone-100 px-2 py-0.5 rounded-md border border-stone-200">
                          {st.gate}
                        </span>
                      </div>
                      <span className="text-[10px] text-stone-500 font-bold block truncate max-w-[180px]">
                        {st.name}
                      </span>
                    </div>

                    <span
                      className={`text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider ${
                        st.status === 'PAUSED'
                          ? 'bg-stone-100 text-stone-600'
                          : isFull
                          ? 'bg-rose-100 text-rose-800'
                          : isNear
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {st.status === 'PAUSED' ? 'Paused' : isFull ? 'Quota Full' : isNear ? 'Near Limit' : 'Active'}
                    </span>
                  </div>

                  {/* Quota Progress */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono font-bold">
                      <span className="text-stone-500 text-[10px]">Admitted:</span>
                      <span className="text-stone-900">
                        {st.admittedCount || 0}
                        {st.quota > 0 && (
                          <span className="text-stone-400 text-[10px] font-normal"> / {st.quota}</span>
                        )}
                      </span>
                    </div>

                    {st.quota > 0 && (
                      <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isFull ? 'bg-rose-600' : isNear ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${quotaPercent}%` }}
                        />
                      </div>
                    )}

                    {/* Tiers Badge */}
                    <div className="text-[9px] font-bold text-stone-500 pt-1 truncate">
                      Categories: {st.allowedTiers && st.allowedTiers.length > 0 && !st.allowedTiers.includes('ALL')
                        ? st.allowedTiers.map((tId) => dynamicTierOptions.find((o) => o.id === tId)?.label || tId).join(', ')
                        : 'All Categories'}
                    </div>

                    {/* Station PIN & Guard Details */}
                    <div className="bg-stone-50 border border-stone-200/80 rounded-xl p-2 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-stone-500 font-bold">Station PIN:</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-black text-rose-700 tracking-wider text-xs bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200/50">
                            {st.pin || '----'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRegenerateStationPin(st)}
                            className="text-stone-400 hover:text-stone-700 p-1 transition-colors cursor-pointer"
                            title="Regenerate PIN"
                          >
                            <RefreshCwIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-stone-600 font-bold truncate pt-0.5 border-t border-stone-200/50">
                        <span className="text-stone-400 font-medium">Guard:</span>
                        <span className="truncate max-w-[140px]">
                          {st.operatorPhone ? `${st.operatorName || 'Guard'} (${st.operatorPhone})` : 'Not Paired Yet'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenPairing(st)}
                      className="flex-1 py-1.5 bg-stone-900 hover:bg-stone-800 text-white font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 transition-all shadow-xs cursor-pointer"
                      title="Pair Security Guard Phone via QR"
                    >
                      <CameraIcon className="w-3 h-3 text-rose-400" />
                      <span>Pair Guard</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEdit(st)}
                      className="px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-[11px] transition-all cursor-pointer"
                      title="Edit Quota & Gate"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteStation(st)}
                      className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
                      title="Delete Station"
                    >
                      <Trash2Icon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Real-Time Scan Live Feed (Recent 25 Admissions) */}
      <div className="bg-white border border-stone-200/90 rounded-3xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
            <h2 className="text-sm font-black uppercase tracking-wider text-stone-900">
              Cross-Gate Live Admission Ticker
            </h2>
          </div>
          <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">
            Showing latest 25 scans
          </span>
        </div>

        {liveFeed.length === 0 ? (
          <p className="text-xs text-stone-400 italic py-4 text-center">No scans recorded yet for this session.</p>
        ) : (
          <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto">
            {liveFeed.map((item) => (
              <div key={item.scanId} className="py-2.5 flex items-center justify-between text-xs gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full flex-shrink-0 ${
                      item.result === 'ACCEPTED'
                        ? 'bg-emerald-500'
                        : item.result === 'DUPLICATE'
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                  />
                  <div className="truncate">
                    <span className="font-black text-stone-900 block truncate">
                      {item.coupleName}
                    </span>
                    <span className="text-[10px] text-stone-500 font-medium">
                      {item.inquiryId ? `${item.inquiryId} • ` : ''}{item.zoneName || 'General'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-right flex-shrink-0">
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] font-bold text-stone-700 bg-stone-100 px-2 py-0.5 rounded border border-stone-200">
                      {item.stationNumber ? `Station #${item.stationNumber} • ` : ''}{item.gate || 'Gate'}
                    </span>
                    <span className="text-[9px] text-stone-500 font-semibold mt-0.5">
                      Guard: {item.operatorName || 'Security Guard'}{item.operatorPhone ? ` (${item.operatorPhone})` : ''}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-stone-400">
                    {item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL 1: Pair Security Guard Phone (Large QR & Copy Link) */}
      {showPairModal && pairingStation && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPairModal(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl space-y-4 text-center animate-in fade-in-50 duration-150 my-auto max-h-[90vh] overflow-y-auto border border-stone-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-rose-600">
                Security Guard Phone Pairing
              </span>
              <button
                type="button"
                onClick={() => setShowPairModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1.5 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-black text-stone-900">
                Garuda #{String(pairingStation.stationNumber).padStart(2, '0')}
              </h3>
              <p className="text-xs text-stone-500 font-medium">
                {pairingStation.gate} &bull; {pairingStation.allowedTiers.join(', ') || 'All Tiers'}
              </p>
            </div>

            {/* QR Code Container */}
            <div className="p-4 bg-stone-50 rounded-2xl border-2 border-stone-200 inline-block shadow-inner">
              {pairingQrUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={pairingQrUrl}
                  alt="Pairing QR"
                  className="w-56 h-56 object-contain mx-auto rounded-lg"
                />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-xs text-stone-400">
                  Generating QR...
                </div>
              )}
            </div>

            {/* Station PIN & Guard Phone Display */}
            <div className="bg-amber-50 border border-amber-200/90 rounded-2xl p-3 text-center space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block">
                Guard Mobile &amp; Security PIN
              </span>
              <div className="flex items-center justify-center gap-4">
                {pairingStation.operatorPhone ? (
                  <div>
                    <span className="text-[10px] text-amber-700 block font-bold">Mobile #</span>
                    <span className="text-sm font-black font-mono tracking-wider text-amber-950 block">
                      {pairingStation.operatorPhone}
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="text-[10px] text-amber-700 block font-bold">Mobile #</span>
                    <span className="text-xs text-rose-600 block font-bold">
                      Not Assigned
                    </span>
                  </div>
                )}
                <div className="border-l border-amber-200 pl-4">
                  <span className="text-[10px] text-amber-700 block font-bold">PIN</span>
                  <span className="text-xl font-black font-mono tracking-widest text-amber-950 block">
                    {pairingStation.pin || '----'}
                  </span>
                </div>
              </div>
              <span className="text-[10px] text-amber-700 block pt-0.5">
                Guard can enter their mobile &amp; PIN directly at <span className="font-mono font-bold">/0703/garuda</span>
              </span>
            </div>

            <p className="text-[11px] text-stone-600 leading-snug">
              Have the security guard scan this QR code or open the link below. It opens the gate login screen where they must enter their 4-digit PIN to unlock.
            </p>

            {/* Direct Copy URL Strip */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block text-left">
                Guard Login Link (Opens Login Screen Only):
              </span>
              <div className="flex gap-1.5 items-center">
                <input
                  type="text"
                  readOnly
                  value={pairingFullUrl}
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                  className="flex-1 bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-[11px] font-mono text-stone-800 truncate"
                />
                <button
                  type="button"
                  onClick={handleCopyPairingUrl}
                  className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white font-extrabold rounded-xl text-xs flex items-center gap-1 transition-all cursor-pointer shadow-xs whitespace-nowrap"
                >
                  <CopyIcon className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Add / Edit Station Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddModal(false);
          }}
        >
          <form
            onSubmit={handleSaveStation}
            className="bg-white rounded-3xl max-w-lg w-full shadow-2xl flex flex-col my-auto max-h-[90vh] overflow-hidden animate-in fade-in-50 duration-150 border border-stone-200"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-stone-100 px-5 sm:px-6 py-4 flex-shrink-0 bg-stone-50/50">
              <div className="space-y-0.5">
                <h3 className="text-base font-black text-stone-900 uppercase tracking-tight">
                  {editingStation ? `Edit Scanner Station #${editingStation.stationNumber}` : 'Add New Scanner Station'}
                </h3>
                <p className="text-[11px] text-stone-500 font-medium">
                  Configure gate, quota, and assign 10-digit guard mobile
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-stone-400 hover:text-stone-700 p-2 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div className="space-y-3.5 text-xs p-5 sm:px-6 py-4 overflow-y-auto flex-1">
              <div>
                <label className="font-black text-stone-700 block mb-1">
                  Station Number (Auto-assigned if empty):
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={formStationNumber}
                  onChange={(e) => setFormStationNumber(e.target.value)}
                  placeholder="Auto (e.g. 1)"
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-bold focus:bg-white focus:outline-rose-600"
                />
              </div>

              <div>
                <label className="font-black text-stone-700 block mb-1">Station Description / Label:</label>
                <input
                  type="text"
                  placeholder="e.g. Scanner 01 - Main Gate East"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-medium focus:bg-white focus:outline-rose-600"
                />
              </div>

              <div>
                <label className="font-black text-stone-700 block mb-1">
                  {dynamicGates.length > 0 ? 'Gate Assignment:' : 'Venue Entry Assignment:'}
                </label>
                <select
                  value={formGate}
                  onChange={(e) => setFormGate(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-bold focus:bg-white focus:outline-rose-600 cursor-pointer"
                >
                  <option value="All Gates">
                    {dynamicGates.length > 0 ? 'All Gates (Universal)' : 'All Gates (Single Common Entry)'}
                  </option>
                  {dynamicGates.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                  <option value="Gate Other">Custom / Other Entry Label</option>
                </select>
                {formGate === 'Gate Other' && (
                  <input
                    type="text"
                    value={formCustomGate}
                    onChange={(e) => setFormCustomGate(e.target.value)}
                    placeholder="Enter custom gate or door name (e.g. Side Door)"
                    className="mt-2 w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-bold focus:outline-rose-600"
                  />
                )}
              </div>

              <div>
                <label className="font-black text-stone-700 block mb-1">
                  Enforce Quota / Capacity Limit (0 = Unlimited):
                </label>
                <input
                  type="number"
                  min="0"
                  value={formQuota}
                  onChange={(e) => setFormQuota(e.target.value)}
                  placeholder="e.g. 999 or 0 for unlimited"
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-bold focus:bg-white focus:outline-rose-600"
                />
                <span className="text-[10px] text-stone-400 mt-0.5 block">
                  Scanner blocks admission with a Red Alert once this number is reached.
                </span>
              </div>

              {/* Station Security PIN */}
              <div className="space-y-1 bg-stone-50/80 border border-stone-200/80 rounded-2xl p-3">
                <div className="flex items-center justify-between">
                  <label className="font-black text-stone-700 block">Station Security PIN (4-Digits):</label>
                  <button
                    type="button"
                    onClick={() => setFormPin(Math.floor(1000 + Math.random() * 9000).toString())}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 hover:text-rose-800 cursor-pointer"
                  >
                    <KeyIcon className="w-3 h-3" />
                    <span>Generate New PIN</span>
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={formPin}
                  onChange={(e) => setFormPin(e.target.value)}
                  placeholder="e.g. 4829"
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-mono font-black text-sm tracking-widest focus:outline-rose-600"
                />
              </div>

              {/* Guard Assignment (Required 10-Digit Mobile Number) */}
              <div className="bg-rose-50/40 border border-rose-200/80 rounded-2xl p-3.5 space-y-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-black text-stone-900 block text-xs">
                      Guard Mobile Number <span className="text-rose-600">*</span>:
                    </label>
                    <span className="text-[10px] text-rose-600 font-bold uppercase tracking-wider">Required to Save</span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    placeholder="e.g. 9825012345 (10 digits)"
                    value={formOperatorPhone}
                    onChange={(e) => setFormOperatorPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-black text-sm tracking-wider focus:outline-rose-600"
                  />
                  <span className="text-[10px] text-stone-500 font-medium block">
                    Security guard will enter this mobile number and the station PIN above at <span className="font-mono font-bold">/0703/garuda</span> to log in.
                  </span>
                </div>

                <div className="pt-1">
                  <label className="font-bold text-stone-700 block mb-1 text-[11px]">Guard Name (Optional):</label>
                  <input
                    type="text"
                    placeholder="e.g. Vikram Singh"
                    value={formOperatorName}
                    onChange={(e) => setFormOperatorName(e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-xl px-3 py-1.5 text-stone-900 text-xs focus:outline-rose-600"
                  />
                </div>
              </div>

              <div>
                <label className="font-black text-stone-700 block mb-1.5">
                  Allowed Event Categories (Other categories trigger mismatch alert):
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {dynamicTierOptions.map((tier) => {
                    const isSelected = formTiers.includes(tier.id);
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => handleToggleTier(tier.id)}
                        className={`p-2 text-left rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-rose-50 border-rose-400 text-rose-950 font-black'
                            : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        {tier.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Modal Footer (Sticky at bottom!) */}
            <div className="px-5 sm:px-6 py-3.5 border-t border-stone-100 flex items-center justify-end gap-2.5 flex-shrink-0 bg-stone-50/80">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingStation}
                className="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-extrabold rounded-xl text-xs transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                {isSavingStation && <span className="animate-spin">⏳</span>}
                <span>{isSavingStation ? 'Saving Station...' : editingStation ? 'Save Changes' : 'Create Scanner'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: 1-Click Batch Create Modal */}
      {showBatchModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowBatchModal(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl flex flex-col my-auto max-h-[90vh] overflow-hidden animate-in fade-in-50 duration-150 border border-stone-200">
            <div className="flex items-center justify-between border-b border-stone-100 px-5 sm:px-6 py-4 flex-shrink-0 bg-stone-50/50">
              <h3 className="text-base font-black text-stone-900 uppercase">
                1-Click Batch Provisioning
              </h3>
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1.5 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs p-5 sm:px-6 py-4 overflow-y-auto flex-1">
              <p className="text-stone-600 leading-relaxed">
                Provision scanner stations configured for <strong>{currentProgram?.name || 'the selected event'}</strong>.
              </p>

              <div>
                <label className="font-black text-stone-700 block mb-1">Configuration Preset:</label>
                <div className="space-y-2">
                  {isMegaEvent ? (
                    <label className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-300 rounded-2xl cursor-pointer">
                      <input
                        type="radio"
                        name="preset"
                        checked={batchPreset === 'OCT25_STANDARD'}
                        onChange={() => setBatchPreset('OCT25_STANDARD')}
                        className="mt-0.5"
                      />
                      <div>
                        <span className="font-black text-rose-950 block">October 25 Event Gates (Recommended)</span>
                        <span className="text-[10px] text-rose-800">
                          Stations 1-6 (Gate Privilege), 7-14 (Gate C Lower), 15-22 (Gate D Lower), 23-28 (Gate C Upper), 29-34 (Gate D Upper), 35-40 (Gate A & B).
                        </span>
                      </div>
                    </label>
                  ) : (
                    <>
                      <label className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-300 rounded-2xl cursor-pointer">
                        <input
                          type="radio"
                          name="preset"
                          checked={batchPreset === 'UNIFORM'}
                          onChange={() => setBatchPreset('UNIFORM')}
                          className="mt-0.5"
                        />
                        <div>
                          <span className="font-black text-rose-950 block">
                            Common Entry / All Categories (Recommended)
                          </span>
                          <span className="text-[10px] text-rose-800">
                            {dynamicGates.length > 0
                              ? `Accepts all categories at ${dynamicGates[0]} / All Gates.`
                              : `Accepts all ${dynamicTierOptions.filter(t => t.id !== 'ALL').map(t => t.label).join(' & ') || 'event'} passes from single entry.`}
                          </span>
                        </div>
                      </label>

                      {dynamicTierOptions.length > 2 && (
                        <label className="flex items-start gap-2 p-3 bg-stone-50 border border-stone-200 rounded-2xl cursor-pointer">
                          <input
                            type="radio"
                            name="preset"
                            checked={batchPreset === 'DYNAMIC_SPLIT'}
                            onChange={() => setBatchPreset('DYNAMIC_SPLIT')}
                            className="mt-0.5"
                          />
                          <div>
                            <span className="font-black text-stone-900 block">
                              Split Stations Across Event Categories
                            </span>
                            <span className="text-[10px] text-stone-600">
                              Distributes stations evenly across: {dynamicTierOptions.filter(t => t.id !== 'ALL').map(t => t.label).join(', ')}.
                            </span>
                          </div>
                        </label>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div>
                <label className="font-black text-stone-700 block mb-1">Total Scanner Stations to Provision:</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={batchCount}
                  onChange={(e) => setBatchCount(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-bold focus:bg-white focus:outline-rose-600"
                />
              </div>
            </div>

            <div className="px-5 sm:px-6 py-3.5 border-t border-stone-100 flex items-center justify-end gap-2.5 flex-shrink-0 bg-stone-50/80">
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBatchGenerate}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl text-xs transition-all shadow-sm cursor-pointer"
              >
                Generate {batchCount} Stations Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Camera Viewfinder Test Modal */}
      {showTestCamera && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-3 sm:p-5">
          <div className="bg-[#FAF9F6] rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-4 sm:p-5 shadow-2xl space-y-3 relative">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase text-rose-700">
                Super Admin Test Viewfinder
              </span>
              <button
                type="button"
                onClick={() => setShowTestCamera(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-200"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <ScannerPage />
          </div>
        </div>
      )}

      {/* MODAL 5: Reset Scanner & Pass Status Confirmation (Krishna Only) */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !resetting) setShowResetModal(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-stone-200 space-y-4 animate-in fade-in-50 duration-150 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2 text-rose-600">
                <AlertTriangleIcon className="w-5 h-5 flex-shrink-0" />
                <h3 className="font-black text-sm tracking-wide text-stone-900 uppercase">
                  Reset All Pass &amp; Scanner Status
                </h3>
              </div>
              <button
                type="button"
                disabled={resetting}
                onClick={() => setShowResetModal(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-all cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-stone-600">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-1 text-amber-900">
                <p className="font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  Target Event: {currentProgram?.name || activeEventId}
                </p>
                <p className="text-[11px] text-amber-800">
                  This reset strictly applies to this selected event and returns all passes to clean unadmitted status.
                </p>
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3.5 space-y-2">
                <p className="font-bold text-stone-800 uppercase tracking-wider text-[11px]">
                  What will be reset:
                </p>
                <ul className="space-y-1 list-disc list-inside text-[11px] text-stone-600">
                  <li>All passes reset to <strong>unmarked</strong> (scan count zeroed, first scan timestamp cleared)</li>
                  <li>All scanner stations reset to <strong>0 admitted, 0 duplicates</strong></li>
                  <li>Cross-gate live admission ticker logs cleared</li>
                </ul>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-emerald-900 font-semibold text-[11px]">
                ✓ Safe Operational Guarantee: Attendee registrations, inquiry IDs, tickets, and mobile numbers will <strong>NOT</strong> be deleted. Only gate scanner attendance markers are reset.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 border border-stone-200 text-stone-600 font-bold rounded-xl text-xs hover:bg-stone-50 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetAllStatus}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer disabled:opacity-50"
              >
                {resetting ? (
                  <>
                    <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                    <span>Resetting Status...</span>
                  </>
                ) : (
                  <>
                    <AlertTriangleIcon className="w-3.5 h-3.5" />
                    <span>Yes, Reset Status</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScannerManagementPage;
