'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAdmin } from '../../admin/context/AdminContext';
import { settingsApi } from '../../../services/admin/settingsApi';
import { dashboardApi } from '../../../services/admin/dashboardApi';
import { bookOrdersAdminApi, AdminBookOrdersResponse } from '../../../services/admin/bookOrdersAdminApi';
import { DatabaseStats, AdminNotification } from '../../../types';
import {
  ExecutiveOperationsDashboard,
  OverviewExtraAlertItem
} from '../../admin/dashboard/components/ExecutiveOperationsDashboard';
import { useDashboardMetrics } from '../../admin/dashboard/hooks/useDashboardMetrics';
import { PassViewAuditTelemetry } from './PassViewAuditTelemetry';
import { BookOpenIcon, ChevronRightIcon, BellIcon } from '../../../components/Icons';

interface SuperAdminOperationalSnapshot {
  events?: Record<string, number>;
  recentNotifications?: AdminNotification[];
}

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
  const [bookQueueStats, setBookQueueStats] = useState<AdminBookOrdersResponse['stats'] | null>(null);
  const [masterOps, setMasterOps] = useState<SuperAdminOperationalSnapshot | null>(null);

  const metrics = useDashboardMetrics({
    selectedProgramId,
    programs,
    loadingPrograms,
    role,
    activeSection,
    isSuperAdmin: true
  });

  // Fetch non-financial operational telemetry for Krishna (Atlas DB, Book Fulfillment Queue, Event Lifecycle & Notifications)
  const fetchMasterTelemetry = useCallback(async () => {
    try {
      const [db, booksRes, masterRes] = await Promise.all([
        settingsApi.getDbStatus().catch(() => null),
        bookOrdersAdminApi.getOrders({ limit: 1 }).catch(() => null),
        dashboardApi.getSuperAdminDashboard().catch(() => null)
      ]);
      if (db) setDbStats(db);
      if (booksRes?.stats) setBookQueueStats(booksRes.stats);
      if (masterRes) {
        setMasterOps({
          events: masterRes.events || undefined,
          recentNotifications: Array.isArray(masterRes.recentNotifications)
            ? masterRes.recentNotifications
            : []
        });
      }
    } catch (err) {
      console.error('Failed to load Krishna operational telemetry:', err);
    }
  }, []);

  useEffect(() => {
    fetchMasterTelemetry();
  }, [fetchMasterTelemetry]);

  const handleRefreshAll = useCallback(async () => {
    await Promise.all([metrics.refreshStats(), fetchMasterTelemetry()]);
  }, [metrics, fetchMasterTelemetry]);

  const extraAlertItems = useMemo<OverviewExtraAlertItem[]>(() => {
    const items: OverviewExtraAlertItem[] = [];
    if (bookQueueStats && (bookQueueStats.unprinted || 0) > 0) {
      items.push({
        id: 'book-unprinted',
        label: 'Book Labels Unprinted',
        count: bookQueueStats.unprinted || 0,
        tone: 'purple',
        onClick: () => setActiveSection('book_orders')
      });
    }
    if (bookQueueStats && (bookQueueStats.needsDispatch || 0) > 0) {
      items.push({
        id: 'book-dispatch',
        label: 'Book Orders To Dispatch',
        count: bookQueueStats.needsDispatch || 0,
        tone: 'amber',
        onClick: () => setActiveSection('book_orders')
      });
    }
    return items;
  }, [bookQueueStats, setActiveSection]);

  const dbUsedMb = Number(dbStats?.storageSizeMB ?? dbStats?.dataSizeMB ?? 0);
  const dbLimitMb = Number(dbStats?.totalLimitMB || 512);
  const dbUsageRatio = dbLimitMb > 0 ? dbUsedMb / dbLimitMb : 0;

  const eventStatusEntries = useMemo(() => {
    if (!masterOps?.events) return [];
    const order = ['upcoming', 'few_seats', 'housefull', 'registration_open', 'date_tba', 'completed'];
    return Object.entries(masterOps.events)
      .filter(([, count]) => typeof count === 'number' && count > 0)
      .sort(([a], [b]) => {
        const ia = order.indexOf(a);
        const ib = order.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
  }, [masterOps?.events]);

  return (
    <div className="space-y-6">
      {/* Primary Executive Operations & KPI Command Center (Non-Financial) */}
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
        activeEvents={metrics.activeEvents}
        isLoading={metrics.loading}
        tierStats={metrics.tierStats}
        funnel={metrics.funnel}
        timeline={metrics.timeline}
        cityStats={metrics.cityStats}
        recentSubmissions={metrics.recentSubmissions}
        photosUploaded={metrics.photosUploaded}
        photosMissing={metrics.photosMissing}
        scannerHealth={metrics.scannerHealth}
        lastUpdatedAt={metrics.lastUpdatedAt}
        isRefreshing={metrics.isRefreshing}
        onRefresh={handleRefreshAll}
        extraAlertItems={extraAlertItems}
        isSuperAdmin={true}
      />

      {/* Secondary Master Infrastructure Telemetry & Book Orders Operational Queue */}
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

        <div className={`p-4 sm:p-5 bg-white border border-stone-200/90 rounded-2xl shadow-xs flex flex-col justify-between gap-4 ${!dbStats ? 'lg:col-span-2' : ''}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

          {bookQueueStats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-stone-100">
              <div className="bg-stone-50 rounded-xl px-2.5 py-2 border border-stone-200/80">
                <span className="text-[10px] font-bold uppercase text-stone-500 block">Confirmed</span>
                <span className="font-mono font-black text-sm text-stone-900">{bookQueueStats.totalCapturedOrders}</span>
              </div>
              <div className="bg-purple-50/70 rounded-xl px-2.5 py-2 border border-purple-200/80">
                <span className="text-[10px] font-bold uppercase text-purple-700 block">Unprinted</span>
                <span className="font-mono font-black text-sm text-purple-900">{bookQueueStats.unprinted ?? 0}</span>
              </div>
              <div className="bg-amber-50/70 rounded-xl px-2.5 py-2 border border-amber-200/80">
                <span className="text-[10px] font-bold uppercase text-amber-800 block">Dispatch Queue</span>
                <span className="font-mono font-black text-sm text-amber-900">{bookQueueStats.needsDispatch}</span>
              </div>
              <div className="bg-emerald-50/70 rounded-xl px-2.5 py-2 border border-emerald-200/80">
                <span className="text-[10px] font-bold uppercase text-emerald-800 block">Shipped</span>
                <span className="font-mono font-black text-sm text-emerald-900">{bookQueueStats.shipped}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cross-DB Event Lifecycle & Unread Operational Alerts */}
      {(eventStatusEntries.length > 0 || (masterOps?.recentNotifications && masterOps.recentNotifications.length > 0)) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {eventStatusEntries.length > 0 && (
            <div className="p-4 sm:p-5 bg-white border border-stone-200/90 rounded-2xl shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-purple-800 bg-purple-50 px-2.5 py-0.5 rounded-lg border border-purple-200">
                  Cross-DB Event Lifecycle
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSection('programs')}
                  className="text-xs font-extrabold text-purple-800 hover:underline cursor-pointer"
                >
                  Open Events →
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {eventStatusEntries.map(([statusKey, count]) => (
                  <div
                    key={statusKey}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-800"
                  >
                    <span className="uppercase tracking-wider text-[10px] text-stone-500">
                      {statusKey.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono font-black text-stone-900">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {masterOps?.recentNotifications && masterOps.recentNotifications.length > 0 && (
            <div className={`p-4 sm:p-5 bg-white border border-stone-200/90 rounded-2xl shadow-xs space-y-3 ${eventStatusEntries.length === 0 ? 'lg:col-span-2' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BellIcon className="w-4 h-4 text-purple-700" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-stone-700">
                    Unread System Alerts
                  </span>
                </div>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                  {masterOps.recentNotifications.length} unread
                </span>
              </div>
              <div className="space-y-1.5">
                {masterOps.recentNotifications.slice(0, 3).map((notif, idx) => (
                  <div
                    key={notif._id || `notif-${idx}`}
                    className="text-xs bg-stone-50 border border-stone-200/80 rounded-xl px-3 py-2 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      {notif.title && (
                        <span className="font-extrabold text-stone-900 block truncate">{notif.title}</span>
                      )}
                      <span className="text-stone-600 line-clamp-1">{notif.message}</span>
                    </div>
                    {notif.createdAt && (
                      <span className="text-[10px] font-mono text-stone-400 shrink-0">
                        {new Date(notif.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* External Pass Access Telemetry */}
      <PassViewAuditTelemetry selectedEventId={selectedProgramId} />
    </div>
  );
};
