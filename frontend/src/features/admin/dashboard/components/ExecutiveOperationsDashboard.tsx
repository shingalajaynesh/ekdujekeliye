'use client';

import React from 'react';
import { TierStat, DashboardSummary } from '../../../../services/admin/dashboardApi';
import { useAdmin } from '../../context/AdminContext';
import { LuxuryDateRangePicker } from '../../../../components/LuxuryDateRangePicker';
import { OverviewScannerHealth } from '../hooks/useDashboardMetrics';
import { formatToDDMMYYYY, parseDateToISO } from '../../../../utils/dateFormat';

const ChartBarIcon = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" x2="12" y1="20" y2="10" />
    <line x1="18" x2="18" y1="20" y2="4" />
    <line x1="6" x2="6" y1="20" y2="16" />
  </svg>
);

const ListRowsIcon = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" x2="21" y1="6" y2="6" />
    <line x1="8" x2="21" y1="12" y2="12" />
    <line x1="8" x2="21" y1="18" y2="18" />
    <line x1="3" x2="3.01" y1="6" y2="6" />
    <line x1="3" x2="3.01" y1="12" y2="12" />
    <line x1="3" x2="3.01" y1="18" y2="18" />
  </svg>
);

const TrendArrowIcon = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </svg>
);

const CalendarDaysIcon = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
    <line x1="16" x2="16" y1="2" y2="6" />
    <line x1="8" x2="8" y1="2" y2="6" />
    <line x1="3" x2="21" y1="10" y2="10" />
  </svg>
);

