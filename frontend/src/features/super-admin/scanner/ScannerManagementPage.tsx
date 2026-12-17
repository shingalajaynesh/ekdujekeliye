'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../config';
import { useAdmin } from '../../admin/context/AdminContext';
import { ScannerStationData } from '../../admin/scanner/types';
import {
  UsersIcon,
  ExternalLinkIcon
} from '../../../components/Icons';
import { clearOfflineScansForEvent } from '../../../services/scannerDb';
import { clearStoredRecentAdmissions } from '../../admin/scanner/hooks/useRecentAdmissions';

export interface LiveFeedItem {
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

function deriveZoneTierCode(zone: { id?: string; name?: string; code?: string }): string {
  // Same rule as the backend's resolveTierCode: a code set on the tier wins.
  const explicit = String(zone.code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (explicit) return explicit;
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
import { ScannerResetModal } from './ScannerResetModal';
import { ScannerCameraTestModal } from './ScannerCameraTestModal';
import { ScannerBatchCreateModal } from './ScannerBatchCreateModal';
import { ScannerStationFormModal } from './ScannerStationFormModal';
import { ScannerPairModal } from './ScannerPairModal';
import { ScannerLiveFeedSection } from './ScannerLiveFeedSection';
import { ScannerFleetTableSection } from './ScannerFleetTableSection';
import { ScannerMetricCards } from './ScannerMetricCards';
import { ScannerManagementHeader } from './ScannerManagementHeader';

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
      <ScannerManagementHeader
        isKrishna={isKrishna}
        setShowResetModal={setShowResetModal}
        handleOpenAdd={handleOpenAdd}
        setShowBatchModal={setShowBatchModal}
        setShowTestCamera={setShowTestCamera}
        activeEventId={activeEventId}
        setSelectedProgramId={setSelectedProgramId}
        programs={programs}
      />

      <ScannerMetricCards
        totalAdmittedAll={totalAdmittedAll}
        eventPresentCount={eventPresentCount}
        activeCount={activeCount}
        stations={stations}
        totalDuplicatesAll={totalDuplicatesAll}
      />

      <ScannerFleetTableSection
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        setSelectedGateFilter={setSelectedGateFilter}
        selectedGateFilter={selectedGateFilter}
        dynamicGates={dynamicGates}
        loading={loading}
        filteredStations={filteredStations}
        handleOpenAdd={handleOpenAdd}
        dynamicTierOptions={dynamicTierOptions}
        handleRegenerateStationPin={handleRegenerateStationPin}
        handleOpenPairing={handleOpenPairing}
        handleOpenEdit={handleOpenEdit}
        handleDeleteStation={handleDeleteStation}
      />

      <ScannerLiveFeedSection
        liveFeed={liveFeed}
      />

      <ScannerPairModal
        showPairModal={showPairModal}
        pairingStation={pairingStation}
        setShowPairModal={setShowPairModal}
        pairingQrUrl={pairingQrUrl}
        pairingFullUrl={pairingFullUrl}
        handleCopyPairingUrl={handleCopyPairingUrl}
      />

      <ScannerStationFormModal
        showAddModal={showAddModal}
        setShowAddModal={setShowAddModal}
        handleSaveStation={handleSaveStation}
        editingStation={editingStation}
        formStationNumber={formStationNumber}
        setFormStationNumber={setFormStationNumber}
        formName={formName}
        setFormName={setFormName}
        dynamicGates={dynamicGates}
        formGate={formGate}
        setFormGate={setFormGate}
        formCustomGate={formCustomGate}
        setFormCustomGate={setFormCustomGate}
        formQuota={formQuota}
        setFormQuota={setFormQuota}
        setFormPin={setFormPin}
        formPin={formPin}
        formOperatorPhone={formOperatorPhone}
        setFormOperatorPhone={setFormOperatorPhone}
        formOperatorName={formOperatorName}
        setFormOperatorName={setFormOperatorName}
        dynamicTierOptions={dynamicTierOptions}
        formTiers={formTiers}
        handleToggleTier={handleToggleTier}
        isSavingStation={isSavingStation}
      />

      <ScannerBatchCreateModal
        showBatchModal={showBatchModal}
        setShowBatchModal={setShowBatchModal}
        currentProgram={currentProgram}
        isMegaEvent={isMegaEvent}
        batchPreset={batchPreset}
        setBatchPreset={setBatchPreset}
        dynamicGates={dynamicGates}
        dynamicTierOptions={dynamicTierOptions}
        batchCount={batchCount}
        setBatchCount={setBatchCount}
        handleBatchGenerate={handleBatchGenerate}
      />

      <ScannerCameraTestModal
        showTestCamera={showTestCamera}
        setShowTestCamera={setShowTestCamera}
      />

      <ScannerResetModal
        showResetModal={showResetModal}
        resetting={resetting}
        setShowResetModal={setShowResetModal}
        currentProgram={currentProgram}
        activeEventId={activeEventId}
        handleResetAllStatus={handleResetAllStatus}
      />
    </div>
  );
};

export default ScannerManagementPage;
