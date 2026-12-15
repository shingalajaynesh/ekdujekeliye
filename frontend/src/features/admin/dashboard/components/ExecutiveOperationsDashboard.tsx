'use client';

import React from 'react';
import { TierStat, DashboardSummary } from '../../../../services/admin/dashboardApi';
import { useAdmin } from '../../context/AdminContext';
import { LuxuryDateRangePicker } from '../../../../components/LuxuryDateRangePicker';
import { OverviewScannerHealth } from '../hooks/useDashboardMetrics';
import { formatToDDMMYYYY, parseDateToISO } from '../../../../utils/dateFormat';
import { OverviewTierSection } from './OverviewTierSection';
import { OverviewIntakeVelocitySection } from './OverviewIntakeVelocitySection';
import { OverviewCityGateSection } from './OverviewCityGateSection';
import { OverviewRecentIntakeSection, type IntakeFeedFilter } from './OverviewRecentIntakeSection';

const getEventCountdownBadge = (dateStr?: string) => {
  if (!dateStr || dateStr === 'TBD' || dateStr === 'TBA') return null;
  const iso = parseDateToISO(dateStr);
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const todayIso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
  const diffDays = Math.round(
    (new Date(`${iso}T00:00:00+05:30`).getTime() - new Date(`${todayIso}T00:00:00+05:30`).getTime()) / 86400000
  );
  if (diffDays === 0) return { label: 'Live Today', tone: 'bg-emerald-100 text-[#047857] border-emerald-300' };
  if (diffDays === 1) return { label: 'Tomorrow', tone: 'bg-amber-100 text-amber-900 border-amber-300' };
  if (diffDays > 1) return { label: `In ${diffDays} Days`, tone: 'bg-sky-50 text-sky-800 border-sky-200' };
  return { label: 'Completed Date', tone: 'bg-stone-100 text-stone-600 border-stone-200' };
};