const formatDisplayDate = (dateStr: string) => {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parts[0];
      const monthIdx = parseInt(parts[1], 10) - 1;
      const day = parts[2];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${day} ${months[monthIdx] || parts[1]} ${year}`;
    }
  } catch (_) { }
  return dateStr;
};

const formatAxisDate = (dateStr: string) => {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const monthIdx = parseInt(parts[1], 10) - 1;
      const day = parts[2];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${day} ${months[monthIdx] || parts[1]}`;
    }
  } catch (_) { }
  return dateStr.slice(5);
};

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

  // Mobile & Desktop interactive day inspection & view mode
  const [selectedTimelineDate, setSelectedTimelineDate] = React.useState<string | null>(null);
  const [timelineViewMode, setTimelineViewMode] = React.useState<'chart' | 'table'>('chart');

  // One-click WhatsApp SitRep state
  const [copiedSitRep, setCopiedSitRep] = React.useState(false);


  // Live Intake Feed interactive search & filter
  const [intakeFilter, setIntakeFilter] = React.useState<'all' | 'missing_photo' | 'pending' | 'approved'>('all');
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
      `• Booked: ${approvedCount} / ${capacity} couples (${fillPercentage}%)`,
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

  const safeRecentSubmissions = React.useMemo(() => {
    return Array.isArray(recentSubmissions) ? recentSubmissions.filter(Boolean) : [];
  }, [recentSubmissions]);

  const safeTierStats = React.useMemo(() => {
    return Array.isArray(tierStats) ? tierStats.filter(Boolean) : [];
  }, [tierStats]);

  const filteredSubmissions = React.useMemo(() => {
    if (!safeRecentSubmissions || safeRecentSubmissions.length === 0) return [];
    return safeRecentSubmissions.filter((sub) => {
      if (!sub) return false;
      if (intakeSearchQuery.trim()) {
        const q = intakeSearchQuery.toLowerCase().trim();
        const couple = String(sub.coupleName || `${sub.husbandName || ''} ${sub.wifeName || ''} ${sub.partner1Name || ''} ${sub.partner2Name || ''}`).toLowerCase();
        const token = String(sub.inquiryId || '').toLowerCase();
        const city = String(sub.city || '').toLowerCase();
        const phone = String(sub.phoneNumber || '');
        if (!couple.includes(q) && !token.includes(q) && !city.includes(q) && !phone.includes(q)) {
          return false;
        }
      }
      const photoStr = typeof sub.couplePhoto === 'string' ? sub.couplePhoto : '';
      const isPhotoMissing = !photoStr || photoStr === '/sample_couple.png' || photoStr.includes('sample_couple');
      if (intakeFilter === 'missing_photo') {
        return isPhotoMissing;
      }
      if (intakeFilter === 'pending') {
        return sub.status === 'pending';
      }
      if (intakeFilter === 'approved') {
        return sub.status === 'approved';
      }
      return true;
    });
  }, [safeRecentSubmissions, intakeSearchQuery, intakeFilter]);

  // Currently inspected day (defaults to latest entry in timeline)
  const activeTimelineDay = React.useMemo(() => {
    if (!timeline || !Array.isArray(timeline) || timeline.length === 0) return null;
    const valid = timeline.filter(Boolean);
    if (selectedTimelineDate) {
      const found = valid.find((t) => t.date === selectedTimelineDate);
      if (found) return found;
    }
    return valid[valid.length - 1];
  }, [timeline, selectedTimelineDate]);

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

  const enrichedSubmissions = React.useMemo(() => {
    return filteredSubmissions.map((sub) => {
      const coupleDisplayName =
        sub.coupleName ||
        (sub.husbandName && sub.wifeName
          ? `${sub.husbandName} & ${sub.wifeName}`
          : sub.partner1Name && sub.partner2Name
            ? `${sub.partner1Name} & ${sub.partner2Name}`
            : 'Couple');
      const photoStr = typeof sub.couplePhoto === 'string' ? sub.couplePhoto : '';
      const isPhotoMissing = !photoStr || photoStr === '/sample_couple.png' || photoStr.includes('sample_couple');
      const rawPhone = sub.phoneNumber ? String(sub.phoneNumber) : '';
      const cleanPhone = rawPhone ? rawPhone.replace(/\D/g, '').slice(-10) : '';
      const waPhotoReminderUrl = cleanPhone
        ? `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
          `Namaste ${coupleDisplayName},\n\nGreetings from Ek Duje Ke Liye. To finalize and print your official pass for the Mega World Record Seminar, please upload your couple photo here:\nhttps://www.ekdujekeliye.in/pass/${sub.inquiryId || ''}\n\nWarm regards,\nEk Duje Ke Liye Team`
        )}`
        : null;
      const isCaptured = sub.paymentStatus === 'captured' || sub.paymentStatus === 'paid' || sub.status === 'approved' || Boolean(sub.isVip);
      const isFailed = sub.paymentStatus === 'failed';
      return {
        sub,
        coupleDisplayName,
        isPhotoMissing,
        waPhotoReminderUrl,
        isCaptured,
        isFailed
      };
    });
  }, [filteredSubmissions]);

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
                <span className="text-stone-500 font-normal"> / {capacity > 0 ? capacity : (isLoading ? '—' : 0)} couples</span>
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

        {/* Live Progress Fill Bar */}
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
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border ${roleAccentPill}`}>
                Tier Intelligence
              </span>
              <span className="text-xs font-semibold text-stone-500">
                {safeTierStats.length} {safeTierStats.length === 1 ? 'Tier Configured' : 'Tiers Configured'}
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
          {safeTierStats.map((tier, idx) => {
            const tierTot = tier.total || 0;
            const appPct = tierTot > 0 ? ((tier.approved / tierTot) * 100) : 0;
            const pendPct = tierTot > 0 ? ((tier.pending / tierTot) * 100) : 0;
            const rejPct = tierTot > 0 ? ((tier.rejected / tierTot) * 100) : 0;
            const tierCap = Number(tier.capacity || 0);
            const remainingSeats = tierCap > 0 ? Math.max(0, tierCap - (tier.approved || 0)) : null;

            return (
              <div
                key={tier.id || tier.name || `tier-card-${idx}`}
                className={`p-4 rounded-xl border transition-all ${tier.isHighestDemand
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
                      {tierCap > 0 ? ` • Capacity: ${tierCap}` : ''}
                      {remainingSeats !== null ? ` • Left: ${remainingSeats}` : ''}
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

                {/* Micro-Details Grid (Responsive 2-col on small mobile, 5-col on sm+) */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 mt-3 pt-3 border-t border-stone-200/60 text-center">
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
                    <span className="text-[10px] font-bold text-stone-500 block whitespace-nowrap">Seats Left</span>
                    <span
                      className={`text-xs font-black font-mono block ${
                        remainingSeats === null
                          ? 'text-stone-400'
                          : remainingSeats === 0
                            ? 'text-rose-700'
                            : tier.fillPercentage >= 85
                              ? 'text-amber-700'
                              : 'text-sky-700'
                      }`}
                    >
                      {remainingSeats === null ? '—' : remainingSeats}
                    </span>
                  </div>
                  <div className="col-span-2 sm:col-span-1 bg-white rounded-lg p-1.5 border border-stone-200">
                    <span className="text-[10px] font-bold text-stone-500 block whitespace-nowrap">Fill Rate</span>
                    <span className="text-xs font-black text-stone-900 font-mono block">{tier.fillPercentage}%</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tier Comparison Summary Table (Static Below Cards) */}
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
                <th className="py-2.5 px-3.5 text-right text-sky-700 whitespace-nowrap">Seats Left</th>
                <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Fill Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 font-medium text-stone-700">
              {safeTierStats.map((tier, idx) => {
                const tierCap = Number(tier.capacity || 0);
                const remainingSeats = tierCap > 0 ? Math.max(0, tierCap - (tier.approved || 0)) : null;
                return (
                <tr key={tier.id || tier.name || `tier-tbl-${idx}`} className="hover:bg-stone-50 transition-colors">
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
                  <td className="py-2.5 px-3.5 text-right font-mono font-bold text-sky-700 whitespace-nowrap">
                    {remainingSeats === null ? '—' : `${remainingSeats}${tierCap > 0 ? ` / ${tierCap}` : ''}`}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-extrabold text-stone-900 whitespace-nowrap">
                    {tier.fillPercentage}%
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Intake Velocity: Mobile-Engineered Dual-Mode Section */}
      <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
        {/* Header: Title, Scope, Stats & View Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border whitespace-nowrap ${roleAccentPill}`}>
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

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Segmented View Mode Toggle: Chart vs Daily Breakdown */}
            <div className="flex items-center bg-stone-100 p-0.5 rounded-xl border border-stone-200">
              <button
                type="button"
                onClick={() => setTimelineViewMode('chart')}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${timelineViewMode === 'chart'
                    ? 'bg-white text-stone-900 shadow-2xs font-extrabold'
                    : 'text-stone-500 hover:text-stone-900 font-bold'
                  }`}
              >
                <ChartBarIcon className="w-3.5 h-3.5 text-stone-700" />
                <span>Chart</span>
              </button>
              <button
                type="button"
                onClick={() => setTimelineViewMode('table')}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${timelineViewMode === 'table'
                    ? 'bg-white text-stone-900 shadow-2xs font-extrabold'
                    : 'text-stone-500 hover:text-stone-900 font-bold'
                  }`}
              >
                <ListRowsIcon className="w-3.5 h-3.5 text-stone-700" />
                <span>Daily Breakdown</span>
                <span className="text-[10px] bg-stone-200 px-1.5 py-0.2 rounded font-mono text-stone-800 font-black">
                  {timeline ? timeline.length : 0}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Legend & Summary Stats Row (Original Executive Typography) */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-bold pt-0.5">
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
          <span className="text-stone-300 hidden sm:inline">|</span>
          <span className="text-stone-600 font-mono whitespace-nowrap">
            Total: <span className="font-black text-stone-900">{totalTimelineIntake}</span>
          </span>
        </div>

        {/* Selected Day Inspector Strip (Interactive Mobile Tap & Desktop Click) */}
        {activeTimelineDay && (
          <div className="bg-stone-50 border border-stone-200/90 rounded-2xl p-3 sm:p-4">
            <div className="flex items-center justify-between pb-2 border-b border-stone-200/80">
              <div className="flex items-center gap-2">
                <CalendarDaysIcon className="w-4 h-4 text-stone-500 flex-shrink-0" />
                <span className="text-xs sm:text-sm font-extrabold font-mono text-stone-900">
                  {formatDisplayDate(activeTimelineDay.date)}
                </span>
              </div>
              {peakIntakeDay && activeTimelineDay.date === peakIntakeDay.date ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg bg-rose-50 text-[#881337] border border-rose-200">
                  <TrendArrowIcon className="w-3 h-3 text-[#9F1239]" />
                  Peak Volume
                </span>
              ) : (
                <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Selected Day</span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2.5">
              <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-stone-200/90 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9F1239] flex-shrink-0" />
                  <span>Inquiries</span>
                </div>
                <div className="text-base sm:text-lg font-black font-mono text-[#881337] mt-1">
                  {activeTimelineDay.total}
                </div>
              </div>

              <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-stone-200/90 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#047857] flex-shrink-0" />
                  <span>Approved</span>
                </div>
                <div className="text-base sm:text-lg font-black font-mono text-[#047857] mt-1">
                  {activeTimelineDay.approved}
                </div>
              </div>

              <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-stone-200/90 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                  <span>Conversion</span>
                </div>
                <div className="text-base sm:text-lg font-black font-mono text-stone-900 mt-1">
                  {activeTimelineDay.total > 0
                    ? `${((activeTimelineDay.approved / activeTimelineDay.total) * 100).toFixed(1)}%`
                    : '0.0%'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* View Mode 1: Interactive Touch Column Chart */}
        {timelineViewMode === 'chart' && (
          <div className="pt-2">
            {timeline && timeline.length > 0 ? (
              <div className="overflow-x-auto -mx-1 px-1 pb-2 scrollbar-thin" style={{ WebkitOverflowScrolling: 'touch' }}>
                <div className={timeline.length <= 6 ? 'w-full' : 'min-w-[420px] sm:min-w-full'}>
                  {/* Bars & Columns Container */}
                  <div
                    className={`h-48 sm:h-56 flex items-end px-1 border-b border-stone-200 ${timeline.length <= 6
                        ? 'justify-center gap-3 sm:gap-6'
                        : 'justify-between gap-1.5 sm:gap-2'
                      }`}
                  >
                    {timeline.map((item) => {
                      const totalHeightPct = item.total > 0
                        ? Math.max(14, Math.min(100, Math.round((item.total / maxTimelineVal) * 100)))
                        : 0;
                      const approvedHeightPct = item.approved > 0
                        ? Math.max(12, Math.min(100, Math.round((item.approved / maxTimelineVal) * 100)))
                        : 0;
                      const isSelected = activeTimelineDay?.date === item.date;

                      return (
                        <button
                          key={item.date}
                          type="button"
                          onClick={() => setSelectedTimelineDate(item.date)}
                          className={`group flex flex-col items-center h-full justify-end transition-all cursor-pointer focus:outline-none rounded-xl px-1 sm:px-2 pb-1.5 ${timeline.length <= 6 ? 'w-20 sm:w-28' : 'flex-1 min-w-[38px] max-w-[92px]'
                            } ${isSelected
                              ? `bg-stone-100 ring-2 ${isSuperAdmin ? 'ring-purple-700' : 'ring-stone-800'} shadow-xs`
                              : 'hover:bg-stone-50/80'
                            }`}
                          aria-label={`${formatDisplayDate(item.date)}: ${item.total} inquiries, ${item.approved} approved`}
                        >
                          {/* Bars Area */}
                          <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 flex-1 pb-1">
                            {/* Total Inquiries Bar */}
                            <div
                              className="w-3.5 sm:w-4.5 bg-[#9F1239] rounded-t-sm transition-all"
                              style={{ height: `${totalHeightPct}%` }}
                              title={`Inquiries: ${item.total}`}
                            />
                            {/* Approved Passes Bar (Forest Emerald #047857) */}
                            <div
                              className="w-3.5 sm:w-4.5 bg-[#047857] rounded-t-sm transition-all"
                              style={{ height: `${approvedHeightPct}%` }}
                              title={`Approved: ${item.approved}`}
                            />
                          </div>

                          {/* Date Label under Bar */}
                          <span
                            className={`mt-1 font-mono text-center transition-colors whitespace-nowrap block ${isSelected
                                ? 'text-[10px] sm:text-[11px] font-extrabold text-stone-900 bg-stone-200/90 px-1.5 py-0.5 rounded-md'
                                : 'text-[10px] sm:text-[11px] font-bold text-stone-500 group-hover:text-stone-800'
                              }`}
                          >
                            {formatAxisDate(item.date)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-10 text-xs text-stone-400 font-semibold">
                No timeline records available for this period.
              </div>
            )}
          </div>
        )}

        {/* View Mode 2: Clean Professional Table Breakdown */}
        {timelineViewMode === 'table' && (
          <div className="pt-1">
            {timeline && timeline.length > 0 ? (
              <div className="border border-stone-200 rounded-xl overflow-hidden">
                <div className="max-h-96 overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                        <th className="py-2.5 px-3 sm:px-4">Date</th>
                        <th className="py-2.5 px-2 sm:px-3 text-right">Inquiries</th>
                        <th className="py-2.5 px-2 sm:px-3 text-right">Approved</th>
                        <th className="py-2.5 px-2 sm:px-3 text-right">Conversion</th>
                        <th className="py-2.5 px-3 sm:px-4 text-right hidden sm:table-cell">Distribution</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 text-xs">
                      {[...timeline].reverse().map((item) => {
                        const isSelected = activeTimelineDay?.date === item.date;
                        const convRate = item.total > 0 ? ((item.approved / item.total) * 100).toFixed(1) : '0.0';
                        const isPeak = peakIntakeDay && item.date === peakIntakeDay.date;
                        const approvedPct = item.total > 0 ? Math.min(100, (item.approved / item.total) * 100) : 0;
                        const pendingPct = 100 - approvedPct;

                        return (
                          <tr
                            key={item.date}
                            onClick={() => setSelectedTimelineDate(item.date)}
                            className={`cursor-pointer transition-colors ${isSelected ? 'bg-stone-100/90 font-bold' : 'hover:bg-stone-50/80 font-medium'
                              }`}
                          >
                            <td className="py-2.5 px-3 sm:px-4 font-mono font-bold text-stone-900 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span>{item.date}</span>
                                {isPeak && (
                                  <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded-md bg-rose-100 text-[#881337] border border-rose-200">
                                    Peak
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-2.5 px-2 sm:px-3 text-right font-mono font-black text-[#881337] whitespace-nowrap">
                              {item.total}
                            </td>

                            <td className="py-2.5 px-2 sm:px-3 text-right font-mono font-black text-[#047857] whitespace-nowrap">
                              {item.approved}
                            </td>

                            <td className="py-2.5 px-2 sm:px-3 text-right font-mono font-extrabold text-stone-800 whitespace-nowrap">
                              {convRate}%
                            </td>

                            <td className="py-2.5 px-3 sm:px-4 text-right hidden sm:table-cell">
                              <div className="w-28 ml-auto bg-stone-100 rounded-sm h-2 overflow-hidden flex">
                                <div className="bg-[#047857] h-full" style={{ width: `${approvedPct}%` }} />
                                <div className="bg-[#9F1239] h-full" style={{ width: `${pendingPct}%` }} />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="text-center py-10 text-xs text-stone-400 font-medium">
                No timeline records available.
              </div>
            )}
          </div>
        )}
      </div>

      {/* 6. Geographic & Gate Attendance Deep Dive (2 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Geographic / City Distribution */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <div>
              <span className={`text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border ${roleAccentPill}`}>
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
                      className={`h-full rounded-full transition-all ${roleAccentBar}`}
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
            {canViewScanner && (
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
            )}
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
            {scannerHealth && (
              <div className="pt-2 border-t border-stone-200/80 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                  {scannerHealth.totalStations > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-white border border-stone-200 text-stone-700">
                      Stations Active: <span className="font-mono text-[#15803d]">{scannerHealth.activeStations}/{scannerHealth.totalStations}</span>
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-md bg-white border border-stone-200 text-stone-700">
                    Duplicates Blocked: <span className="font-mono text-amber-700">{scannerHealth.duplicateScans}</span>
                  </span>
                  {scannerHealth.activeDevices > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-white border border-stone-200 text-stone-700">
                      Live Scanners (30m): <span className="font-mono">{scannerHealth.activeDevices}</span>
                    </span>
                  )}
                </div>

                {scannerHealth.recentCheckIns.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400 block">
                      Latest Gate Check-Ins
                    </span>
                    <div className="space-y-1">
                      {scannerHealth.recentCheckIns.map((scan, idx) => (
                        <div
                          key={scan.scanId || scan.inquiryId || `scan-${idx}`}
                          className="flex items-center justify-between gap-2 text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-stone-200/80"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-bold text-stone-900">{scan.coupleName || scan.inquiryId || 'Couple'}</span>
                            <span className="text-stone-400 mx-1">&bull;</span>
                            <span className="text-stone-500">{scan.gate || 'Gate Entrance'}</span>
                          </div>
                          <span className="font-mono text-[10px] text-stone-500 shrink-0">
                            {scan.timestamp
                              ? new Date(scan.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
                              : 'Just now'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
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
            <div className="flex justify-between items-center text-[11px] font-semibold">
              <span className="text-[#047857]">{photosUploaded} Photos Uploaded</span>
              {photosMissing > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setIntakeFilter('missing_photo');
                    const el = document.getElementById('live-intake-feed');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="text-[#9F1239] font-bold hover:underline cursor-pointer inline-flex items-center gap-1"
                  title="Filter live intake feed by missing photos"
                >
                  <span>{photosMissing} Missing Photos</span>
                  <span className="text-[9px] bg-rose-100 text-[#881337] px-1.5 py-0.5 rounded border border-rose-200 uppercase font-black">
                    Filter Feed ↓
                  </span>
                </button>
              ) : (
                <span className="text-[#047857]">All Photos Uploaded</span>
              )}
            </div>
          </div>
        </div>
      </div>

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
                        {ev.city || 'Surat'} &bull; {formatToDDMMYYYY(ev.date)}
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
      <div id="live-intake-feed" className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-stone-100">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-stone-600 bg-stone-100 px-2.5 py-0.5 rounded-lg border border-stone-200">
                Live Intake Feed
              </span>
              <span className="text-xs font-semibold text-stone-500">
                Showing {enrichedSubmissions.length} of {recentSubmissions?.length || 0} recent submissions
              </span>
            </div>
            <h3 className="text-base font-extrabold text-stone-900 tracking-tight mt-1">
              Recent Couple Submissions & Photo Readiness
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {canViewRegistrations && (
              <button
                type="button"
                onClick={() => setActiveSection('registrations')}
                className={`inline-flex items-center gap-1.5 text-xs font-extrabold hover:underline cursor-pointer whitespace-nowrap min-h-[36px] ${roleAccentText}`}
              >
                <span>View All Registrations</span>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Filter Pills & Live Search Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All Submissions', count: safeRecentSubmissions.length },
              { id: 'pending', label: 'Pending Review', count: safeRecentSubmissions.filter((s) => s?.status === 'pending').length },
              { id: 'approved', label: 'Approved Passes', count: safeRecentSubmissions.filter((s) => s?.status === 'approved').length },
              {
                id: 'missing_photo',
                label: 'Missing Photos',
                count: safeRecentSubmissions.filter((s) => {
                  const photoStr = typeof s?.couplePhoto === 'string' ? s.couplePhoto : '';
                  return !photoStr || photoStr === '/sample_couple.png' || photoStr.includes('sample_couple');
                }).length
              }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setIntakeFilter(tab.id as any)}
                className={`px-3 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${intakeFilter === tab.id
                    ? `${roleAccentBtn} shadow-2xs font-extrabold`
                    : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border border-stone-200'
                  }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-black ${intakeFilter === tab.id
                      ? roleBadgeInverted
                      : tab.id === 'missing_photo' && tab.count > 0
                        ? 'bg-rose-100 text-[#881337]'
                        : 'bg-stone-200 text-stone-700'
                    }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Quick Search Box */}
          <div className="relative w-full sm:w-64 lg:w-72">
            <input
              type="text"
              value={intakeSearchQuery}
              onChange={(e) => setIntakeSearchQuery(e.target.value)}
              placeholder="Search couple, token, city, phone..."
              className="w-full min-h-[42px] sm:min-h-[38px] text-base md:text-xs font-semibold px-3 py-1.5 pl-8 pr-8 rounded-xl border border-stone-200 bg-stone-50 text-stone-800 placeholder-stone-400 focus:outline-hidden focus:border-[#881337] focus:bg-white transition-all"
            />
            <svg
              className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            {intakeSearchQuery && (
              <button
                type="button"
                onClick={() => setIntakeSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 text-xs font-bold w-6 h-6 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Submissions Responsive Feed (Cards < lg, Table lg+) */}
        {enrichedSubmissions.length > 0 ? (
          <>
            {/* Mobile & Tablet Card Feed */}
            <div className="lg:hidden space-y-2.5">
              {enrichedSubmissions.map(({ sub, coupleDisplayName, isPhotoMissing, waPhotoReminderUrl, isCaptured, isFailed }) => (
                <div
                  key={`card-${sub.inquiryId}`}
                  className="p-3.5 rounded-xl border border-stone-200 bg-stone-50/50 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-extrabold text-stone-900">
                          {sub.inquiryId}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white text-stone-700 border border-stone-200">
                          {sub.zoneName || (sub.isVip ? 'VIP Tier' : 'Standard')}
                        </span>
                      </div>
                      <div className="font-extrabold text-sm text-stone-900 mt-1 truncate">
                        {coupleDisplayName}
                      </div>
                      <div className="text-[11px] font-mono text-stone-500 flex items-center gap-2 flex-wrap">
                        {sub.phoneNumber && <span>{sub.phoneNumber}</span>}
                        <span>&bull;</span>
                        <span className="font-sans font-semibold">{sub.city || 'Surat'}</span>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full shrink-0 ${sub.status === 'approved'
                          ? 'bg-emerald-50 text-[#047857] border border-emerald-200'
                          : sub.status === 'rejected'
                            ? 'bg-rose-50 text-[#9F1239] border border-rose-200'
                            : 'bg-amber-50 text-[#D97706] border border-amber-200'
                        }`}
                    >
                      {sub.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isPhotoMissing ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-[#9F1239] border border-rose-200 inline-flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#9F1239]" />
                        Photo Missing
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-[#047857] border border-emerald-200 inline-flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#047857]" />
                        Photo Ready
                      </span>
                    )}

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isCaptured
                          ? 'bg-emerald-50 text-[#047857] border border-emerald-200'
                          : isFailed
                            ? 'bg-rose-50 text-[#9F1239] border border-rose-200'
                            : 'bg-amber-50 text-[#D97706] border border-amber-200'
                      }`}
                    >
                      {isCaptured ? 'Paid / Captured' : isFailed ? 'Payment Failed' : 'Payment Pending'}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200/70">
                    {isPhotoMissing && waPhotoReminderUrl && (
                      <a
                        href={waPhotoReminderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 sm:flex-initial min-h-[40px] text-xs font-bold text-[#047857] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-xl transition-all inline-flex items-center justify-center gap-1.5"
                        title="Send WhatsApp photo upload reminder to couple"
                      >
                        <span>Request Photo</span>
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25" />
                        </svg>
                      </a>
                    )}
                    {canViewRegistrations && (
                      <button
                        type="button"
                        onClick={() => handleInspectSubmission(sub.inquiryId)}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer inline-flex items-center justify-center gap-1 ${roleAccentPill} border`}
                      >
                        Inspect →
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto border border-stone-200 rounded-xl">
              <table className="w-full text-left text-xs min-w-[700px]">
                <thead className="bg-stone-100 text-stone-700 font-extrabold uppercase text-[10px] tracking-wider border-b border-stone-200">
                  <tr>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Token ID</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Couple Name & Contact</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">City</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Ticket Tier</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Photo Status</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Payment</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 font-medium text-stone-700">
                  {enrichedSubmissions.map(({ sub, coupleDisplayName, isPhotoMissing, waPhotoReminderUrl, isCaptured, isFailed }) => (
                    <tr key={sub.inquiryId} className="hover:bg-stone-50 transition-colors">
                      <td className="py-2.5 px-3.5 font-mono font-bold text-stone-900 whitespace-nowrap">
                        {sub.inquiryId}
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <div className="font-bold text-stone-900">{coupleDisplayName}</div>
                        {sub.phoneNumber && (
                          <div className="text-[11px] font-mono text-stone-500">{sub.phoneNumber}</div>
                        )}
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
                        {isPhotoMissing ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-[#9F1239] border border-rose-200 whitespace-nowrap inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#9F1239]" />
                            Photo Missing
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-[#047857] border border-emerald-200 whitespace-nowrap inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#047857]" />
                            Photo Ready
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${
                            isCaptured
                              ? 'bg-emerald-50 text-[#047857] border border-emerald-200'
                              : isFailed
                                ? 'bg-rose-50 text-[#9F1239] border border-rose-200'
                                : 'bg-amber-50 text-[#D97706] border border-amber-200'
                          }`}
                        >
                          {isCaptured ? 'Captured' : isFailed ? 'Failed' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full whitespace-nowrap ${sub.status === 'approved'
                              ? 'bg-emerald-50 text-[#047857] border border-emerald-200'
                              : sub.status === 'rejected'
                                ? 'bg-rose-50 text-[#9F1239] border border-rose-200'
                                : 'bg-amber-50 text-[#D97706] border border-amber-200'
                            }`}
                        >
                          {sub.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {isPhotoMissing && waPhotoReminderUrl && (
                            <a
                              href={waPhotoReminderUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] font-bold text-[#047857] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-1 rounded-md transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
                              title="Send WhatsApp photo upload reminder to couple"
                            >
                              <span>Request Photo</span>
                              <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25" />
                              </svg>
                            </a>
                          )}
                          {canViewRegistrations && (
                            <button
                              type="button"
                              onClick={() => handleInspectSubmission(sub.inquiryId)}
                              className={`text-[11px] font-extrabold hover:underline cursor-pointer whitespace-nowrap ${roleAccentText}`}
                            >
                              Inspect →
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="text-center py-8 text-xs text-stone-500 font-medium bg-stone-50 rounded-xl border border-stone-200 space-y-2">
            <div>No couple registrations match the selected filter criteria.</div>
            {(intakeFilter !== 'all' || intakeSearchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setIntakeFilter('all');
                  setIntakeSearchQuery('');
                }}
                className={`text-xs font-bold hover:underline cursor-pointer ${roleAccentText}`}
              >
                Reset Filters
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
