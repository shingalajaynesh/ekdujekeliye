'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { dashboardApi, DashboardSummary, RegistrationFunnel, TierStat } from '../../../../services/admin/dashboardApi';
import { apiClient, clearApiClientCache } from '../../../../services/apiClient';
import { Program } from '../../../../types';
import { formatToDDMMYYYY } from '../../../../utils/dateFormat';

const cachedDashboardMap = new Map<string, DashboardSummary>();

export interface OverviewScannerFeedItem {
  scanId?: string;
  inquiryId?: string;
  coupleName?: string;
  gate?: string;
  stationNumber?: number | null;
  operatorName?: string;
  isVip?: boolean;
  timestamp?: string;
}

export interface OverviewScannerHealth {
  activeStations: number;
  totalStations: number;
  duplicateScans: number;
  activeDevices: number;
  recentCheckIns: OverviewScannerFeedItem[];
}

export interface UseDashboardMetricsParams {
  selectedProgramId: string;
  programs: Program[];
  loadingPrograms: boolean;
  role?: string;
  activeSection?: string;
  isSuperAdmin?: boolean;
  canViewDashboard?: boolean;
  canViewScanner?: boolean;
}

export function useDashboardMetrics({
  selectedProgramId,
  programs,
  loadingPrograms,
  role,
  activeSection,
  isSuperAdmin = false,
  canViewDashboard = true,
  canViewScanner = true
}: UseDashboardMetricsParams) {
  const initialMatched = programs.find((p) => p.id === selectedProgramId || p.slug === selectedProgramId);
  const initialCache = cachedDashboardMap.get(selectedProgramId || 'all') || cachedDashboardMap.get('all');

  const [totalInquiries, setTotalInquiries] = useState<number>(() => initialCache?.stats?.total || 0);
  const [approvedCount, setApprovedCount] = useState<number>(() => initialCache?.stats?.approved || 0);
  const [pendingCount, setPendingCount] = useState<number>(() => initialCache?.stats?.pending || 0);
  const [rejectedCount, setRejectedCount] = useState<number>(() => initialCache?.stats?.rejected || 0);
  const [regularTotal, setRegularTotal] = useState<number>(() => initialCache?.stats?.regularTotal || 0);
  const [vipTotal, setVipTotal] = useState<number>(() => initialCache?.stats?.vipTotal || 0);
  const [regularApproved, setRegularApproved] = useState<number>(() => initialCache?.stats?.regularApproved || 0);
  const [vipApproved, setVipApproved] = useState<number>(() => initialCache?.stats?.vipApproved || 0);
  const [presentCount, setPresentCount] = useState<number>(() => initialCache?.stats?.present || 0);
  const [attendanceRate, setAttendanceRate] = useState<number>(() => initialCache?.stats?.attendanceRate || 0);
  const [capacity, setCapacity] = useState<number>(() => initialCache?.selectedEvent?.capacity || initialCache?.stats?.capacity || initialMatched?.capacity || 0);
  const [availableSlots, setAvailableSlots] = useState<number>(() => initialCache?.stats?.availableSlots || 0);
  const [isHousefull, setIsHousefull] = useState<boolean>(() => Boolean(initialCache?.stats?.isHousefull));
  const [eventStatus, setEventStatus] = useState<string>(() => initialCache?.selectedEvent?.status || initialCache?.stats?.status || 'upcoming');
  const [selectedEventName, setSelectedEventName] = useState<string>(() => initialCache?.selectedEvent?.name || '');
  const [selectedEvent, setSelectedEvent] = useState<DashboardSummary['selectedEvent'] | null>(() => initialCache?.selectedEvent || null);
  const [activeEvents, setActiveEvents] = useState<DashboardSummary['activeEvents']>(() => initialCache?.activeEvents || []);
  const [tierStats, setTierStats] = useState<TierStat[]>(() => initialCache?.stats?.tierStats || []);
  const [funnel, setFunnel] = useState<RegistrationFunnel | null>(() => initialCache?.funnel || null);
  const [timeline, setTimeline] = useState<Array<{ date: string; total: number; approved: number }>>(() => initialCache?.stats?.timeline || []);
  const [cityStats, setCityStats] = useState<Array<{ city: string; count: number; percentage: number }>>(() => initialCache?.stats?.cityStats || []);
  const [recentSubmissions, setRecentSubmissions] = useState<DashboardSummary['recentSubmissions']>(() => initialCache?.recentSubmissions || []);
  const [photosUploaded, setPhotosUploaded] = useState<number>(() => initialCache?.stats?.photosUploaded || 0);
  const [photosMissing, setPhotosMissing] = useState<number>(() => initialCache?.stats?.photosMissing || 0);
  const [scannerHealth, setScannerHealth] = useState<OverviewScannerHealth | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [dateRange, setDateRange] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(() => !initialCache);
  const [loadError, setLoadError] = useState<string | null>(null);

  const requestSeqRef = useRef(0);

  const applyDashboardData = useCallback((data: DashboardSummary, effectiveProgramId: string) => {
    if (!data || !data.stats) return;
    const total = data.stats.total || 0;
    const app = data.stats.approved || 0;
    const pend = data.stats.pending || 0;
    const rej = data.stats.rejected || 0;
    const regTot = data.stats.regularTotal || 0;
    const vTot = data.stats.vipTotal || 0;
    const regApp = data.stats.regularApproved || 0;
    const vApp = data.stats.vipApproved || 0;
    const matched = programs.find((p) => p.id === effectiveProgramId || p.slug === effectiveProgramId);
    const cap = matched?.capacity && matched.capacity > 0
      ? matched.capacity
      : (data.selectedEvent?.capacity || data.stats.capacity || 0); // 0 = unknown, shown as such
    const rawStatus = matched?.status || data.selectedEvent?.status || data.stats.status || 'upcoming';
    const isCapacityFull = cap > 0 && app >= cap;
    const isClosed = rawStatus === 'registration_closed' || Boolean(data.stats.isClosed);
    const effectiveStatus = isCapacityFull
      ? 'housefull'
      : rawStatus === 'housefull'
      ? (cap > 0 && app / cap >= 0.85 ? 'few_seats' : 'upcoming')
      : rawStatus;
    const avail = (isCapacityFull || isClosed) ? 0 : Math.max(0, cap - app);

    setTotalInquiries(total);
    setApprovedCount(app);
    setPendingCount(pend);
    setRejectedCount(rej);
    setPresentCount(data.stats.present || 0);
    setAttendanceRate(data.stats.attendanceRate || 0);
    setRegularTotal(regTot);
    setVipTotal(vTot);
    setRegularApproved(regApp);
    setVipApproved(vApp);
    setCapacity(cap);
    setAvailableSlots(avail);
    setIsHousefull(isCapacityFull);
    setEventStatus(effectiveStatus);
    setTierStats(data.stats.tierStats || []);
    setFunnel(data.funnel || null);
    setTimeline(data.stats.timeline || []);
    setCityStats(data.stats.cityStats || []);
    setRecentSubmissions(data.recentSubmissions || []);
    setSelectedEvent(data.selectedEvent || null);
    setActiveEvents(Array.isArray(data.activeEvents) ? data.activeEvents : []);
    setPhotosUploaded(data.stats.photosUploaded ?? (total - (data.stats.photosMissing || 0)));
    setPhotosMissing(data.stats.photosMissing || 0);

    if (data.selectedEvent) {
      setSelectedEventName(`${data.selectedEvent.name} (${formatToDDMMYYYY(data.selectedEvent.date)})`);
    } else if (matched) {
      setSelectedEventName(`${matched.name} (${formatToDDMMYYYY(matched.date)})`);
    } else if (role === 'staff') {
      setSelectedEventName(programs.length === 0 ? 'No Assigned Events' : `${programs[0].name} (${formatToDDMMYYYY(programs[0].date)})`);
    } else {
      setSelectedEventName(isSuperAdmin ? 'Global Master Scope (All Events)' : 'All Events Scope');
    }
  }, [programs, role, isSuperAdmin]);

  const fetchStats = useCallback(async (opts?: { manual?: boolean }) => {
    const manual = Boolean(opts?.manual);

    if (!canViewDashboard) {
      setScannerHealth(null);
      setLoading(false);
      setIsRefreshing(false);
      return;
    }

    if (role === 'staff' && !loadingPrograms && programs.length === 0) {
      setTotalInquiries(0);
      setApprovedCount(0);
      setPendingCount(0);
      setRejectedCount(0);
      setRegularTotal(0);
      setVipTotal(0);
      setRegularApproved(0);
      setVipApproved(0);
      setPresentCount(0);
      setAttendanceRate(0);
      setCapacity(0);
      setAvailableSlots(0);
      setIsHousefull(false);
      setEventStatus('upcoming');
      setSelectedEventName('No Assigned Events');
      setSelectedEvent(null);
      setActiveEvents([]);
      setTierStats([]);
      setFunnel(null);
      setTimeline([]);
      setCityStats([]);
      setRecentSubmissions([]);
      setPhotosUploaded(0);
      setPhotosMissing(0);
      setScannerHealth(null);
      setLoading(false);
      setIsRefreshing(false);
      return;
    }

    if (manual) {
      clearApiClientCache();
      setIsRefreshing(true);
    }

    const effectiveProgramId = (role === 'staff' && (!selectedProgramId || selectedProgramId === 'all') && programs.length > 0)
      ? programs[0].id
      : selectedProgramId;

    const cacheKey = `${effectiveProgramId || 'all'}_${dateRange}_${startDate}_${endDate}`;
    const cachedData = !manual ? cachedDashboardMap.get(cacheKey) : undefined;
    if (cachedData) {
      applyDashboardData(cachedData, effectiveProgramId || 'all');
      setLoading(false);
    } else if (!manual) {
      setLoading(true);
    }

    const seq = ++requestSeqRef.current;
    const isSingleEvent = Boolean(effectiveProgramId && effectiveProgramId !== 'all');

    try {
      const [data, feedRes, statsRes, stationsRes] = await Promise.all([
        dashboardApi.getAdminDashboard({
          eventId: effectiveProgramId,
          dateRange,
          startDate,
          endDate
        }),
        canViewScanner
          ? apiClient<{ feed?: any[] }>(
              `/api/admin/scanner/feed?eventId=${encodeURIComponent(effectiveProgramId || 'all')}`,
              { skipCache: manual }
            ).catch(() => null)
          : Promise.resolve(null),
        isSingleEvent && canViewScanner
          ? apiClient<{ duplicateScans?: number; activeDeviceCount?: number }>(
              `/api/admin/scanner/stats?eventId=${encodeURIComponent(effectiveProgramId!)}`,
              { skipCache: manual }
            ).catch(() => null)
          : Promise.resolve(null),
        isSingleEvent && canViewScanner
          ? apiClient<{ activeStations?: number; totalStations?: number }>(
              `/api/admin/scanner/stations?eventId=${encodeURIComponent(effectiveProgramId!)}`,
              { skipCache: manual }
            ).catch(() => null)
          : Promise.resolve(null)
      ]);

      if (seq !== requestSeqRef.current) return;

      if (data && data.stats) {
        cachedDashboardMap.set(cacheKey, data);
        applyDashboardData(data, effectiveProgramId || 'all');
        setLoadError(null);
      }

      const rawFeed = Array.isArray(feedRes?.feed) ? feedRes.feed : [];
      const recentCheckIns: OverviewScannerFeedItem[] = rawFeed
        .filter((item) => !item?.result || item.result === 'ACCEPTED')
        .slice(0, 3)
        .map((item) => ({
          scanId: item.scanId,
          inquiryId: item.inquiryId,
          coupleName: item.coupleName,
          gate: item.gate,
          stationNumber: item.stationNumber,
          operatorName: item.operatorName,
          isVip: Boolean(item.isVip),
          timestamp: item.timestamp
        }));

      setScannerHealth({
        activeStations: stationsRes?.activeStations ?? 0,
        totalStations: stationsRes?.totalStations ?? 0,
        duplicateScans: statsRes?.duplicateScans ?? 0,
        activeDevices: statsRes?.activeDeviceCount ?? 0,
        recentCheckIns
      });

      setLastUpdatedAt(new Date());
    } catch (err: unknown) {
      if (seq === requestSeqRef.current) {
        console.error('Failed to load operational stats:', err);
        setLoadError(err instanceof Error && err.message ? err.message : 'Could not load the latest numbers.');
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [selectedProgramId, programs, loadingPrograms, role, dateRange, startDate, endDate, applyDashboardData, canViewDashboard, canViewScanner]);

  useEffect(() => {
    if (loadingPrograms && !selectedProgramId) return;
    fetchStats();

    const interval = setInterval(() => {
      if (
        (!activeSection || activeSection === 'dashboard') &&
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible'
      ) {
        fetchStats();
      }
    }, 15000);

    return () => clearInterval(interval);
  }, [selectedProgramId, loadingPrograms, activeSection, fetchStats]);

  const refreshStats = useCallback(async () => {
    await fetchStats({ manual: true });
  }, [fetchStats]);

  const isStaffEmpty = role === 'staff' && !loadingPrograms && programs.length === 0;

  return {
    loadError,
    totalInquiries,
    approvedCount,
    pendingCount,
    rejectedCount,
    regularTotal,
    vipTotal,
    regularApproved,
    vipApproved,
    presentCount,
    attendanceRate,
    capacity,
    availableSlots,
    isHousefull,
    eventStatus,
    selectedEventName,
    selectedEvent,
    activeEvents,
    isStaffEmpty,
    tierStats,
    funnel,
    timeline,
    cityStats,
    recentSubmissions,
    photosUploaded,
    photosMissing,
    scannerHealth,
    lastUpdatedAt,
    isRefreshing,
    refreshStats,
    dateRange,
    setDateRange,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    loading
  };
}
