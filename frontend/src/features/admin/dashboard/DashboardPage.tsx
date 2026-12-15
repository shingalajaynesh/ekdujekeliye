'use client';

import React from 'react';
import { useAdmin } from '../context/AdminContext';
import { ExecutiveOperationsDashboard } from './components/ExecutiveOperationsDashboard';
import { useDashboardMetrics } from './hooks/useDashboardMetrics';
import { RegistrationFunnelPanel } from '../registrations/components/RegistrationFunnelPanel';

export const DashboardPage = () => {
  const { selectedProgramId, programs, loadingPrograms, role, activeSection, hasFeature } = useAdmin();
  const {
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
    loading,
    loadError
  } = useDashboardMetrics({
    selectedProgramId,
    programs,
    loadingPrograms,
    role,
    activeSection,
    isSuperAdmin: false,
    canViewDashboard: hasFeature('dashboard'),
    canViewScanner: hasFeature('scanner')
  });

  return (
    <div className="space-y-6">
      {loadError && (
        <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-amber-900">
              Could not load the latest numbers · તાજા આંકડા લોડ થયા નથી
            </p>
            <p className="text-xs text-amber-800 mt-0.5">
              {lastUpdatedAt
                ? `The figures below are from ${lastUpdatedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} and may be out of date.`
                : 'The figures below are not loaded yet.'}{' '}
              <span className="text-amber-700">({loadError})</span>
            </p>
          </div>
          <button
            type="button"
            onClick={refreshStats}
            disabled={isRefreshing}
            className="shrink-0 min-h-[40px] px-4 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
          >
            {isRefreshing ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      )}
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
        activeEvents={activeEvents}
        isStaffEmpty={isStaffEmpty}
        isLoading={loading}
        tierStats={tierStats}
        timeline={timeline}
        cityStats={cityStats}
        recentSubmissions={recentSubmissions}
        photosUploaded={photosUploaded}
        photosMissing={photosMissing}
        scannerHealth={scannerHealth}
        lastUpdatedAt={lastUpdatedAt}
        isRefreshing={isRefreshing}
        onRefresh={refreshStats}
      />
      {role !== 'staff' && <RegistrationFunnelPanel funnel={funnel} />}
    </div>
  );
};
