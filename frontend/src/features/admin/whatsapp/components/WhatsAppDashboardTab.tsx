import React from 'react';
import {
  CalendarIcon,
  RefreshCwIcon,
  MessageCircleIcon,
  UsersIcon,
  CameraIcon,
  ActivityIcon,
  ClockIcon,
  SearchIcon,
  XIcon,
  InfoIcon,
  EyeIcon
} from '../../../../components/Icons';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { formatToDDMMYYYY } from '../../../../utils/dateFormat';
import {
  EventCommunicationDashboardResponse,
  RegistrationCommunicationRow,
  Program
} from '../types';
import {
  WhatsAppStatusBadge,
  PaymentReminderCell,
  HealthStatusCell
} from './WhatsAppStatusBadge';

interface WhatsAppDashboardTabProps {
  events: Program[];
  selectedEventId: string;
  selectedEventName: string;
  onSelectEvent: (eventId: string) => void;
  dashboardData: EventCommunicationDashboardResponse | null;
  loadingDashboard: boolean;
  registrations: RegistrationCommunicationRow[];
  loadingRegistrations: boolean;
  pagination: { total: number; page: number; limit: number; totalPages: number };
  searchQuery: string;
  onSearchChange: (val: string) => void;
  paymentFilter: string;
  onPaymentFilterChange: (val: string) => void;
  healthFilter: string;
  onHealthFilterChange: (val: string) => void;
  runningWorker: boolean;
  onRunWorker: () => void;
  retryingFailed: boolean;
  onRetryFailed: () => void;
  onRefresh: () => void;
  onPageChange: (page: number) => void;
  onOpenTimeline: (inquiryId: string) => void;
  onOpenBroadcastModal: () => void;
  onOpenSpecificBroadcastModal: () => void;
  onOpenPostEventModal: () => void;
}