export interface OverviewExtraAlertItem {
  id: string;
  label: string;
  count: number;
  tone?: 'amber' | 'rose' | 'purple' | 'emerald';
  onClick: () => void;
}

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
  activeEvents?: DashboardSummary['activeEvents'];
  isStaffEmpty?: boolean;
  isLoading?: boolean;
  tierStats?: TierStat[];
  timeline?: Array<{ date: string; total: number; approved: number }>;
  cityStats?: Array<{ city: string; count: number; percentage: number }>;
  recentSubmissions?: DashboardSummary['recentSubmissions'];
  photosUploaded?: number;
  photosMissing?: number;
  scannerHealth?: OverviewScannerHealth | null;
  lastUpdatedAt?: Date | null;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  extraAlertItems?: OverviewExtraAlertItem[];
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
  regularApproved = 0,
  vipApproved = 0,
  capacity,
  availableSlots,
  isHousefull,
  eventStatus,
  selectedEventName,
  selectedEvent,
  activeEvents = [],
  isStaffEmpty = false,
  isLoading = false,
  tierStats = [],
  timeline = [],
  cityStats = [],
  recentSubmissions = [],
  photosUploaded = 0,
  photosMissing = 0,
  scannerHealth = null,
  lastUpdatedAt = null,
  isRefreshing = false,
  onRefresh,
  extraAlertItems = [],
  isSuperAdmin = false
}) => {
  const { setActiveSection, selectedProgramId, setSelectedProgramId, hasFeature } = useAdmin();
  const canViewScanner = isSuperAdmin || hasFeature('scanner');
  const canViewRegistrations = isSuperAdmin || hasFeature('registrations');

  const fillPercentage = capacity > 0 ? Math.min(100, Math.round((approvedCount / capacity) * 100)) : 0;
  const passConversionRate = totalInquiries > 0 ? parseFloat(((approvedCount / totalInquiries) * 100).toFixed(1)) : 0;
  const pendingRate = totalInquiries > 0 ? parseFloat(((pendingCount / totalInquiries) * 100).toFixed(1)) : 0;
  const rejectionRate = totalInquiries > 0 ? parseFloat(((rejectedCount / totalInquiries) * 100).toFixed(1)) : 0;
  const totalPhotos = photosUploaded + photosMissing;
  const photoCompletionRate = totalPhotos > 0 ? Math.round((photosUploaded / totalPhotos) * 100) : 100;
  const awaitingArrivalCouples = Math.max(0, approvedCount - presentCount);



  // One-click WhatsApp SitRep state
  const [copiedSitRep, setCopiedSitRep] = React.useState(false);


  // Live Intake Feed interactive search & filter
  const [intakeFilter, setIntakeFilter] = React.useState<IntakeFeedFilter>('all');
  const [intakeSearchQuery, setIntakeSearchQuery] = React.useState('');

  const handleCopySitRep = () => {
    const sitrep = [
      `📋 *EK DUJE KE LIYE — OPERATIONAL SITREP*`,
      `📅 *Event:* ${selectedEventName || 'All Events Scope'}`,
      `⏰ *Scope:* ${dateRange === '30d' ? 'Past 30 Days' : dateRange === '7d' ? 'Past 7 Days' : dateRange === 'this_month' ? 'This Month' : dateRange === 'today' ? 'Today' : dateRange === 'yesterday' ? 'Yesterday' : 'All Time'}`,
      ``,
      `👥 *INTAKE & PASS CONVERSION:*`,
      `• Total Inquiries: ${totalInquiries}`,
      `• Approved Passes: ${approvedCount} (${passConversionRate}% conversion)`,
      `• Pending Verification: ${pendingCount}`,
      `• Rejected / Declined: ${rejectedCount}`,
      ``,
      `🏛️ *HALL OCCUPANCY:*`,
      capacity > 0 ? `• Booked: ${approvedCount} / ${capacity} couples (${fillPercentage}%)` : `• Booked: ${approvedCount} couples`,
      `• Remaining Slots: ${availableSlots}`,
      `• VIP Passes: ${vipApproved} / ${vipTotal} • Regular Passes: ${regularApproved} / ${regularTotal}`,
      ``,
      `📸 *PHOTO READINESS:*`,
      `• Uploaded: ${photosUploaded} (${photoCompletionRate}%)`,
      `• Missing Photos: ${photosMissing}`,
      ``,
      `🚪 *GATE ATTENDANCE:*`,
      `• Admitted: ${presentCount}`,
      `• Awaiting Arrival: ${awaitingArrivalCouples}`,
      ``,
      `Generated via EDKL EventOS • ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`
    ].join('\n');

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(sitrep).then(() => {
        setCopiedSitRep(true);
        setTimeout(() => setCopiedSitRep(false), 3000);
      }).catch(() => { });
    }
  };


  const safeTierStats = React.useMemo(() => {
    return Array.isArray(tierStats) ? tierStats.filter(Boolean) : [];
  }, [tierStats]);



  const dateRangePresets = [
    { id: 'all', label: 'All Time' },
    { id: 'today', label: 'Today' },
    { id: 'yesterday', label: 'Yesterday' },
    { id: '7d', label: '7 Days' },
    { id: '30d', label: '30 Days' },
    { id: 'this_month', label: 'This Month' }
  ];

  const roleAccentPill = isSuperAdmin
    ? 'bg-purple-50 text-purple-800 border-purple-200'
    : 'bg-rose-50 text-[#881337] border-rose-200';
  const roleAccentBtn = isSuperAdmin
    ? 'bg-purple-700 hover:bg-purple-800 text-white'
    : 'bg-[#881337] hover:bg-[#70102E] text-white';
  const roleAccentBar = isSuperAdmin ? 'bg-purple-700' : 'bg-[#881337]';
  const roleAccentText = isSuperAdmin ? 'text-purple-800' : 'text-[#881337]';
  const roleAccentBorderTop = isSuperAdmin ? 'border-t-2 border-t-purple-600' : 'border-t-2 border-t-[#881337]';
  const roleBadgeInverted = isSuperAdmin ? 'bg-purple-900 text-purple-100' : 'bg-rose-900 text-rose-100';

  const handleDrillDownToRegistrations = (filters: {
    search?: string;
    status?: string;
    attendance?: string;
    photo?: string;
    tier?: string;
  }) => {
    if (!canViewRegistrations) return;
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(
        'edkl_admin_reg_handoff',
        JSON.stringify({
          ...filters,
          resetOthers: true
        })
      );
    }
    setActiveSection('registrations');
  };

  const handleInspectSubmission = (inquiryId?: string) => {
    handleDrillDownToRegistrations(inquiryId ? { search: inquiryId } : {});
  };

  const selectedCountdown = getEventCountdownBadge(selectedEvent?.date);

  const safeActiveEvents = React.useMemo(() => {
    return Array.isArray(activeEvents) ? activeEvents.filter(Boolean) : [];
  }, [activeEvents]);

  const attentionItems = React.useMemo(() => {
    const items: OverviewExtraAlertItem[] = [];
    if (pendingCount > 0 && canViewRegistrations) {
      items.push({
        id: 'pending-approvals',
        label: 'Pending Approvals',
        count: pendingCount,
        tone: 'amber',
        onClick: () => handleDrillDownToRegistrations({ status: 'pending' })
      });
    }
    if (photosMissing > 0 && canViewRegistrations) {
      items.push({
        id: 'missing-photos',
        label: 'Missing Photos',
        count: photosMissing,
        tone: 'rose',
        onClick: () => handleDrillDownToRegistrations({ photo: 'missing' })
      });
    }
    if (canViewScanner && scannerHealth && scannerHealth.duplicateScans > 0) {
      items.push({
        id: 'duplicate-scans',
        label: 'Duplicate Gate Scans',
        count: scannerHealth.duplicateScans,
        tone: 'purple',
        onClick: () => setActiveSection('scanner')
      });
    }
    extraAlertItems.forEach((extra) => {
      if (extra && extra.count > 0) items.push(extra);
    });
    return items;
  }, [pendingCount, photosMissing, scannerHealth, extraAlertItems, canViewRegistrations, canViewScanner]);

  const lastSyncedLabel = React.useMemo(() => {
    if (!lastUpdatedAt) return null;
    try {
      return lastUpdatedAt.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      });
    } catch {
      return null;
    }
  }, [lastUpdatedAt]);


  return (
    <div className="space-y-6">
      {/* 1. Executive Operations Header Banner (Light Luxury Aesthetic) */}
      <div
        className={`p-5 sm:p-6 rounded-2xl border transition-all ${isHousefull
            ? 'bg-rose-50/80 border-rose-300'
            : `bg-white border-stone-200/90 shadow-xs ${roleAccentBorderTop}`
          }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-lg border tracking-wider whitespace-nowrap ${roleAccentPill}`}>
                {isStaffEmpty
                  ? 'Karna Event Desk'
                  : isSuperAdmin
                    ? 'Krishna Master Operations'
                    : 'Vidura Operations Command'}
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

              {selectedCountdown && (
                <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase border tracking-wider whitespace-nowrap ${selectedCountdown.tone}`}>
                  {selectedCountdown.label}
                </span>
              )}

              {lastSyncedLabel && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-stone-100 text-stone-600 border border-stone-200 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Synced {lastSyncedLabel}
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
                {capacity > 0 ? (
                  <>
                    <span className="text-stone-500 font-normal"> / {capacity} couples</span>
                    <span className="ml-2 text-xs font-bold text-[#047857]">({fillPercentage}%)</span>
                  </>
                ) : (
                  <span className="text-stone-500 font-normal"> confirmed couples</span>
                )}
              </div>
              <div className="text-[11px] font-semibold text-stone-600 whitespace-nowrap">
                {capacity <= 0 ? (
                  <span className="text-stone-500">{isLoading ? 'Loading…' : 'Capacity not set for this view'}</span>
                ) : isHousefull ? (
                  <span className="text-[#9F1239] font-bold">0 slots remaining</span>
                ) : (
                  <span className="text-[#047857] font-bold">{availableSlots} slots remaining</span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={isRefreshing}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl bg-white hover:bg-stone-100 text-stone-700 font-extrabold text-xs border border-stone-200 shadow-2xs transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  title="Force refresh live dashboard data"
                >
                  <svg className={`w-3.5 h-3.5 text-stone-600 ${isRefreshing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182" />
                  </svg>
                  <span>{isRefreshing ? 'Syncing...' : 'Sync'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopySitRep}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-extrabold text-xs border border-stone-200 shadow-2xs transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
                title="Copy formatted WhatsApp daily operations SitRep to clipboard"
              >
                {copiedSitRep ? (
                  <>
                    <svg className="w-4 h-4 text-[#047857]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                    <span className="text-[#047857]">SitRep Copied!</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 text-stone-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
                    </svg>
                    <span>Copy SitRep</span>
                  </>
                )}
              </button>

              {canViewRegistrations && (
                <button
                  type="button"
                  onClick={() => setActiveSection('registrations')}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl font-extrabold text-xs shadow-xs transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${roleAccentBtn}`}
                >
                  <span>Manage Registrations</span>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Live Progress Fill Bar (only when this view has a known capacity) */}
        {capacity > 0 && (
        <div className="mt-4 pt-3 border-t border-stone-100">
          <div className="flex justify-between items-center text-[11px] font-bold text-stone-600 mb-1.5">
            <span>Overall Venue Hall Occupancy</span>
            <span className="font-mono font-black text-stone-900">{fillPercentage}% Filled</span>
          </div>
          <div className="w-full bg-stone-100 border border-stone-200 rounded-full h-2.5 overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-700 ${isHousefull
                  ? 'bg-[#9F1239]'
                  : fillPercentage >= 85
                    ? 'bg-[#D97706]'
                    : 'bg-[#047857]'
                }`}
              style={{ width: `${fillPercentage}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between text-[11px] font-bold text-stone-500 mt-2">
            <span>{availableSlots > 0 ? `${availableSlots} slots available for booking` : 'Venue capacity reached'}</span>
            <div className="flex items-center gap-3">
              <span>Regular: <strong className="text-stone-900 font-mono">{regularApproved}</strong> / {regularTotal}</span>
              <span className="text-stone-300">•</span>
              <span>VIP: <strong className="text-[#881337] font-mono">{vipApproved}</strong> / {vipTotal}</span>
            </div>
          </div>
        </div>
        )}
      </div>

      {/* 2. Date Range Filter Toolbar with Quick Presets & Manual Calendar Picker */}
      {onDateRangeChange && (
        <div className="bg-white border border-stone-200/90 rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-stone-700 uppercase tracking-wider">
              Date Filter:
            </span>
            <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-lg border ${roleAccentPill}`}>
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
                className={`px-2.5 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${dateRange === preset.id && !startDate && !endDate
                    ? `${roleAccentBtn} shadow-xs`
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

      {/* 2B. Needs Attention 1-Tap Operational Queue */}
      {attentionItems.length > 0 && (
        <div className="bg-white border border-stone-200/90 rounded-2xl p-3 sm:p-3.5 shadow-xs flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-stone-600 px-1.5 whitespace-nowrap">
            Needs Attention:
          </span>
          {attentionItems.map((item) => {
            const toneStyle =
              item.tone === 'amber'
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
                : item.tone === 'purple'
                  ? 'bg-purple-50 hover:bg-purple-100 text-purple-900 border-purple-200'
                  : item.tone === 'emerald'
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
                    : 'bg-rose-50 hover:bg-rose-100 text-[#881337] border-rose-200';
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl border text-xs font-extrabold transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${toneStyle}`}
              >
                <span className="font-mono font-black">{item.count}</span>
                <span>{item.label}</span>
                <span aria-hidden="true">→</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 3. Interactive Executive KPI Velocity Ribbon (Click any card to inspect filtered list) */}
      <div className="grid grid-cols-2 sm:grid-cols-6 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
        {/* Total Inquiries */}
        <button
          type="button"
          onClick={() => handleDrillDownToRegistrations({})}
          className="col-span-2 sm:col-span-2 lg:col-span-1 text-left bg-white border border-stone-200/90 hover:border-blue-400 hover:shadow-sm rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col justify-between transition-all cursor-pointer group active:scale-[0.99]"
          title="Click to view all registrations"
        >
          <div className="w-full">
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
          </div>
          <div className="w-full mt-2.5 pt-2.5 border-t border-stone-100 space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-stone-500 min-w-0">
              <span className="truncate">Conversion:</span>
              <span className="font-bold text-[#2563eb] font-mono shrink-0 ml-1">{passConversionRate}%</span>
            </div>
            <div className="w-full bg-blue-50 rounded-full h-1.5 overflow-hidden">
              <div className="h-full bg-[#2563eb] rounded-full" style={{ width: `${Math.min(100, passConversionRate)}%` }} />
            </div>
          </div>
        </button>

        {/* Approved Passes */}
        <button
          type="button"
          onClick={() => handleDrillDownToRegistrations({ status: 'approved' })}
          className="sm:col-span-2 lg:col-span-1 text-left bg-white border border-stone-200/90 hover:border-emerald-400 hover:shadow-sm rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col justify-between transition-all cursor-pointer group active:scale-[0.99]"
          title="Click to view approved passes"
        >
          <div className="w-full">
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
          </div>
          <div className="w-full mt-2.5 pt-2.5 border-t border-stone-100 space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-stone-500 min-w-0">
              <span className="truncate">Capacity:</span>
              <span className="font-bold text-[#047857] font-mono shrink-0 ml-1">{fillPercentage}%</span>
            </div>
            <div className="w-full bg-emerald-50 rounded-full h-1.5 overflow-hidden">
              <div className="h-full bg-[#047857] rounded-full" style={{ width: `${fillPercentage}%` }} />
            </div>
          </div>
        </button>

        {/* Gate Admitted */}
        <button
          type="button"
          onClick={() => handleDrillDownToRegistrations({ attendance: 'present' })}
          className="sm:col-span-2 lg:col-span-1 text-left bg-white border border-stone-200/90 hover:border-green-400 hover:shadow-sm rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col justify-between transition-all cursor-pointer group active:scale-[0.99]"
          title="Click to view gate admitted couples"
        >
          <div className="w-full">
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
          </div>
          <div className="w-full mt-2.5 pt-2.5 border-t border-stone-100 space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-stone-500 min-w-0">
              <span className="truncate">Attendance:</span>
              <span className="font-bold text-[#15803d] font-mono shrink-0 ml-1">{attendanceRate}%</span>
            </div>
            <div className="w-full bg-green-50 rounded-full h-1.5 overflow-hidden">
              <div className="h-full bg-[#15803d] rounded-full" style={{ width: `${Math.min(100, attendanceRate)}%` }} />
            </div>
          </div>
        </button>

        {/* Pending Review */}
        <button
          type="button"
          onClick={() => handleDrillDownToRegistrations({ status: 'pending' })}
          className="sm:col-span-3 lg:col-span-1 text-left bg-white border border-stone-200/90 hover:border-amber-400 hover:shadow-sm rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col justify-between transition-all cursor-pointer group active:scale-[0.99]"
          title="Click to review pending registrations"
        >
          <div className="w-full">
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
          </div>
          <div className="w-full mt-2.5 pt-2.5 border-t border-stone-100 space-y-1">
            <div className="flex justify-between text-[11px] text-stone-500 font-semibold">
              <span className="truncate">Awaiting review</span>
              <span className="text-[#D97706] font-extrabold group-hover:translate-x-0.5 transition-transform">Open →</span>
            </div>
            <div className="w-full bg-amber-50 rounded-full h-1.5 overflow-hidden">
              <div className="h-full bg-[#D97706] rounded-full" style={{ width: `${Math.min(100, pendingRate)}%` }} />
            </div>
          </div>
        </button>

        {/* Rejected / Failed */}
        <button
          type="button"
          onClick={() => handleDrillDownToRegistrations({ status: 'rejected' })}
          className="sm:col-span-3 lg:col-span-1 text-left bg-white border border-stone-200/90 hover:border-rose-400 hover:shadow-sm rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col justify-between transition-all cursor-pointer group active:scale-[0.99]"
          title="Click to inspect rejected or declined entries"
        >
          <div className="w-full">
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
          </div>
          <div className="w-full mt-2.5 pt-2.5 border-t border-stone-100 space-y-1">
            <div className="flex justify-between text-[11px] text-stone-500 font-semibold">
              <span className="truncate">Declined / failed</span>
              <span className="text-[#9F1239] font-extrabold group-hover:translate-x-0.5 transition-transform">Open →</span>
            </div>
            <div className="w-full bg-rose-50 rounded-full h-1.5 overflow-hidden">
              <div className="h-full bg-[#9F1239] rounded-full" style={{ width: `${Math.min(100, rejectionRate)}%` }} />
            </div>
          </div>
        </button>
      </div>

      {/* 4. Dynamic Ticket Tier Comparative Bar Chart Visualizer */}
      <OverviewTierSection
        roleAccentPill={roleAccentPill}
        safeTierStats={safeTierStats}
      />

      {/* 5. Intake Velocity: Mobile-Engineered Dual-Mode Section */}
      <OverviewIntakeVelocitySection
        dateRange={dateRange}
        isSuperAdmin={isSuperAdmin}
        roleAccentPill={roleAccentPill}
        timeline={timeline}
      />

      {/* 6. Geographic & Gate Attendance Deep Dive (2 Columns) */}
      <OverviewCityGateSection
        attendanceRate={attendanceRate}
        awaitingArrivalCouples={awaitingArrivalCouples}
        canViewScanner={canViewScanner}
        cityStats={cityStats}
        photoCompletionRate={photoCompletionRate}
        photosMissing={photosMissing}
        photosUploaded={photosUploaded}
        presentCount={presentCount}
        roleAccentBar={roleAccentBar}
        roleAccentPill={roleAccentPill}
        scannerHealth={scannerHealth}
        setIntakeFilter={setIntakeFilter}
      />

      {/* 6B. Active Upcoming Events Quick-Switch & Comparison */}
      {safeActiveEvents.length > 0 && !isStaffEmpty && (
        <div className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border ${roleAccentPill}`}>
                Active Events
              </span>
              <h3 className="text-sm sm:text-base font-extrabold text-stone-900 tracking-tight">
                Upcoming Operational Workspaces
              </h3>
            </div>
            <span className="text-xs font-semibold text-stone-500">
              {safeActiveEvents.length} scheduled
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {safeActiveEvents.map((ev) => {
              const isCurrent = selectedProgramId === ev.id;
              const countdown = getEventCountdownBadge(ev.date);
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedProgramId(ev.id)}
                  className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    isCurrent
                      ? isSuperAdmin
                        ? 'bg-purple-50/60 border-purple-300 ring-1 ring-purple-300'
                        : 'bg-rose-50/60 border-rose-300 ring-1 ring-rose-300'
                      : 'bg-stone-50/60 hover:bg-stone-100/70 border-stone-200'
                  }`}
                >
                  <div className="space-y-1 w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500 truncate">
                        {ev.city ? <>{ev.city} &bull; </> : null}{formatToDDMMYYYY(ev.date)}
                      </span>
                      {countdown && (
                        <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded border shrink-0 ${countdown.tone}`}>
                          {countdown.label}
                        </span>
                      )}
                    </div>
                    <div className="font-extrabold text-sm text-stone-900 truncate">
                      {ev.name || ev.shortName}
                    </div>
                    {ev.venue && (
                      <div className="text-[11px] text-stone-500 truncate">{ev.venue}</div>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-stone-200/70 w-full text-[11px] font-bold">
                    <span className="font-mono text-stone-600">Cap: {ev.capacity || '—'}</span>
                    <span className={isCurrent ? roleAccentText : 'text-stone-700'}>
                      {isCurrent ? 'Selected ✓' : 'Switch Workspace →'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 7. Live Recent Registration Intake Stream */}
      <OverviewRecentIntakeSection
        canViewRegistrations={canViewRegistrations}
        handleInspectSubmission={handleInspectSubmission}
        intakeFilter={intakeFilter}
        intakeSearchQuery={intakeSearchQuery}
        recentSubmissions={recentSubmissions}
        roleAccentBtn={roleAccentBtn}
        roleAccentPill={roleAccentPill}
        roleAccentText={roleAccentText}
        roleBadgeInverted={roleBadgeInverted}
        setIntakeFilter={setIntakeFilter}
        setIntakeSearchQuery={setIntakeSearchQuery}
      />
    </div>
  );
};
