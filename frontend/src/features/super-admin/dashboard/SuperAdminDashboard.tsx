'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAdmin } from '../../admin/context/AdminContext';
import { settingsApi } from '../../../services/admin/settingsApi';
import { DatabaseStats } from '../../../types';
import { ExecutiveOperationsDashboard } from '../../admin/dashboard/components/ExecutiveOperationsDashboard';
import { useDashboardMetrics } from '../../admin/dashboard/hooks/useDashboardMetrics';
import { PassViewAuditTelemetry } from './PassViewAuditTelemetry';
import { BookOpenIcon, ChevronRightIcon } from '../../../components/Icons';

export const SuperAdminDashboard = () => {
  const {
    selectedProgramId,
    programs,
    loadingPrograms,
    role,
    activeSection,
    setActiveSection
  } = useAdmin();

  const [dbStats, setDbStats] = useState<DatabaseStats | null>(null);

  const metrics = useDashboardMetrics({
    selectedProgramId,
    programs,
    loadingPrograms,
    role,
    activeSection,
    isSuperAdmin: true
  });

  const fetchDbTelemetry = useCallback(async () => {
    try {
      const db = await settingsApi.getDbStatus().catch(() => null);
      if (db) setDbStats(db);
    } catch (err) {
      console.error('Failed to load MongoDB telemetry:', err);
    }
  }, []);

  useEffect(() => {
    fetchDbTelemetry();
  }, [fetchDbTelemetry]);

  const dbUsedMb = Number(dbStats?.storageSizeMB ?? dbStats?.dataSizeMB ?? 0);
  const dbLimitMb = Number(dbStats?.totalLimitMB || 512);
  const dbUsageRatio = dbLimitMb > 0 ? dbUsedMb / dbLimitMb : 0;

  return (
    <div className="space-y-6">
      {/* Primary Executive Operations & KPI Command Center (Above the fold first) */}
      <ExecutiveOperationsDashboard
        dateRange={metrics.dateRange}
        startDate={metrics.startDate}
        endDate={metrics.endDate}
        onDateRangeChange={(range, start, end) => {
          metrics.setDateRange(range);
          metrics.setStartDate(start || '');
          metrics.setEndDate(end || '');
        }}
        totalInquiries={metrics.totalInquiries}
        approvedCount={metrics.approvedCount}
        pendingCount={metrics.pendingCount}
        rejectedCount={metrics.rejectedCount}
        presentCount={metrics.presentCount}
        attendanceRate={metrics.attendanceRate}
        regularTotal={metrics.regularTotal}
        vipTotal={metrics.vipTotal}
        regularApproved={metrics.regularApproved}
        vipApproved={metrics.vipApproved}
        capacity={metrics.capacity}
        availableSlots={metrics.availableSlots}
        isHousefull={metrics.isHousefull}
        eventStatus={metrics.eventStatus}
        selectedEventName={metrics.selectedEventName}
        selectedEvent={metrics.selectedEvent}
        isLoading={metrics.loading}
        tierStats={metrics.tierStats}
        timeline={metrics.timeline}
        cityStats={metrics.cityStats}
        recentSubmissions={metrics.recentSubmissions}
        photosUploaded={metrics.photosUploaded}
        photosMissing={metrics.photosMissing}
        isSuperAdmin={true}
      />

      {/* Secondary Master Telemetry & Book Orders Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {dbStats && (
          <div className="p-4 sm:p-5 bg-white border border-purple-200/80 rounded-2xl shadow-xs flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs font-extrabold text-stone-900 uppercase tracking-tight block truncate">
                    MongoDB Atlas Infrastructure Telemetry
                  </span>
                  <span className="text-[11px] text-stone-500 font-medium">
                    Storage: {dbUsedMb.toFixed(1)} MB / {dbLimitMb} MB limit
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 shrink-0">
                Atlas Primary
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                <div
                  className={`h-2 rounded-full transition-all ${dbUsageRatio > 0.8 ? 'bg-[#9F1239]' : 'bg-purple-600'}`}
                  style={{ width: `${Math.min(100, dbUsageRatio * 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-stone-500 font-semibold">
                <span>{(dbUsageRatio * 100).toFixed(1)}% Used</span>
                <span>Cluster Health Nominal</span>
              </div>
            </div>
          </div>
        )}

        <div className={`p-4 sm:p-5 bg-white border border-stone-200/90 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${!dbStats ? 'lg:col-span-2' : ''}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center shrink-0">
              <BookOpenIcon className="w-5 h-5 text-purple-700" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-extrabold text-stone-900 tracking-tight">
                  &apos;એક દૂજે કે લિયે&apos; પુસ્તક ઓર્ડર &bull; Book Orders
                </span>
                <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-extrabold uppercase tracking-wider">
                  ₹199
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
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-purple-700 hover:bg-purple-800 active:scale-95 text-white font-bold text-xs shadow-xs transition-all cursor-pointer shrink-0"
          >
            <span>Manage Book Orders</span>
            <ChevronRightIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* External Pass Access Telemetry */}
      <PassViewAuditTelemetry selectedEventId={selectedProgramId} />
    </div>
  );
};
