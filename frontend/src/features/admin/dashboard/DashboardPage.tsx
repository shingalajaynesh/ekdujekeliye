'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAdmin } from '../context/AdminContext';
import { dashboardApi, DashboardSummary, TierStat } from '../../../services/admin/dashboardApi';
import { ExecutiveOperationsDashboard } from './components/ExecutiveOperationsDashboard';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';

const cachedDashboardMap = new Map<string, DashboardSummary>();

export const DashboardPage = () => {
  const { selectedProgramId, programs, loadingPrograms, role, activeSection } = useAdmin();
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
  const [capacity, setCapacity] = useState<number>(() => initialCache?.selectedEvent?.capacity || initialCache?.stats?.capacity || 1184);
  const [availableSlots, setAvailableSlots] = useState<number>(() => initialCache?.stats?.availableSlots || 1184);
  const [isHousefull, setIsHousefull] = useState<boolean>(() => Boolean(initialCache?.stats?.isHousefull));
  const [eventStatus, setEventStatus] = useState<string>(() => initialCache?.selectedEvent?.status || initialCache?.stats?.status || 'upcoming');
  const [selectedEventName, setSelectedEventName] = useState<string>(() => initialCache?.selectedEvent?.name || '');
  const [selectedEvent, setSelectedEvent] = useState<DashboardSummary['selectedEvent'] | null>(() => initialCache?.selectedEvent || null);
  const [tierStats, setTierStats] = useState<TierStat[]>(() => initialCache?.stats?.tierStats || []);
  const [timeline, setTimeline] = useState<Array<{ date: string; total: number; approved: number }>>(() => initialCache?.stats?.timeline || []);
  const [cityStats, setCityStats] = useState<Array<{ city: string; count: number; percentage: number }>>(() => initialCache?.stats?.cityStats || []);
  const [recentSubmissions, setRecentSubmissions] = useState<DashboardSummary['recentSubmissions']>(() => initialCache?.recentSubmissions || []);
  const [photosUploaded, setPhotosUploaded] = useState<number>(() => initialCache?.stats?.photosUploaded || 0);
  const [photosMissing, setPhotosMissing] = useState<number>(() => initialCache?.stats?.photosMissing || 0);
  const [dateRange, setDateRange] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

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
    const cap = matched?.capacity && matched.capacity > 0 ? matched.capacity : (data.selectedEvent?.capacity || data.stats.capacity || (role === 'staff' && programs.length === 0 ? 0 : 1000));
    const rawStatus = matched?.status || data.selectedEvent?.status || data.stats.status || 'upcoming';
    const isCapacityFull = cap > 0 && app >= cap;
    const housefull = isCapacityFull;
    const isClosed = rawStatus === 'registration_closed' || Boolean(data.stats.isClosed);
    const effectiveStatus = isCapacityFull
      ? 'housefull'
      : rawStatus === 'housefull'
      ? (cap > 0 && app / cap >= 0.85 ? 'few_seats' : 'upcoming')
      : rawStatus;
    const avail = (housefull || isClosed) ? 0 : Math.max(0, cap - app);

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
    setIsHousefull(housefull);
    setEventStatus(effectiveStatus);
    setTierStats(data.stats.tierStats || []);
    setTimeline(data.stats.timeline || []);
    setCityStats(data.stats.cityStats || []);
    setRecentSubmissions(data.recentSubmissions || []);
    setSelectedEvent(data.selectedEvent || null);
    setPhotosUploaded(data.stats.photosUploaded ?? (total - (data.stats.photosMissing || 0)));
    setPhotosMissing(data.stats.photosMissing || 0);

    if (data.selectedEvent) {
      setSelectedEventName(`${data.selectedEvent.name} (${formatToDDMMYYYY(data.selectedEvent.date)})`);
    } else if (matched) {
      setSelectedEventName(`${matched.name} (${formatToDDMMYYYY(matched.date)})`);
    } else if (role === 'staff') {
      setSelectedEventName(programs.length === 0 ? 'No Assigned Events' : `${programs[0].name} (${formatToDDMMYYYY(programs[0].date)})`);
    } else {
      setSelectedEventName('All Events Scope');
    }
  }, [programs, role]);

  const fetchStats = useCallback(async () => {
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
      setTierStats([]);
      setTimeline([]);
      setCityStats([]);
      setRecentSubmissions([]);
      setPhotosUploaded(0);
      setPhotosMissing(0);
      return;
    }

    const effectiveProgramId = (role === 'staff' && (!selectedProgramId || selectedProgramId === 'all') && programs.length > 0)
      ? programs[0].id
      : selectedProgramId;

    // Multi-key SWR cache for 0ms filter toggling
    const cacheKey = `${effectiveProgramId || 'all'}_${dateRange}_${startDate}_${endDate}`;
    const cachedData = cachedDashboardMap.get(cacheKey);
    if (cachedData) {
      applyDashboardData(cachedData, effectiveProgramId || 'all');
    }

    try {
      const data: DashboardSummary = await dashboardApi.getAdminDashboard({
        eventId: effectiveProgramId,
        dateRange,
        startDate,
        endDate
      });
      if (data && data.stats) {
        cachedDashboardMap.set(cacheKey, data);
        applyDashboardData(data, effectiveProgramId || 'all');
      }
    } catch (err: unknown) {
      console.error('Failed to load operational stats:', err);
    }
  }, [selectedProgramId, programs, loadingPrograms, role, dateRange, startDate, endDate, applyDashboardData]);

  useEffect(() => {
    if (loadingPrograms && !selectedProgramId) return;
    fetchStats();

    // 15-second live heartbeat for gate attendance synchronization without database overload
    const interval = setInterval(() => {
      if (activeSection === 'dashboard' && typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchStats();
      }
    }, 15000);

    return () => clearInterval(interval);
  }, [selectedProgramId, loadingPrograms, activeSection, fetchStats]);

  const isStaffEmpty = role === 'staff' && !loadingPrograms && programs.length === 0;

  return (
    <div className="space-y-6">
      {/* Executive Operations Command & Analytics Dashboard */}
      <ExecutiveOperationsDashboard
        dateRange={dateRange}
        startDate={startDate}
        endDate={endDate}
        onDateRangeChange={(range, start, end) => {
          setDateRange(range);
          setStartDate(start || '');
          setEndDate(end || '');
        }}
        totalInquiries={totalInquiries}
        approvedCount={approvedCount}
        pendingCount={pendingCount}
        rejectedCount={rejectedCount}
        presentCount={presentCount}
        attendanceRate={attendanceRate}
        regularTotal={regularTotal}
        vipTotal={vipTotal}
        regularApproved={regularApproved}
        vipApproved={vipApproved}
        capacity={capacity}
        availableSlots={availableSlots}
        isHousefull={isHousefull}
        eventStatus={eventStatus}
        selectedEventName={selectedEventName}
        selectedEvent={selectedEvent}
        isStaffEmpty={isStaffEmpty}
        tierStats={tierStats}
        timeline={timeline}
        cityStats={cityStats}
        recentSubmissions={recentSubmissions}
        photosUploaded={photosUploaded}
        photosMissing={photosMissing}
      />
    </div>
  );
};

