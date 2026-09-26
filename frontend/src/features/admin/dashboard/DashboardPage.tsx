'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAdmin } from '../context/AdminContext';
import { dashboardApi, DashboardSummary, TierStat } from '../../../services/admin/dashboardApi';
import { ExecutiveOperationsDashboard } from './components/ExecutiveOperationsDashboard';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';

export const DashboardPage = () => {
  const { selectedProgramId, programs, loadingPrograms, role } = useAdmin();
  const [totalInquiries, setTotalInquiries] = useState<number>(0);
  const [approvedCount, setApprovedCount] = useState<number>(0);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [rejectedCount, setRejectedCount] = useState<number>(0);
  const [regularTotal, setRegularTotal] = useState<number>(0);
  const [vipTotal, setVipTotal] = useState<number>(0);
  const [regularApproved, setRegularApproved] = useState<number>(0);
  const [vipApproved, setVipApproved] = useState<number>(0);
  const [presentCount, setPresentCount] = useState<number>(0);
  const [attendanceRate, setAttendanceRate] = useState<number>(0);
  const [capacity, setCapacity] = useState<number>(1184);
  const [availableSlots, setAvailableSlots] = useState<number>(1184);
  const [isHousefull, setIsHousefull] = useState<boolean>(false);
  const [eventStatus, setEventStatus] = useState<string>('upcoming');
  const [selectedEventName, setSelectedEventName] = useState<string>('');
  const [selectedEvent, setSelectedEvent] = useState<DashboardSummary['selectedEvent'] | null>(null);
  const [tierStats, setTierStats] = useState<TierStat[]>([]);
  const [timeline, setTimeline] = useState<Array<{ date: string; total: number; approved: number }>>([]);
  const [cityStats, setCityStats] = useState<Array<{ city: string; count: number; percentage: number }>>([]);
  const [recentSubmissions, setRecentSubmissions] = useState<DashboardSummary['recentSubmissions']>([]);
  const [photosUploaded, setPhotosUploaded] = useState<number>(0);
  const [photosMissing, setPhotosMissing] = useState<number>(0);
  const [dateRange, setDateRange] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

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

    try {
      const effectiveProgramId = (role === 'staff' && (!selectedProgramId || selectedProgramId === 'all') && programs.length > 0)
        ? programs[0].id
        : selectedProgramId;

      const data: DashboardSummary = await dashboardApi.getAdminDashboard({
        eventId: effectiveProgramId,
        dateRange,
        startDate,
        endDate
      });
      if (data && data.stats) {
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
      }
    } catch (err: unknown) {
      console.error('Failed to load operational stats:', err);
    }
  }, [selectedProgramId, programs, loadingPrograms, role, dateRange, startDate, endDate]);

  useEffect(() => {
    if (loadingPrograms && !selectedProgramId) return;
    fetchStats();

    // Fast 4-second live heartbeat for gate attendance synchronization
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchStats();
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [selectedProgramId, loadingPrograms, fetchStats]);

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

