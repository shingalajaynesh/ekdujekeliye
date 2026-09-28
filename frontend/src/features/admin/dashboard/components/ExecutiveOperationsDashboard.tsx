'use client';

import React from 'react';
import { TierStat, DashboardSummary } from '../../../../services/admin/dashboardApi';
import { useAdmin } from '../../context/AdminContext';
import { LuxuryDateRangePicker } from '../../../../components/LuxuryDateRangePicker';

export interface ExecutiveOperationsDashboardProps {
  dateRange?: string;
  startDate?: string;
  endDate?: string;
  onDateRangeChange?: (range: string, start?: string, end?: string) => void;
  totalInquiries: number;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
  presentCount: number;
  attendanceRate: number;
  regularTotal: number;
  vipTotal: number;
  regularApproved: number;
  vipApproved: number;
  capacity: number;
  availableSlots: number;
  isHousefull: boolean;
  eventStatus: string;
  selectedEventName: string;
  selectedEvent?: DashboardSummary['selectedEvent'] | null;
  isStaffEmpty?: boolean;
  tierStats?: TierStat[];
  timeline?: Array<{ date: string; total: number; approved: number }>;
  cityStats?: Array<{ city: string; count: number; percentage: number }>;
  recentSubmissions?: DashboardSummary['recentSubmissions'];
  photosUploaded?: number;
  photosMissing?: number;
  isSuperAdmin?: boolean;
}

