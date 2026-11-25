'use client';

import React from 'react';
import { useAdmin } from '../context/AdminContext';
import { ExecutiveOperationsDashboard } from './components/ExecutiveOperationsDashboard';
import { useDashboardMetrics } from './hooks/useDashboardMetrics';

export const DashboardPage = () => {
  const { selectedProgramId, programs, loadingPrograms, role, activeSection } = useAdmin();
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
    isStaffEmpty,
    tierStats,
    timeline,
    cityStats,
    recentSubmissions,
    photosUploaded,
    photosMissing,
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
    isSuperAdmin: false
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
        isStaffEmpty={isStaffEmpty}
        isLoading={loading}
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