export const WhatsAppDashboardTab: React.FC<WhatsAppDashboardTabProps> = ({
  events,
  selectedEventId,
  selectedEventName,
  onSelectEvent,
  dashboardData,
  loadingDashboard,
  registrations,
  loadingRegistrations,
  pagination,
  searchQuery,
  onSearchChange,
  paymentFilter,
  onPaymentFilterChange,
  healthFilter,
  onHealthFilterChange,
  runningWorker,
  onRunWorker,
  retryingFailed,
  onRetryFailed,
  onRefresh,
  onPageChange,
  onOpenTimeline,
  onOpenBroadcastModal,
  onOpenSpecificBroadcastModal,
  onOpenPostEventModal
}) => {
  const summary = dashboardData?.summary;
  const selectedEvent = events.find(
    (e) => e.id === selectedEventId || (e as any)._id === selectedEventId || e.slug === selectedEventId
  );

  return (
    <div className="space-y-6">
      {/* Event Selector & Actions Toolbar (Two-Tier Architecture) */}
      <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs relative z-30 space-y-3.5">
        {/* Tier 1: Active Seminar Selector & Quick Status */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0 flex-1">
            <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
              Active Seminar / Slot:
            </span>
            <div className="flex-1 max-w-xl min-w-0">
              <LuxurySelect
                value={selectedEventId}
                onChange={(val) => onSelectEvent(val)}
                options={[
                  { value: 'all', label: 'All Events (Global Ledger)', badge: 'ALL' },
                  ...events.map((evt) => ({
                    value: evt.id || (evt as any)._id,
                    label: `${evt.name} (${formatToDDMMYYYY(evt.date) || 'TBD'})`,
                    badge: formatToDDMMYYYY(evt.date) || (evt.status === 'upcoming' ? 'ACTIVE' : undefined),
                    sublabel: `${evt.city || ''} ${evt.venue ? '• ' + evt.venue : ''}`.trim()
                  }))
                ]}
                placeholder="Select Seminar Slot..."
                searchable
                variant="card"
                size="md"
              />
            </div>
          </div>

          {/* Refresh & Active Slot Badge */}
          <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
            {selectedEventId && selectedEventId !== 'all' && (
              <span className="hidden xl:inline-flex px-3 py-2 bg-slate-50 text-slate-700 rounded-xl text-xs font-bold border border-slate-200/80 items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5 text-slate-500" />
                <span>{formatToDDMMYYYY(selectedEvent?.date) || 'Event Slot'}</span>
              </span>
            )}
            <button
              type="button"
              onClick={onRefresh}
              disabled={loadingDashboard || loadingRegistrations}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold border border-slate-200 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              title="Refresh metrics and subscriber list"
            >
              <RefreshCwIcon className={`w-3.5 h-3.5 ${loadingDashboard ? 'animate-spin text-rose-600' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Tier 2: Dedicated Operational Actions Strip */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 relative z-10">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRunWorker}
              disabled={runningWorker}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white rounded-xl text-xs font-extrabold shadow-xs flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              title="Immediately dispatch all pending due lifecycle messages"
            >
              <RefreshCwIcon className={`w-3.5 h-3.5 ${runningWorker ? 'animate-spin' : ''}`} />
              <span>{runningWorker ? 'Dispatching Queue...' : 'Dispatch Due Queue (Run Worker)'}</span>
            </button>

            {Boolean((summary?.actionNeededCount ?? 0) > 0 || (summary?.totalMessagesFailed ?? 0) > 0) && (
              <button
                type="button"
                onClick={onRetryFailed}
                disabled={retryingFailed}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white rounded-xl text-xs font-extrabold shadow-xs flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 animate-pulse"
                title="Re-queue and dispatch all failed WhatsApp messages for this seminar slot"
              >
                <RefreshCwIcon className={`w-3.5 h-3.5 ${retryingFailed ? 'animate-spin' : ''}`} />
                <span>
                  {retryingFailed
                    ? 'Retrying Failed...'
                    : `Retry Failed Dispatches (${summary?.actionNeededCount || summary?.totalMessagesFailed})`}
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenBroadcastModal}
              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
              title="Broadcast official WhatsApp template to entire audience segment"
            >
              <MessageCircleIcon className="w-3.5 h-3.5" />
              <span>Audience Broadcast</span>
            </button>

            <button
              type="button"
              onClick={onOpenSpecificBroadcastModal}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
              title="Send WhatsApp message to specific attendee phone numbers"
            >
              <UsersIcon className="w-3.5 h-3.5" />
              <span>Specific Numbers</span>
            </button>

            <button
              type="button"
              onClick={onOpenPostEventModal}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
              title="Review post-event readiness and dispatch combined memories + feedback"
            >
              <CameraIcon className="w-3.5 h-3.5" />
              <span>Post-Event Communication</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bento KPI Matrix */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* 1. Registrations */}
        <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 shadow-xs space-y-1.5">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Registrations
          </span>
          <div className="text-xl sm:text-2xl font-black text-slate-900">
            {summary?.totalRegistrations ?? 0}
          </div>
          <div className="text-[10px] text-slate-500 font-medium">
            <span className="text-emerald-700 font-extrabold">{summary?.confirmedRegistrations ?? 0} Paid</span> &bull;{' '}
            {summary?.paymentPendingRegistrations ?? 0} Pending
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden flex">
            <div
              className="bg-emerald-600 h-full"
              style={{
                width: `${
                  summary?.totalRegistrations
                    ? ((summary.confirmedRegistrations || 0) / summary.totalRegistrations) * 100
                    : 0
                }%`
              }}
            />
            <div
              className="bg-amber-500 h-full"
              style={{
                width: `${
                  summary?.totalRegistrations
                    ? ((summary.paymentPendingRegistrations || 0) / summary.totalRegistrations) * 100
                    : 0
                }%`
              }}
            />
          </div>
        </div>

        {/* 2. Messages Sent */}
        <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 shadow-xs space-y-1.5">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Total Dispatched
          </span>
          <div className="text-xl sm:text-2xl font-black text-blue-700">
            {summary?.totalMessagesSent ?? 0}
          </div>
          <div className="text-[10px] text-slate-500 font-medium">Meta accepted wamid</div>
          <div className="w-full h-1.5 bg-blue-100 rounded-full overflow-hidden">
            <div className="bg-blue-600 h-full w-full" />
          </div>
        </div>

        {/* 3. Delivered */}
        <div className="bg-white border border-emerald-200 bg-emerald-50/30 rounded-2xl sm:rounded-3xl p-4 shadow-xs space-y-1.5">
          <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider block">
            Delivered
          </span>
          <div className="text-xl sm:text-2xl font-black text-emerald-700">
            {summary?.totalMessagesDelivered ?? 0}
          </div>
          <div className="text-[10px] text-emerald-700 font-bold">
            {summary?.deliveryRate ?? 0}% Delivery Rate
          </div>
          <div className="w-full h-1.5 bg-emerald-100 rounded-full overflow-hidden">
            <div className="bg-emerald-600 h-full" style={{ width: `${summary?.deliveryRate || 0}%` }} />
          </div>
        </div>

        {/* 4. Read */}
        <div className="bg-white border border-sky-200 bg-sky-50/30 rounded-2xl sm:rounded-3xl p-4 shadow-xs space-y-1.5">
          <span className="text-[10px] font-extrabold text-sky-700 uppercase tracking-wider block">
            Read (Opened)
          </span>
          <div className="text-xl sm:text-2xl font-black text-sky-700">{summary?.totalMessagesRead ?? 0}</div>
          <div className="text-[10px] text-sky-700 font-bold">{summary?.readRate ?? 0}% of delivered</div>
          <div className="w-full h-1.5 bg-sky-100 rounded-full overflow-hidden">
            <div className="bg-sky-600 h-full" style={{ width: `${summary?.readRate || 0}%` }} />
          </div>
        </div>

        {/* 5. Failed */}
        <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 shadow-xs space-y-1.5">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Failed</span>
          <div
            className={`text-xl sm:text-2xl font-black ${
              (summary?.totalMessagesFailed ?? 0) > 0 ? 'text-rose-700' : 'text-slate-400'
            }`}
          >
            {summary?.totalMessagesFailed ?? 0}
          </div>
          <div className="text-[10px] text-slate-500 font-medium">
            {(summary?.totalMessagesFailed ?? 0) === 0 ? '0% Failure Rate' : `${summary?.failureRate}% Failure Rate`}
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="bg-rose-500 h-full" style={{ width: `${summary?.failureRate || 0}%` }} />
          </div>
        </div>

        {/* 6. Action Needed */}
        <div
          onClick={() => onHealthFilterChange(healthFilter === 'ACTION_NEEDED' ? 'ALL' : 'ACTION_NEEDED')}
          className={`border rounded-2xl sm:rounded-3xl p-4 shadow-xs space-y-1.5 cursor-pointer transition-all ${
            healthFilter === 'ACTION_NEEDED'
              ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-500/30'
              : 'bg-white border-slate-200 hover:border-rose-300'
          }`}
        >
          <span className="text-[10px] font-extrabold text-rose-700 uppercase tracking-wider block flex items-center justify-between">
            <span>Action Needed</span>
            {healthFilter === 'ACTION_NEEDED' && (
              <span className="text-[9px] bg-rose-600 text-white px-1.5 py-0.2 rounded font-bold">
                FILTER ON
              </span>
            )}
          </span>
          <div className="flex items-center justify-between">
            <div className="text-xl sm:text-2xl font-black text-rose-700">
              {summary?.actionNeededCount ?? 0}
            </div>
            {(summary?.actionNeededCount ?? 0) > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRetryFailed();
                }}
                disabled={retryingFailed}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold rounded-lg shadow-xs flex items-center gap-1 transition-all disabled:opacity-50 cursor-pointer"
                title="Re-queue and dispatch all failed messages immediately"
              >
                <RefreshCwIcon className={`w-2.5 h-2.5 ${retryingFailed ? 'animate-spin' : ''}`} />
                <span>{retryingFailed ? 'Retrying...' : 'Retry All'}</span>
              </button>
            )}
          </div>
          <div className="text-[10px] text-rose-600 font-medium">Failed dispatches</div>
          <div className="w-full h-1.5 bg-rose-100 rounded-full overflow-hidden">
            <div className="bg-rose-600 h-full w-full" />
          </div>
        </div>
      </div>

      {/* Event WhatsApp Status (5 Core Stages) */}
      <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-2">
              <ActivityIcon className="w-4 h-4 text-rose-700" />
              <span>Event WhatsApp Status</span>
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Automated milestone dispatch, delivery rate, and read funnel across the 5 core lifecycle stages.
            </p>
          </div>
          {summary?.totalMessagesScheduled ? (
            <span className="px-3 py-1 bg-amber-50 text-amber-900 border border-amber-200 rounded-full text-xs font-bold self-start sm:self-auto flex items-center gap-1">
              <ClockIcon className="w-3.5 h-3.5 text-amber-700" />
              <span>{summary.totalMessagesScheduled} pending in queue</span>
            </span>
          ) : null}
        </div>

        <div className="overflow-x-auto touch-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-50/70">
                <th className="py-2.5 px-3">Stage</th>
                <th className="py-2.5 px-2.5 text-center">Eligible</th>
                <th className="py-2.5 px-2.5 text-center">Delivered</th>
                <th className="py-2.5 px-2.5 text-center">Read</th>
                <th className="py-2.5 px-2.5 text-center">Failed</th>
                <th className="py-2.5 px-2.5 text-center">Waiting (Queued)</th>
                <th className="py-2.5 px-3">Delivery Rate</th>
                <th className="py-2.5 px-3">Read Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
              {[
                {
                  key: 'payment_pending',
                  label: 'Payment Reminder',
                  eligible: summary?.paymentPendingRegistrations ?? 0,
                  stats: dashboardData?.messageTypeStats?.['payment_pending']
                },
                {
                  key: 'payment_confirmation',
                  label: 'Payment Confirmed',
                  eligible: summary?.confirmedRegistrations ?? 0,
                  stats: (() => {
                    const pc = dashboardData?.messageTypeStats?.['payment_confirmation'];
                    const pd = dashboardData?.messageTypeStats?.['pass_delivery'];
                    const queued = (pc?.queued || 0) + (pd?.queued || 0);
                    const sent = (pc?.sent || 0) + (pd?.sent || 0);
                    const delivered = (pc?.delivered || 0) + (pd?.delivered || 0);
                    const read = (pc?.read || 0) + (pd?.read || 0);
                    const failed = (pc?.failed || 0) + (pd?.failed || 0);
                    const deliveryRate = sent > 0 ? Math.round((delivered / sent) * 100) : 0;
                    const readRate = delivered > 0 ? Math.round((read / delivered) * 100) : 0;
                    return { queued, sent, delivered, read, failed, deliveryRate, readRate };
                  })()
                },
                {
                  key: 'reminder',
                  label: '48h Pass Reminder',
                  eligible: summary?.confirmedRegistrations ?? 0,
                  stats: dashboardData?.messageTypeStats?.['reminder']
                },
                {
                  key: 'invitation',
                  label: '24h Invitation (Image Header)',
                  eligible: summary?.confirmedRegistrations ?? 0,
                  stats: dashboardData?.messageTypeStats?.['invitation']
                },
                {
                  key: 'post_event',
                  label: 'Post Event (Photos + Feedback)',
                  eligible:
                    summary?.attendedRegistrations && summary.attendedRegistrations > 0
                      ? summary.attendedRegistrations
                      : summary?.confirmedRegistrations ?? 0,
                  stats: (() => {
                    const pe = dashboardData?.messageTypeStats?.['post_event'];
                    const fr = dashboardData?.messageTypeStats?.['feedback_request'];
                    const gr = dashboardData?.messageTypeStats?.['gallery_ready'];
                    const queued = (pe?.queued || 0) + (fr?.queued || 0) + (gr?.queued || 0);
                    const sent = (pe?.sent || 0) + (fr?.sent || 0) + (gr?.sent || 0);
                    const delivered = (pe?.delivered || 0) + (fr?.delivered || 0) + (gr?.delivered || 0);
                    const read = (pe?.read || 0) + (fr?.read || 0) + (gr?.read || 0);
                    const failed = (pe?.failed || 0) + (fr?.failed || 0) + (gr?.failed || 0);
                    const deliveryRate = sent > 0 ? Math.round((delivered / sent) * 100) : 0;
                    const readRate = delivered > 0 ? Math.round((read / delivered) * 100) : 0;
                    return { queued, sent, delivered, read, failed, deliveryRate, readRate };
                  })()
                }
              ].map((row) => {
                const m = row.stats || {
                  queued: 0,
                  sent: 0,
                  delivered: 0,
                  read: 0,
                  failed: 0,
                  deliveryRate: 0,
                  readRate: 0
                };
                return (
                  <tr key={row.key} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-bold text-slate-900">{row.label}</td>
                    <td className="py-2.5 px-2.5 text-center font-mono font-bold text-slate-600">{row.eligible}</td>
                    <td className="py-2.5 px-2.5 text-center font-mono font-bold text-emerald-700">{m.delivered}</td>
                    <td className="py-2.5 px-2.5 text-center font-mono font-bold text-sky-700">{m.read}</td>
                    <td className="py-2.5 px-2.5 text-center font-mono font-bold text-rose-700">{m.failed}</td>
                    <td className="py-2.5 px-2.5 text-center">
                      {m.queued > 0 ? (
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-900 font-bold rounded text-[10px]">
                          {m.queued} queued
                        </span>
                      ) : (
                        <span className="text-slate-400 font-mono">0</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-emerald-700 w-8">{m.deliveryRate}%</span>
                        <div className="flex-1 max-w-[80px] h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="bg-emerald-600 h-full" style={{ width: `${m.deliveryRate}%` }} />
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sky-700 w-8">{m.readRate}%</span>
                        <div className="flex-1 max-w-[80px] h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="bg-sky-600 h-full" style={{ width: `${m.readRate}%` }} />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Registrations Communication Ledger */}
      <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-2">
              <UsersIcon className="w-4 h-4 text-rose-600" />
              <span>Attendee Communication Ledger</span>
            </h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Showing <strong className="text-slate-800">{registrations.length}</strong> of{' '}
              <strong className="text-slate-800">{pagination.total}</strong> registrations for{' '}
              <span className="font-extrabold text-rose-700">{selectedEventName}</span>
            </p>
          </div>

          {/* Multi Filter Toolbar */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative flex-1 sm:flex-none">
              <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search couple name, phone, EK-ID..."
                className="w-full sm:w-auto pl-8 pr-8 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-rose-500 min-w-[220px]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="Clear search"
                >
                  <XIcon className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="w-full sm:w-[140px]">
              <LuxurySelect
                value={paymentFilter}
                onChange={(val) => onPaymentFilterChange(val)}
                options={[
                  { value: 'ALL', label: 'Payment: All' },
                  { value: 'PAID', label: 'PAID Only', badge: 'PAID' },
                  { value: 'PENDING', label: 'PENDING Only', badge: 'PENDING' }
                ]}
                placeholder="Payment..."
                variant="card"
                size="sm"
              />
            </div>

            <div className="w-full sm:w-[155px]">
              <LuxurySelect
                value={healthFilter}
                onChange={(val) => onHealthFilterChange(val)}
                options={[
                  { value: 'ALL', label: 'Health: All' },
                  { value: 'HEALTHY', label: 'HEALTHY', badge: 'OK' },
                  { value: 'ACTION_NEEDED', label: 'ACTION NEEDED', badge: 'FAIL' },
                  { value: 'IN_PROGRESS', label: 'IN PROGRESS', badge: 'QUEUE' }
                ]}
                placeholder="Health..."
                variant="card"
                size="sm"
              />
            </div>
          </div>
        </div>

        {/* Desktop Table (lg and above) */}
        <div className="hidden lg:block overflow-x-auto touch-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-50/70">
                <th className="py-2.5 px-3">Couple / Inquiry</th>
                <th className="py-2.5 px-3">Phone</th>
                <th className="py-2.5 px-3">Payment</th>
                <th className="py-2.5 px-3">Pass</th>
                <th className="py-2.5 px-3">Payment Reminder</th>
                <th className="py-2.5 px-3">Payment Confirmed</th>
                <th className="py-2.5 px-3">48h Pass Reminder</th>
                <th className="py-2.5 px-3">24h Invitation</th>
                <th className="py-2.5 px-3">Post Event</th>
                <th className="py-2.5 px-3">
                  <div
                    className="flex items-center gap-1"
                    title="Health Guide: HEALTHY = all messages delivered/read; WAITING = in progress/pending; ACTION NEEDED = delivery failed or number not on WhatsApp"
                  >
                    <span>Health</span>
                    <InfoIcon className="w-3 h-3 text-slate-400 hover:text-slate-700 cursor-help" />
                  </div>
                </th>
                <th className="py-2.5 px-3 text-center">Timeline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
              {loadingRegistrations ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400 text-xs">
                    <RefreshCwIcon className="w-5 h-5 mx-auto animate-spin mb-2 text-rose-600" />
                    Loading attendee ledger...
                  </td>
                </tr>
              ) : registrations.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-400 text-xs">
                    No attendees match current filters.
                  </td>
                </tr>
              ) : (
                registrations.map((row) => (
                  <tr
                    key={row.inquiryId}
                    onClick={() => onOpenTimeline(row.inquiryId)}
                    className="hover:bg-rose-50/40 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-black flex-shrink-0">
                          {(row.coupleName || 'WG').slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <span className="font-extrabold text-slate-900 block leading-tight">{row.coupleName}</span>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="text-[10px] font-mono text-rose-700 font-bold">{row.inquiryId}</span>
                            {selectedEventId === 'all' && (row.programDate || row.programName) && (
                              <span className="text-[9px] px-1.5 py-0.2 bg-amber-50 text-amber-800 border border-amber-200/80 rounded font-semibold whitespace-nowrap">
                                {row.programDate ? formatToDDMMYYYY(row.programDate) : row.programName}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-2.5 px-3 font-mono text-slate-600">{row.maskedPhone}</td>

                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                          row.paymentStatus === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}
                      >
                        {row.paymentStatus}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 font-mono text-[10px] font-bold">
                      {row.passStatus === 'ACTIVE' ? (
                        <span className="text-emerald-700 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          ACTIVE
                        </span>
                      ) : (
                        <span className="text-slate-400">{row.passStatus}</span>
                      )}
                    </td>

                    <td className="py-2.5 px-3">
                      <PaymentReminderCell row={row} />
                    </td>
                    <td className="py-2.5 px-3">
                      <WhatsAppStatusBadge
                        status={row.messages?.paymentConfirmed?.status}
                        reasonIfMissing={row.messages?.paymentConfirmed?.reasonIfMissing}
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <WhatsAppStatusBadge
                        status={
                          (row.messages as any)?.passReminder48h?.status || row.messages?.reminder24h?.status
                        }
                        reasonIfMissing={
                          (row.messages as any)?.passReminder48h?.reasonIfMissing ||
                          row.messages?.reminder24h?.reasonIfMissing
                        }
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <WhatsAppStatusBadge
                        status={
                          (row.messages as any)?.invitation24h?.status || row.messages?.invitation48h?.status
                        }
                        reasonIfMissing={
                          (row.messages as any)?.invitation24h?.reasonIfMissing ||
                          row.messages?.invitation48h?.reasonIfMissing
                        }
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <WhatsAppStatusBadge
                        status={(row.messages as any)?.postEvent?.status || row.messages?.feedback?.status}
                        reasonIfMissing={
                          (row.messages as any)?.postEvent?.reasonIfMissing ||
                          row.messages?.feedback?.reasonIfMissing
                        }
                      />
                    </td>

                    <td className="py-2.5 px-3">
                      <HealthStatusCell row={row} />
                    </td>

                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onOpenTimeline(row.inquiryId)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
                        title="Open Timeline"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile & Tablet Card View (< lg screens) */}
        <div className="lg:hidden divide-y divide-slate-100">
          {loadingRegistrations ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              <RefreshCwIcon className="w-5 h-5 mx-auto animate-spin mb-2 text-rose-600" />
              Loading attendee ledger...
            </div>
          ) : registrations.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              No attendees match current filters.
            </div>
          ) : (
            registrations.map((row) => (
              <div
                key={row.inquiryId}
                onClick={() => onOpenTimeline(row.inquiryId)}
                className="p-3.5 space-y-2.5 hover:bg-rose-50/30 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-black flex-shrink-0">
                      {(row.coupleName || 'WG').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <span className="font-extrabold text-slate-900 text-xs block leading-tight truncate">
                        {row.coupleName}
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span className="text-[10px] font-mono text-rose-700 font-bold">{row.inquiryId}</span>
                        <span className="text-[10px] font-mono text-slate-500">{row.maskedPhone}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <HealthStatusCell row={row} />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenTimeline(row.inquiryId);
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="Open Timeline"
                    >
                      <EyeIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Badges: Payment & Pass Status */}
                <div className="flex items-center gap-2 text-[10px] font-bold">
                  <span
                    className={`px-2 py-0.5 rounded ${
                      row.paymentStatus === 'PAID'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-amber-100 text-amber-800 border border-amber-300'
                    }`}
                  >
                    {row.paymentStatus}
                  </span>
                  <span className="text-slate-500 font-mono">
                    Pass: {row.passStatus}
                  </span>
                </div>

                {/* 5 Lifecycle Message Stages Chips Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 text-[10px]">
                  <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-1.5 space-y-0.5">
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">Payment Reminder</span>
                    <PaymentReminderCell row={row} />
                  </div>
                  <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-1.5 space-y-0.5">
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">Confirmation</span>
                    <WhatsAppStatusBadge
                      status={row.messages?.paymentConfirmed?.status}
                      reasonIfMissing={row.messages?.paymentConfirmed?.reasonIfMissing}
                    />
                  </div>
                  <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-1.5 space-y-0.5">
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">48h Reminder</span>
                    <WhatsAppStatusBadge
                      status={(row.messages as any)?.passReminder48h?.status || row.messages?.reminder24h?.status}
                      reasonIfMissing={(row.messages as any)?.passReminder48h?.reasonIfMissing || row.messages?.reminder24h?.reasonIfMissing}
                    />
                  </div>
                  <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-1.5 space-y-0.5">
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">24h Invitation</span>
                    <WhatsAppStatusBadge
                      status={(row.messages as any)?.invitation24h?.status || row.messages?.invitation48h?.status}
                      reasonIfMissing={(row.messages as any)?.invitation24h?.reasonIfMissing || row.messages?.invitation48h?.reasonIfMissing}
                    />
                  </div>
                  <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-1.5 space-y-0.5 col-span-2 sm:col-span-1">
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">Post Event</span>
                    <WhatsAppStatusBadge
                      status={(row.messages as any)?.postEvent?.status || row.messages?.feedback?.status}
                      reasonIfMissing={(row.messages as any)?.postEvent?.reasonIfMissing || row.messages?.feedback?.reasonIfMissing}
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs text-slate-500 font-medium">
          <span>
            Showing {registrations.length} of {pagination.total} registrations
          </span>
          <div className="flex items-center gap-1 self-end sm:self-auto">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
              className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg disabled:opacity-40 cursor-pointer font-bold"
            >
              Previous
            </button>
            <span className="px-2 font-bold text-slate-800">
              Page {pagination.page} / {pagination.totalPages || 1}
            </span>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(pagination.page + 1)}
              className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg disabled:opacity-40 cursor-pointer font-bold"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
