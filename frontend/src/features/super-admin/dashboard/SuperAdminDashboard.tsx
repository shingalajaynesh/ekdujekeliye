'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAdmin } from '../../admin/context/AdminContext';
import { dashboardApi, DashboardSummary, TierStat } from '../../../services/admin/dashboardApi';
import { settingsApi } from '../../../services/admin/settingsApi';
import { DatabaseStats } from '../../../types';
import { ExecutiveOperationsDashboard } from '../../admin/dashboard/components/ExecutiveOperationsDashboard';
import { PassViewAuditTelemetry } from './PassViewAuditTelemetry';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';
import { BookOpenIcon, ChevronRightIcon } from '../../../components/Icons';

export const SuperAdminDashboard = () => {
  const { selectedProgramId, programs, setActiveSection } = useAdmin();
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
  const [capacity, setCapacity] = useState<number>(1000);
  const [availableSlots, setAvailableSlots] = useState<number>(1000);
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
  const [dbStats, setDbStats] = useState<DatabaseStats | null>(null);
  const [dateRange, setDateRange] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const fetchCommandStats = useCallback(async () => {
    try {
      const [dash, db] = await Promise.all([
        dashboardApi.getAdminDashboard({ eventId: selectedProgramId, dateRange, startDate, endDate }).catch(() => null),
        settingsApi.getDbStatus().catch(() => null)
      ]);

      if (dash && dash.stats) {
        const s = dash.stats;
        const total = s.total || 0;
        const app = s.approved || 0;
        const pend = s.pending || 0;
        const rej = s.rejected || 0;
        const matched = programs.find((p) => p.id === selectedProgramId || p.slug === selectedProgramId);
        const cap = matched?.capacity && matched.capacity > 0 ? matched.capacity : (dash.selectedEvent?.capacity || s.capacity || 1000);
        const rawStatus = matched?.status || dash.selectedEvent?.status || s.status || 'upcoming';
        const isFull = cap > 0 && app >= cap;
        const isClosed = rawStatus === 'registration_closed' || Boolean(s.isClosed);
        const avail = (isFull || isClosed) ? 0 : Math.max(0, cap - app);

        setTotalInquiries(total);
        setApprovedCount(app);
        setPendingCount(pend);
        setRejectedCount(rej);
        setPresentCount(s.present || 0);
        setAttendanceRate(s.attendanceRate || 0);
        setRegularTotal(s.regularTotal || 0);
        setVipTotal(s.vipTotal || 0);
        setRegularApproved(s.regularApproved || 0);
        setVipApproved(s.vipApproved || 0);
        setCapacity(cap);
        setAvailableSlots(avail);
        setIsHousefull(isFull);
        setEventStatus(rawStatus);
        setTierStats(s.tierStats || []);
        setTimeline(s.timeline || []);
        setCityStats(s.cityStats || []);
        setRecentSubmissions(dash.recentSubmissions || []);
        setSelectedEvent(dash.selectedEvent || null);
        setPhotosUploaded(s.photosUploaded ?? (total - (s.photosMissing || 0)));
        setPhotosMissing(s.photosMissing || 0);

        if (dash.selectedEvent) {
          setSelectedEventName(`${dash.selectedEvent.name} (${formatToDDMMYYYY(dash.selectedEvent.date)})`);
        } else if (matched) {
          setSelectedEventName(`${matched.name} (${formatToDDMMYYYY(matched.date)})`);
        } else {
          setSelectedEventName('Global Master Scope (All Events)');
        }
      }

      if (db) setDbStats(db);
    } catch (err) {
      console.error('Failed to load Krishna command metrics:', err);
    }
  }, [selectedProgramId, programs, dateRange, startDate, endDate]);

  useEffect(() => {
    fetchCommandStats();
  }, [fetchCommandStats]);

  return (
    <div className="space-y-6">
      {/* Super Admin Database Infrastructure Telemetry Banner */}
      {dbStats && (
        <div className="p-4 bg-white border border-stone-200/90 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <div>
              <span className="text-xs font-extrabold text-stone-800 uppercase tracking-tight block">
                MongoDB Atlas Infrastructure Telemetry
              </span>
              <span className="text-[11px] text-stone-500 font-medium">
                Storage: {(Number(dbStats.storageSizeMB ?? dbStats.dataSizeMB ?? 0)).toFixed(1)} MB / {Number(dbStats.totalLimitMB || 512)} MB limit
              </span>
            </div>
          </div>

          <div className="w-full sm:w-64 space-y-1">
            <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all ${(Number(dbStats.storageSizeMB ?? dbStats.dataSizeMB ?? 0) / Number(dbStats.totalLimitMB || 512)) > 0.8 ? 'bg-[#9F1239]' : 'bg-[#047857]'
                  }`}
                style={{ width: `${Math.min(100, (Number(dbStats.storageSizeMB ?? dbStats.dataSizeMB ?? 0) / Number(dbStats.totalLimitMB || 512)) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-stone-400 font-semibold">
              <span>{((Number(dbStats.storageSizeMB ?? dbStats.dataSizeMB ?? 0) / Number(dbStats.totalLimitMB || 512)) * 100).toFixed(1)}% Used</span>
              <span>Atlas Primary Cluster</span>
            </div>
          </div>
        </div>
      )}

      {/* Book Orders Fulfillment Quick Access Card */}
      <div className="p-4 sm:p-5 bg-white border border-stone-200/90 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
            <BookOpenIcon className="w-5 h-5 text-rose-700" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-stone-900 tracking-tight">
                'એક દૂજે કે લિયે' પુસ્તક ઓર્ડર &bull; Book Orders
              </span>
              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold uppercase tracking-wider">
                ₹249 Nationwide
              </span>
            </div>
            <p className="text-xs text-stone-500 font-medium mt-0.5">
              પુસ્તક ખરીદી, ડિલિવરી એડ્રેસ, કુરિયર ટ્રેકિંગ (AWB) અને વ્હોટ્સએપ ડિસ્પેચ મેનેજમેન્ટ
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveSection('book_orders')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 active:scale-95 text-white font-bold text-xs shadow-xs transition-all cursor-pointer shrink-0"
        >
          <span>Manage Book Orders</span>
          <ChevronRightIcon className="w-3.5 h-3.5" />
        </button>
      </div>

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
        tierStats={tierStats}
        timeline={timeline}
        cityStats={cityStats}
        recentSubmissions={recentSubmissions}
        photosUploaded={photosUploaded}
        photosMissing={photosMissing}
        isSuperAdmin={true}
      />

      {/* External Pass Access Telemetry */}
      <PassViewAuditTelemetry selectedEventId={selectedProgramId} />
    </div>
  );
};

