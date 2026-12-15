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
    loading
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