export const ExecutiveOperationsDashboard: React.FC<ExecutiveOperationsDashboardProps> = ({
  dateRange = 'all',
  startDate = '',
  endDate = '',
  onDateRangeChange,
  totalInquiries,
  approvedCount,
  pendingCount,
  rejectedCount,
  presentCount,
  attendanceRate,
  regularTotal,
  vipTotal,
  capacity,
  availableSlots,
  isHousefull,
  eventStatus,
  selectedEventName,
  selectedEvent,
  isStaffEmpty = false,
  tierStats = [],
  timeline = [],
  cityStats = [],
  recentSubmissions = [],
  photosUploaded = 0,
  photosMissing = 0,
  isSuperAdmin = false
}) => {
  const { setActiveSection } = useAdmin();

  const fillPercentage = capacity > 0 ? Math.min(100, Math.round((approvedCount / capacity) * 100)) : 0;
  const passConversionRate = totalInquiries > 0 ? parseFloat(((approvedCount / totalInquiries) * 100).toFixed(1)) : 0;
  const pendingRate = totalInquiries > 0 ? parseFloat(((pendingCount / totalInquiries) * 100).toFixed(1)) : 0;
  const rejectionRate = totalInquiries > 0 ? parseFloat(((rejectedCount / totalInquiries) * 100).toFixed(1)) : 0;
  const totalPhotos = photosUploaded + photosMissing;
  const photoCompletionRate = totalPhotos > 0 ? Math.round((photosUploaded / totalPhotos) * 100) : 100;
  const awaitingArrivalCouples = Math.max(0, approvedCount - presentCount);

  // Highest volume day in timeline
  const peakIntakeDay = React.useMemo(() => {
    if (!timeline || timeline.length === 0) return null;
    return [...timeline].sort((a, b) => b.total - a.total)[0];
  }, [timeline]);

  // Max value for timeline chart scaling
  const maxTimelineVal = React.useMemo(() => {
    if (!timeline || timeline.length === 0) return 10;
    const maxVal = Math.max(...timeline.map((t) => t.total), 1);
    return Math.ceil(maxVal * 1.2);
  }, [timeline]);

  // Total timeline intake
  const totalTimelineIntake = React.useMemo(() => {
    return (timeline || []).reduce((acc, t) => acc + t.total, 0);
  }, [timeline]);

  const avgDailyIntake = React.useMemo(() => {
    if (!timeline || timeline.length === 0) return '0.0';
    return (totalTimelineIntake / timeline.length).toFixed(1);
  }, [timeline, totalTimelineIntake]);

  const dateRangePresets = [
    { id: 'all', label: 'All Time' },
    { id: 'today', label: 'Today' },
    { id: 'yesterday', label: 'Yesterday' },
    { id: '7d', label: '7 Days' },
    { id: '30d', label: '30 Days' },
    { id: 'this_month', label: 'This Month' }
  ];

  return (
    <div className="space-y-6">
      {/* 1. Executive Operations Header Banner (Light Luxury Aesthetic) */}
      <div
        className={`p-5 sm:p-6 rounded-2xl border transition-all ${
          isHousefull
            ? 'bg-rose-50/80 border-rose-300'
            : 'bg-white border-stone-200/90 shadow-xs'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-lg bg-rose-50 text-[#881337] border border-rose-200 tracking-wider whitespace-nowrap">
                {isStaffEmpty
                  ? 'Staff Event Desk'
                  : isSuperAdmin
                  ? 'Super Admin Master Operations'
                  : 'Event Operations Command'}
              </span>

              {isStaffEmpty ? (
                <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase bg-stone-100 text-stone-700 border border-stone-200 tracking-wider whitespace-nowrap">
                  No Events Assigned
                </span>
              ) : isHousefull ? (
                <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase bg-rose-100 text-[#9F1239] border border-rose-300 tracking-wider whitespace-nowrap">
                  Capacity Full • Housefull
                </span>
              ) : eventStatus === 'registration_closed' ? (
                <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase bg-stone-100 text-stone-800 border border-stone-300 tracking-wider whitespace-nowrap">
                  Registration Closed
                </span>
              ) : fillPercentage >= 85 || eventStatus === 'few_seats' ? (
                <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase bg-amber-50 text-[#D97706] border border-amber-200 tracking-wider whitespace-nowrap">
                  Limited Seats Remaining
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase bg-emerald-50 text-[#047857] border border-emerald-200 tracking-wider whitespace-nowrap">
                  Open For Registrations
                </span>
              )}
            </div>

            <h1 className="font-extrabold text-stone-900 text-xl sm:text-2xl leading-tight tracking-tight">
              {selectedEventName || (isStaffEmpty ? 'No Events Assigned' : 'All Events Scope')}
            </h1>

            {selectedEvent?.venue && (
              <p className="text-xs text-stone-600 font-semibold flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5 text-stone-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span>{selectedEvent.venue}</span>
                {selectedEvent.time && <span>• {selectedEvent.time}</span>}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto shrink-0">
            <div className="bg-stone-50 border border-stone-200 rounded-xl px-4 py-2.5 text-left sm:text-right">
              <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider whitespace-nowrap">
                Event Hall Capacity
              </div>
              <div className="text-base font-extrabold text-stone-900 whitespace-nowrap">
                <span className="font-mono text-lg font-black">{approvedCount}</span>
                <span className="text-stone-500 font-normal"> / {capacity} couples</span>
                <span className="ml-2 text-xs font-bold text-[#047857]">({fillPercentage}%)</span>
              </div>
              <div className="text-[11px] font-semibold text-stone-600 whitespace-nowrap">
                {isHousefull ? (
                  <span className="text-[#9F1239] font-bold">0 slots remaining</span>
                ) : (
                  <span className="text-[#047857] font-bold">{availableSlots} slots remaining</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveSection('registrations')}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#881337] hover:bg-[#70102E] text-white font-extrabold text-xs shadow-xs transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <span>Manage Registrations</span>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            </button>
          </div>
        </div>

        {/* Live Progress Fill Bar */}
        <div className="mt-4 pt-3 border-t border-stone-100">
          <div className="flex justify-between items-center text-[11px] font-bold text-stone-600 mb-1.5">
            <span>Overall Venue Hall Occupancy</span>
            <span className="font-mono font-black text-stone-900">{fillPercentage}% Filled</span>
          </div>
          <div className="w-full bg-stone-100 border border-stone-200 rounded-full h-2.5 overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                isHousefull
                  ? 'bg-[#9F1239]'
                  : fillPercentage >= 85
                  ? 'bg-[#D97706]'
                  : 'bg-[#047857]'
              }`}
              style={{ width: `${fillPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2. Date Range Filter Toolbar with Quick Presets & Manual Calendar Picker */}
      {onDateRangeChange && (
        <div className="bg-white border border-stone-200/90 rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-stone-700 uppercase tracking-wider">
              Date Filter:
            </span>
            <span className="text-xs font-extrabold text-[#881337] bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-200">
              {dateRange === 'today'
                ? 'Today'
                : dateRange === 'yesterday'
                ? 'Yesterday'
                : dateRange === '7d'
                ? 'Last 7 Days'
                : dateRange === '30d'
                ? 'Last 30 Days'
                : dateRange === 'this_month'
                ? 'This Month'
                : (startDate && endDate)
                ? `${startDate} → ${endDate}`
                : 'All Time (Full Scope)'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Quick 1-Tap Presets */}
            {dateRangePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onDateRangeChange(preset.id, '', '')}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  dateRange === preset.id && !startDate && !endDate
                    ? 'bg-[#881337] text-white shadow-xs'
                    : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border border-stone-200'
                }`}
              >
                {preset.label}
              </button>
            ))}

            {/* Custom Manual Calendar Dropdown Popover */}
            <div className="w-full sm:w-auto min-w-[190px]">
              <LuxuryDateRangePicker
                label=""
                dateRange={dateRange}
                startDate={startDate}
                endDate={endDate}
                onRangeChange={(range, start, end) => onDateRangeChange(range, start, end)}
                align="right"
                size="sm"
              />
            </div>
          </div>
        </div>
      )}

      {/* 3. Executive KPI Velocity Ribbon (5 High-Density Light Luxury Cards, 2-col on mobile) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
        {/* Total Inquiries */}
        <div className="col-span-2 sm:col-span-1 lg:col-span-1 bg-white border border-stone-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#2563eb] truncate min-w-0">
              Total Inquiries
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-[#2563eb] border border-blue-200 shrink-0 whitespace-nowrap">
              <span className="hidden sm:inline">{regularTotal} Public • {vipTotal} VIP</span>
              <span className="sm:hidden">{regularTotal} Pub • {vipTotal} VIP</span>
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#2563eb] mt-2 font-mono">
            {totalInquiries}
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-stone-100 space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-stone-500 min-w-0">
              <span className="truncate">Conversion:</span>
              <span className="font-bold text-[#2563eb] font-mono shrink-0 ml-1">{passConversionRate}%</span>
            </div>
            <div className="w-full bg-blue-50 rounded-full h-1.5 overflow-hidden">
              <div className="h-full bg-[#2563eb] rounded-full" style={{ width: `${Math.min(100, passConversionRate)}%` }} />
            </div>
          </div>
        </div>

        {/* Approved Passes */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#047857] truncate min-w-0">
              Approved Passes
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-50 text-[#047857] border border-emerald-200 shrink-0 whitespace-nowrap">
              Confirmed
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#047857] mt-2 font-mono">
            {approvedCount}
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-stone-100 space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-stone-500 min-w-0">
              <span className="truncate">Capacity:</span>
              <span className="font-bold text-[#047857] font-mono shrink-0 ml-1">{fillPercentage}%</span>
            </div>
            <div className="w-full bg-emerald-50 rounded-full h-1.5 overflow-hidden">
              <div className="h-full bg-[#047857] rounded-full" style={{ width: `${fillPercentage}%` }} />
            </div>
          </div>
        </div>

        {/* Gate Admitted */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#15803d] truncate min-w-0">
              Gate Admitted
            </span>
            <span className="flex items-center gap-1 text-[9px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full bg-green-50 text-[#15803d] border border-green-200 shrink-0 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              Live Sync
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#15803d] mt-2 font-mono">
            {presentCount}
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-stone-100 space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-stone-500 min-w-0">
              <span className="truncate">Attendance:</span>
              <span className="font-bold text-[#15803d] font-mono shrink-0 ml-1">{attendanceRate}%</span>
            </div>
            <div className="text-[10px] text-stone-500 font-medium truncate">
              {awaitingArrivalCouples} awaiting
            </div>
          </div>
        </div>

        {/* Pending Review */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#D97706] truncate min-w-0">
              Pending Review
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full bg-amber-50 text-[#D97706] border border-amber-200 shrink-0 whitespace-nowrap">
              {pendingRate}% Vol
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#D97706] mt-2 font-mono">
            {pendingCount}
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-stone-100 space-y-1">
            <div className="text-[11px] text-stone-500 font-semibold truncate">
              Awaiting verification
            </div>
            <div className="w-full bg-amber-50 rounded-full h-1.5 overflow-hidden">
              <div className="h-full bg-[#D97706] rounded-full" style={{ width: `${Math.min(100, pendingRate)}%` }} />
            </div>
          </div>
        </div>

        {/* Rejected / Failed */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#9F1239] truncate min-w-0">
              Rejected / Failed
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full bg-rose-50 text-[#9F1239] border border-rose-200 shrink-0 whitespace-nowrap">
              {rejectionRate}%
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#9F1239] mt-2 font-mono">
            {rejectedCount}
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-stone-100 space-y-1">
            <div className="text-[11px] text-stone-500 font-semibold truncate">
              Declined or failed
            </div>
            <div className="w-full bg-rose-50 rounded-full h-1.5 overflow-hidden">
              <div className="h-full bg-[#9F1239] rounded-full" style={{ width: `${Math.min(100, rejectionRate)}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* 4. Dynamic Ticket Tier Comparative Bar Chart Visualizer */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#881337] bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-200">
                Tier Intelligence
              </span>
              <span className="text-xs font-semibold text-stone-500">
                {tierStats.length} {tierStats.length === 1 ? 'Tier Configured' : 'Tiers Configured'}
              </span>
            </div>
            <h2 className="text-lg font-extrabold text-stone-900 tracking-tight mt-1">
              Ticket Tier Intake & Capacity Distribution
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-stone-600">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#047857]" /> Approved
            </span>
            <span className="flex items-center gap-1.5 text-stone-600">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706]" /> Pending
            </span>
            <span className="flex items-center gap-1.5 text-stone-600">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#9F1239]" /> Rejected
            </span>
          </div>
        </div>

        {/* Dynamic Tier Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {tierStats.map((tier) => {
            const tierTot = tier.total || 0;
            const appPct = tierTot > 0 ? ((tier.approved / tierTot) * 100) : 0;
            const pendPct = tierTot > 0 ? ((tier.pending / tierTot) * 100) : 0;
            const rejPct = tierTot > 0 ? ((tier.rejected / tierTot) * 100) : 0;

            return (
              <div
                key={tier.id || tier.name}
                className={`p-4 rounded-xl border transition-all ${
                  tier.isHighestDemand
                    ? 'bg-amber-50/50 border-amber-300'
                    : 'bg-stone-50/70 border-stone-200 hover:border-stone-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-stone-900 text-base">
                        {tier.name}
                      </span>
                      {tier.isHighestDemand && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 tracking-wider">
                          <svg className="w-2.5 h-2.5 fill-current text-amber-700" viewBox="0 0 20 20">
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                          Highest Demand
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-stone-500 mt-0.5">
                      {tier.price ? `₹${tier.price.toLocaleString('en-IN')} / couple` : 'Standard Pass'}
                      {tier.capacity ? ` • Capacity: ${tier.capacity}` : ''}
                    </div>
                  </div>

                  <span className="font-mono font-black text-xl text-stone-900">
                    {tier.total}
                    <span className="text-[10px] text-stone-400 font-normal block text-right">inquiries</span>
                  </span>
                </div>

                {/* Stacked Horizontal Visualization Bar */}
                <div className="mt-3.5 space-y-1">
                  <div className="w-full bg-stone-200 rounded-full h-3 flex overflow-hidden p-0.5 gap-0.5">
                    {tierTot > 0 ? (
                      <>
                        <div
                          className="h-full bg-[#047857] rounded-sm transition-all"
                          style={{ width: `${appPct}%` }}
                          title={`Approved: ${tier.approved} (${appPct.toFixed(0)}%)`}
                        />
                        <div
                          className="h-full bg-[#D97706] rounded-sm transition-all"
                          style={{ width: `${pendPct}%` }}
                          title={`Pending: ${tier.pending} (${pendPct.toFixed(0)}%)`}
                        />
                        <div
                          className="h-full bg-[#9F1239] rounded-sm transition-all"
                          style={{ width: `${rejPct}%` }}
                          title={`Rejected: ${tier.rejected} (${rejPct.toFixed(0)}%)`}
                        />
                      </>
                    ) : (
                      <div className="h-full bg-stone-300 w-full rounded-sm" />
                    )}
                  </div>
                </div>

                {/* Micro-Details Grid (Responsive 2-col on small mobile, 4-col on sm+) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mt-3 pt-3 border-t border-stone-200/60 text-center">
                  <div className="bg-white rounded-lg p-1.5 border border-stone-200">
                    <span className="text-[10px] font-bold text-stone-500 block whitespace-nowrap">Approved</span>
                    <span className="text-xs font-black text-[#047857] font-mono block">{tier.approved}</span>
                  </div>
                  <div className="bg-white rounded-lg p-1.5 border border-stone-200">
                    <span className="text-[10px] font-bold text-stone-500 block whitespace-nowrap">Pending</span>
                    <span className="text-xs font-black text-[#D97706] font-mono block">{tier.pending}</span>
                  </div>
                  <div className="bg-white rounded-lg p-1.5 border border-stone-200">
                    <span className="text-[10px] font-bold text-stone-500 block whitespace-nowrap">Admitted</span>
                    <span className="text-xs font-black text-[#15803d] font-mono block">{tier.present}</span>
                  </div>
                  <div className="bg-white rounded-lg p-1.5 border border-stone-200">
                    <span className="text-[10px] font-bold text-stone-500 block whitespace-nowrap">Fill Rate</span>
                    <span className="text-xs font-black text-stone-900 font-mono block">{tier.fillPercentage}%</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tier Comparison Summary Table */}
        <div className="overflow-x-auto border border-stone-200 rounded-xl">
          <table className="w-full text-left text-xs min-w-[620px]">
            <thead className="bg-stone-100 text-stone-700 font-extrabold uppercase text-[10px] tracking-wider border-b border-stone-200">
              <tr>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Ticket Tier / Zone</th>
                <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Price</th>
                <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Total Demand</th>
                <th className="py-2.5 px-3.5 text-right text-[#047857] whitespace-nowrap">Approved Passes</th>
                <th className="py-2.5 px-3.5 text-right text-[#D97706] whitespace-nowrap">Pending Review</th>
                <th className="py-2.5 px-3.5 text-right text-[#9F1239] whitespace-nowrap">Rejected</th>
                <th className="py-2.5 px-3.5 text-right text-[#15803d] whitespace-nowrap">Gate Present</th>
                <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Fill Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 font-medium text-stone-700">
              {tierStats.map((tier) => (
                <tr key={tier.id || tier.name} className="hover:bg-stone-50 transition-colors">
                  <td className="py-2.5 px-3.5 font-bold text-stone-900 flex items-center gap-2 whitespace-nowrap">
                    <span>{tier.name}</span>
                    {tier.isHighestDemand && (
                      <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 whitespace-nowrap">
                        Top Demand
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono text-stone-600 whitespace-nowrap">
                    {tier.price ? `₹${tier.price}` : 'Free'}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-black text-stone-900 whitespace-nowrap">
                    {tier.total}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#047857] whitespace-nowrap">
                    {tier.approved}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#D97706] whitespace-nowrap">
                    {tier.pending}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#9F1239] whitespace-nowrap">
                    {tier.rejected}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#15803d] whitespace-nowrap">
                    {tier.present}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-extrabold text-stone-900 whitespace-nowrap">
                    {tier.fillPercentage}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Intake Velocity Timeline Bar Chart */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#881337] bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-200 whitespace-nowrap">
                Intake Velocity
              </span>
              <span className="text-xs font-semibold text-stone-500 whitespace-nowrap">
                {dateRange === '30d' ? 'Past 30 Days' : dateRange === '7d' ? 'Past 7 Days' : dateRange === 'this_month' ? 'This Month' : 'Daily Volume'}
              </span>
            </div>
            <h2 className="text-lg font-extrabold text-stone-900 tracking-tight mt-1">
              Daily Registration & Approval Volume
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-stone-700 whitespace-nowrap">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#9F1239]" /> Daily Inquiries
            </span>
            <span className="flex items-center gap-1.5 text-stone-700 whitespace-nowrap">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#047857]" /> Approved Passes
            </span>
            <span className="text-stone-300 hidden sm:inline">|</span>
            <span className="text-stone-600 font-mono whitespace-nowrap">
              Avg: <span className="font-black text-stone-900">{avgDailyIntake}</span> / day
            </span>
            {peakIntakeDay && (
              <span className="text-stone-600 font-mono whitespace-nowrap">
                Peak: <span className="font-black text-[#881337]">{peakIntakeDay.total}</span>
              </span>
            )}
          </div>
        </div>

        {/* Visual Dual-Bar Column Chart (Maroon & Emerald) with Horizontal Scroll on Mobile */}
        {timeline.length > 0 ? (
          <div className="pt-4 pb-2 overflow-x-auto -mx-2 px-2">
            <div className="min-w-[500px] sm:min-w-full">
              <div className="h-44 flex items-end gap-2 sm:gap-3 px-2 border-b border-stone-200">
                {timeline.map((item) => {
                  const totalHeightPct = Math.max(8, Math.min(100, (item.total / maxTimelineVal) * 100));
                  const approvedHeightPct = Math.max(4, Math.min(100, (item.approved / maxTimelineVal) * 100));

                  return (
                    <div key={item.date} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                      {/* Tooltip */}
                      <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity bg-stone-900 text-white text-[10px] font-bold rounded-lg px-2 py-1 shadow-md pointer-events-none whitespace-nowrap z-20">
                        {item.date}: {item.total} Inquiries • {item.approved} Approved
                      </div>

                      <div className="w-full max-w-[28px] flex items-end justify-center gap-1 h-full">
                        {/* Total Inquiries Bar (Maroon #9F1239) */}
                        <div
                          className="w-1/2 bg-[#9F1239] hover:bg-[#881337] rounded-t-sm transition-all"
                          style={{ height: `${totalHeightPct}%` }}
                          title={`Total Inquiries: ${item.total}`}
                        />
                        {/* Approved Passes Bar (Forest Emerald #047857) */}
                        <div
                          className="w-1/2 bg-[#047857] hover:bg-[#065F46] rounded-t-sm transition-all"
                          style={{ height: `${approvedHeightPct}%` }}
                          title={`Approved Passes: ${item.approved}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Date Labels */}
              <div className="flex justify-between items-center gap-2 sm:gap-3 px-2 mt-2 text-[10px] font-mono text-stone-500 font-bold">
                {timeline.map((item) => (
                  <div key={item.date} className="flex-1 text-center truncate">
                    {item.date ? item.date.slice(5) : ''}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-xs text-stone-400 font-semibold">
            Intake timeline data aggregating...
          </div>
        )}
      </div>

      {/* 6. Geographic & Gate Attendance Deep Dive (2 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Geographic / City Distribution */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#881337] bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-200">
                Audience Source
              </span>
              <h3 className="text-base font-extrabold text-stone-900 tracking-tight mt-1">
                Regional Distribution Breakdown
              </h3>
            </div>
            <span className="text-xs font-semibold text-stone-400">
              {cityStats.length} Clusters
            </span>
          </div>

          <div className="space-y-3">
            {cityStats.length > 0 ? (
              cityStats.map((c) => (
                <div key={c.city} className="space-y-1">
                  <div className="flex justify-between items-baseline text-xs font-bold">
                    <span className="text-stone-800">{c.city}</span>
                    <span className="font-mono text-stone-600">
                      {c.count} couples <span className="text-stone-400 font-normal">({c.percentage}%)</span>
                    </span>
                  </div>
                  <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#881337] transition-all"
                      style={{ width: `${Math.max(4, c.percentage)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-xs text-stone-400 font-semibold">
                Surat & South Gujarat primary regional audience active
              </div>
            )}
          </div>
        </div>

        {/* Gate Admission Throughput & Photo Verification */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#047857] bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                Gate Pacing & Readiness
              </span>
              <h3 className="text-base font-extrabold text-stone-900 tracking-tight mt-1">
                Admission Turnstile & Photo Sync
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('scanner')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-bold transition-all cursor-pointer"
            >
              <span>Launch QR Scanner</span>
              <svg className="w-3.5 h-3.5 text-stone-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
              </svg>
            </button>
          </div>

          {/* Gate Attendance Numbers */}
          <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-stone-700">Gate Turnstile Sync</span>
              <span className="text-xs font-black font-mono text-[#15803d]">{presentCount} Admitted</span>
            </div>
            <div className="w-full bg-stone-200 rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#15803d] transition-all"
                style={{ width: `${Math.min(100, attendanceRate)}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-semibold text-stone-500">
              <span>{presentCount} couples checked-in</span>
              <span>{awaitingArrivalCouples} couples awaiting arrival</span>
            </div>
          </div>

          {/* Photo Readiness Breakdown */}
          <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-stone-700">Couple Photo Personalization</span>
              <span className="text-xs font-black font-mono text-[#047857]">{photoCompletionRate}% Complete</span>
            </div>
            <div className="w-full bg-stone-200 rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#047857] transition-all"
                style={{ width: `${Math.min(100, photoCompletionRate)}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-semibold">
              <span className="text-[#047857]">{photosUploaded} Photos Uploaded</span>
              {photosMissing > 0 ? (
                <span className="text-[#9F1239] font-bold">{photosMissing} Missing Photos</span>
              ) : (
                <span className="text-[#047857]">All Photos Uploaded</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 7. Live Recent Registration Intake Stream */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-stone-600 bg-stone-100 px-2.5 py-0.5 rounded-lg border border-stone-200">
              Live Intake Feed
            </span>
            <h3 className="text-base font-extrabold text-stone-900 tracking-tight mt-1">
              Recent Couple Submissions
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('registrations')}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#881337] hover:underline cursor-pointer"
          >
            <span>View All Registrations</span>
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </button>
        </div>

        {recentSubmissions && recentSubmissions.length > 0 ? (
          <div className="overflow-x-auto border border-stone-200 rounded-xl">
            <table className="w-full text-left text-xs min-w-[640px]">
              <thead className="bg-stone-100 text-stone-700 font-extrabold uppercase text-[10px] tracking-wider border-b border-stone-200">
                <tr>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Token ID</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Couple Name</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">City</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Ticket Tier</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Payment</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-medium text-stone-700">
                {recentSubmissions.map((sub) => {
                  const coupleDisplayName = sub.coupleName || (sub.husbandName && sub.wifeName ? `${sub.husbandName} & ${sub.wifeName}` : sub.partner1Name && sub.partner2Name ? `${sub.partner1Name} & ${sub.partner2Name}` : 'Couple');

                  return (
                    <tr key={sub.inquiryId} className="hover:bg-stone-50 transition-colors">
                      <td className="py-2.5 px-3.5 font-mono font-bold text-stone-900 whitespace-nowrap">
                        {sub.inquiryId}
                      </td>
                      <td className="py-2.5 px-3.5 font-bold text-stone-900 whitespace-nowrap">
                        {coupleDisplayName}
                      </td>
                      <td className="py-2.5 px-3.5 text-stone-600 whitespace-nowrap">
                        {sub.city || 'Surat'}
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-800 border border-stone-200 whitespace-nowrap">
                          {sub.zoneName || (sub.isVip ? 'VIP Tier' : 'Standard')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${
                          sub.paymentStatus === 'captured'
                            ? 'bg-emerald-50 text-[#047857] border border-emerald-200'
                            : 'bg-amber-50 text-[#D97706] border border-amber-200'
                        }`}>
                          {sub.paymentStatus === 'captured' ? 'Captured' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full whitespace-nowrap ${
                          sub.status === 'approved'
                            ? 'bg-emerald-50 text-[#047857] border border-emerald-200'
                            : sub.status === 'rejected'
                            ? 'bg-rose-50 text-[#9F1239] border border-rose-200'
                            : 'bg-amber-50 text-[#D97706] border border-amber-200'
                        }`}>
                          {sub.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setActiveSection('registrations')}
                          className="text-[11px] font-bold text-[#881337] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Inspect →
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-6 text-xs text-stone-400 font-semibold">
            No submissions recorded yet.
          </div>
        )}
      </div>
    </div>
  );
};
