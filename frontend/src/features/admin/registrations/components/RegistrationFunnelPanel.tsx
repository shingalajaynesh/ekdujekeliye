'use client';

import React from 'react';
import type { FunnelStatusKey, RegistrationFunnel } from '../../../../services/admin/dashboardApi';

export interface RegistrationFunnelDrillDown {
  status?: string;
  payment?: string;
  attendance?: string;
  photo?: string;
  tier?: string;
  entryType?: 'all' | 'regular' | 'vip' | 'team100';
}

interface RegistrationFunnelPanelProps {
  funnel?: RegistrationFunnel | null;
  variant?: 'overview' | 'drawer';
  isSuperAdmin?: boolean;
  onDrillDown?: (filters: RegistrationFunnelDrillDown) => void;
}

const BAR_SEGMENTS: Array<{ key: FunnelStatusKey; label: string; bar: string }> = [
  { key: 'paid', label: 'Paid', bar: 'bg-emerald-600' },
  { key: 'freeSeat', label: 'Free seat', bar: 'bg-emerald-400' },
  { key: 'vip', label: 'VIP', bar: 'bg-[#D97706]' },
  { key: 'complimentary', label: 'Comp', bar: 'bg-teal-400' },
  { key: 'reserved', label: 'Reserved (<30m)', bar: 'bg-amber-500' },
  { key: 'unpaid', label: 'Unpaid', bar: 'bg-amber-300' },
  { key: 'inquiry', label: 'Inquiry', bar: 'bg-sky-500' },
  { key: 'rejected', label: 'Rejected', bar: 'bg-rose-500' }
];

const waitingOf = (row: Record<FunnelStatusKey, number>) => row.inquiry + row.reserved + row.unpaid;

/**
 * Registration Desk breakdown. Reads the backend funnel only, so Overview and Registrations
 * always show the same numbers. Supports Bento overview embedding (`variant="overview"`)
 * and compact drawer summary (`variant="drawer"`).
 */
export const RegistrationFunnelPanel: React.FC<RegistrationFunnelPanelProps> = ({
  funnel,
  variant = 'drawer',
  isSuperAdmin = false,
  onDrillDown
}) => {
  if (!funnel || funnel.total === 0) return null;

  const { status } = funnel;
  const waitingTotal = funnel.waiting ?? status.inquiry + status.reserved + status.unpaid;
  const paidShareOfTotal = Math.round((status.paid / funnel.total) * 100);
  const nonPaidApprovedTotal = status.freeSeat + status.vip + status.complimentary;
  const showTierRows = variant === 'drawer' && funnel.tiers.length > 0;
  const roleBadge = isSuperAdmin
    ? 'bg-purple-50 text-purple-800 border-purple-200'
    : 'bg-rose-50 text-[#881337] border-rose-200';

  const rowActionCls = onDrillDown
    ? 'w-full text-left flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 -mx-1.5 hover:bg-white/80 active:scale-[0.99] transition-all cursor-pointer group'
    : 'flex items-center justify-between gap-2 py-0.5';

  return (
    <section
      className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs"
      aria-label="Registration desk funnel and source breakdown"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border ${roleBadge}`}>
              Funnel &amp; Channels
            </span>
            <span className="text-xs font-semibold text-stone-500">
              {funnel.total} registrations accounted 1:1
            </span>
          </div>
          <h3 className="text-base font-extrabold text-stone-900 tracking-tight mt-1">
            Registration Pipeline &amp; Acquisition Sources
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
            <span className="font-mono font-black">{status.paid}</span> paid ({paidShareOfTotal}%)
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 font-bold">
            <span className="font-mono font-black">{waitingTotal}</span> waiting
            {status.reserved > 0 && <span className="text-[10px] font-black">· {status.reserved} live hold</span>}
          </span>
        </div>
      </div>

      {/* Unified Stacked Proportion Bar + Legend */}
      <div>
        <div
          className="flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100 gap-px"
          role="img"
          aria-label={`Paid ${status.paid}, Non-paid approved ${nonPaidApprovedTotal}, Waiting ${waitingTotal}, Rejected ${status.rejected}`}
        >
          {BAR_SEGMENTS.map((seg) =>
            status[seg.key] > 0 ? (
              <div
                key={seg.key}
                className={seg.bar}
                style={{ width: `${(status[seg.key] / funnel.total) * 100}%` }}
                title={`${seg.label}: ${status[seg.key]}`}
              />
            ) : null
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-stone-500">
          {BAR_SEGMENTS.filter((seg) => status[seg.key] > 0).map((seg) => (
            <span key={seg.key} className="inline-flex items-center gap-1 whitespace-nowrap">
              <span className={`h-2 w-2 rounded-full ${seg.bar}`} aria-hidden="true" />
              {seg.label}: <strong className="font-mono text-stone-800">{status[seg.key]}</strong>
            </span>
          ))}
        </div>
      </div>

      {/* 3-Stage Interactive Cards: Approved | Waiting | Rejected */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* 1. Approved Seats */}
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/35 p-3.5 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 block">
                Approved Seats
              </span>
              <span className="text-[11px] text-emerald-700/80 font-medium">
                Pass issued · counts to capacity
              </span>
            </div>
            <span className="font-mono text-2xl font-black text-emerald-900 leading-none">
              {funnel.approved}
            </span>
          </div>

          <div className="space-y-1 pt-2 border-t border-emerald-200/60 text-xs">
            <button
              type="button"
              disabled={!onDrillDown}
              onClick={() => onDrillDown?.({ status: 'approved', payment: 'paid' })}
              className={rowActionCls}
            >
              <span className="flex items-center gap-1.5 text-stone-700 font-semibold min-w-0">
                <span className="h-2 w-2 rounded-full bg-emerald-600 shrink-0" />
                <span className="truncate">Paid</span>
                <span className="text-[10px] text-stone-500 font-normal hidden xl:inline">· verified</span>
              </span>
              <span className="font-mono font-black text-emerald-800 shrink-0">{status.paid}</span>
            </button>

            <div className="flex items-center justify-between gap-2 py-0.5">
              <span className="flex items-center gap-1.5 text-stone-700 font-semibold min-w-0">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                <span className="truncate">Free seat</span>
              </span>
              <span className="font-mono font-bold text-stone-800 shrink-0">{status.freeSeat}</span>
            </div>

            <button
              type="button"
              disabled={!onDrillDown}
              onClick={() => onDrillDown?.({ entryType: 'vip', status: 'approved' })}
              className={rowActionCls}
            >
              <span className="flex items-center gap-1.5 text-stone-700 font-semibold min-w-0">
                <span className="h-2 w-2 rounded-full bg-[#D97706] shrink-0" />
                <span className="truncate">VIP</span>
              </span>
              <span className="font-mono font-bold text-stone-800 shrink-0">{status.vip}</span>
            </button>

            {status.complimentary > 0 && (
              <div className="flex items-center justify-between gap-2 py-0.5">
                <span className="flex items-center gap-1.5 text-stone-700 font-semibold min-w-0">
                  <span className="h-2 w-2 rounded-full bg-teal-400 shrink-0" />
                  <span className="truncate">Complimentary</span>
                </span>
                <span className="font-mono font-bold text-stone-800 shrink-0">{status.complimentary}</span>
              </div>
            )}
          </div>
        </div>

        {/* 2. Waiting Pipeline */}
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/35 p-3.5 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 block">
                Waiting Pipeline
              </span>
              <span className="text-[11px] text-amber-800/80 font-medium">
                Not yet paid or approved
              </span>
            </div>
            <span className="font-mono text-2xl font-black text-amber-900 leading-none">
              {waitingTotal}
            </span>
          </div>

          <div className="space-y-1 pt-2 border-t border-amber-200/60 text-xs">
            <button
              type="button"
              disabled={!onDrillDown}
              onClick={() => onDrillDown?.({ status: 'inquiry' })}
              className={rowActionCls}
            >
              <span className="text-stone-700 min-w-0">
                <span className="flex items-center gap-1.5 font-semibold">
                  <span className="h-2 w-2 rounded-full bg-sky-500 shrink-0" />
                  <span>Inquiry</span>
                </span>
                <span className="block pl-3.5 text-[10px] text-stone-500">Step 1 filled, no tier</span>
              </span>
              <span className="font-mono font-black text-stone-900 shrink-0">{status.inquiry}</span>
            </button>

            <button
              type="button"
              disabled={!onDrillDown}
              onClick={() => onDrillDown?.({ status: 'pending', payment: 'pending' })}
              className={rowActionCls}
            >
              <span className="text-stone-700 min-w-0">
                <span className="flex items-center gap-1.5 font-semibold">
                  <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                  <span>Reserved</span>
                  {status.reserved > 0 && (
                    <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                      Live
                    </span>
                  )}
                </span>
                <span className="block pl-3.5 text-[10px] text-stone-500">
                  Checkout open (&lt;30m hold)
                </span>
              </span>
              <span className="font-mono font-black text-amber-800 shrink-0">{status.reserved}</span>
            </button>

            <button
              type="button"
              disabled={!onDrillDown}
              onClick={() => onDrillDown?.({ status: 'pending', payment: 'pending' })}
              className={rowActionCls}
            >
              <span className="text-stone-700 min-w-0">
                <span className="flex items-center gap-1.5 font-semibold">
                  <span className="h-2 w-2 rounded-full bg-amber-300 shrink-0" />
                  <span>Unpaid</span>
                </span>
                <span className="block pl-3.5 text-[10px] text-stone-500">Left checkout / expired</span>
              </span>
              <span className="font-mono font-black text-stone-900 shrink-0">{status.unpaid}</span>
            </button>
          </div>
        </div>

        {/* 3. Rejected / Cancelled + Efficiency */}
        <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 flex flex-col justify-between gap-2.5">
          <button
            type="button"
            disabled={!onDrillDown}
            onClick={() => onDrillDown?.({ status: 'rejected' })}
            className="flex items-baseline justify-between gap-2 text-left cursor-pointer disabled:cursor-default"
          >
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-800 block">
                Rejected / Closed
              </span>
              <span className="text-[11px] text-stone-500 font-medium">
                Declined, cancelled, refunded
              </span>
            </div>
            <span className="font-mono text-2xl font-black text-rose-700 leading-none">
              {status.rejected}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-200/80 text-xs">
            <div className="bg-white rounded-lg border border-stone-200/80 px-2.5 py-2">
              <span className="text-[10px] font-bold text-stone-500 block">Paid Ratio</span>
              <span className="font-mono font-black text-sm text-emerald-700">{paidShareOfTotal}%</span>
            </div>
            <div className="bg-white rounded-lg border border-stone-200/80 px-2.5 py-2">
              <span className="text-[10px] font-bold text-stone-500 block">Non-Paid Seats</span>
              <span className="font-mono font-black text-sm text-stone-800">{nonPaidApprovedTotal}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Acquisition Sources: Responsive Mobile Cards (< md) + Dense Desktop Table (md+) */}
      <div className={showTierRows ? 'grid gap-4 lg:grid-cols-2' : ''}>
        <div>
          <div className="flex items-baseline justify-between gap-2 mb-2">
            <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-stone-500">
              Acquisition by source
            </h4>
            <span className="text-[10px] font-semibold text-stone-400">
              First-match attribution · {funnel.sources.length} {funnel.sources.length === 1 ? 'channel' : 'channels'}
            </span>
          </div>

          {/* Mobile Source Cards (< md) — zero squished tables on 320px/360px phones */}
          <div className="md:hidden space-y-2">
            {funnel.sources.map((s) => {
              const waiting = s.waiting ?? waitingOf(s);
              const paidPct = s.total > 0 ? Math.round((s.paid / s.total) * 100) : 0;
              return (
                <div key={`mob-src-${s.key}`} className="rounded-xl border border-stone-200 bg-stone-50/50 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-stone-900">{s.label}</span>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="font-mono font-black px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {s.paid} paid ({paidPct}%)
                      </span>
                      <span className="font-mono font-bold text-stone-600">{s.total} total</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                    <div className="bg-white rounded-lg border border-stone-200 py-1">
                      <span className="text-stone-400 block">Approved</span>
                      <span className="font-mono font-bold text-stone-900">{s.approved}</span>
                    </div>
                    <div className="bg-white rounded-lg border border-stone-200 py-1">
                      <span className="text-stone-400 block">Waiting</span>
                      <span className="font-mono font-bold text-amber-800">
                        {waiting}
                        {s.reserved > 0 ? ` (${s.reserved}r)` : ''}
                      </span>
                    </div>
                    <div className="bg-white rounded-lg border border-stone-200 py-1">
                      <span className="text-stone-400 block">Gate In</span>
                      <span className="font-mono font-bold text-[#15803d]">{s.present ?? 0}</span>
                    </div>
                    <div className="bg-white rounded-lg border border-stone-200 py-1">
                      <span className="text-stone-400 block">Rejected</span>
                      <span className="font-mono font-bold text-rose-700">{s.rejected}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Source Table (md+) */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-stone-200">
            <table className="w-full text-xs">
              <thead className="bg-stone-50 border-b border-stone-200">
                <tr className="text-left text-stone-500 uppercase text-[10px] tracking-wider">
                  <th className="py-2 px-3 font-extrabold whitespace-nowrap">Source</th>
                  <th className="py-2 px-2.5 font-extrabold text-right whitespace-nowrap">Total</th>
                  <th className="py-2 px-2.5 font-extrabold text-right text-emerald-700 whitespace-nowrap">Paid</th>
                  <th className="py-2 px-2.5 font-extrabold text-right whitespace-nowrap">Approved</th>
                  <th className="py-2 px-2.5 font-extrabold text-right whitespace-nowrap">Waiting</th>
                  <th className="py-2 px-2.5 font-extrabold text-right text-[#15803d] whitespace-nowrap">Gate In</th>
                  <th className="py-2 px-2.5 font-extrabold text-right whitespace-nowrap">Rejected</th>
                  <th className="py-2 px-3 font-extrabold text-right whitespace-nowrap">Paid %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {funnel.sources.map((s) => {
                  const waiting = s.waiting ?? waitingOf(s);
                  const paidPct = s.total > 0 ? Math.round((s.paid / s.total) * 100) : 0;
                  return (
                    <tr key={s.key} className="hover:bg-stone-50/80">
                      <td className="py-2 px-3 font-bold text-stone-800 whitespace-nowrap">{s.label}</td>
                      <td className="py-2 px-2.5 text-right font-mono text-stone-900">{s.total}</td>
                      <td className="py-2 px-2.5 text-right font-mono font-black text-emerald-700">{s.paid}</td>
                      <td className="py-2 px-2.5 text-right font-mono font-semibold text-stone-800">{s.approved}</td>
                      <td className="py-2 px-2.5 text-right font-mono text-amber-800 whitespace-nowrap">
                        {waiting}
                        {s.reserved > 0 && (
                          <span className="ml-1 text-[10px] font-bold text-amber-700">({s.reserved} res)</span>
                        )}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-bold text-[#15803d]">
                        {s.present ?? 0}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono text-rose-700">{s.rejected}</td>
                      <td className="py-2 px-3 text-right font-mono font-extrabold text-stone-900">{paidPct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Optional compact tier breakdown ONLY when opened inside Registrations drawer */}
        {showTierRows && (
          <div>
            <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-stone-500 mb-2">
              Paid &amp; seats by category
            </h4>
            <ul className="space-y-2">
              {funnel.tiers.map((t) => {
                const cap = Number(t.capacity || 0);
                const over = cap > 0 && t.seatsUsed > cap;
                const paidCount = Number(t.paid ?? 0);
                const freeCount = Number(t.freeSeat || 0);
                const vipCount = Number(t.vip || 0);
                return (
                  <li key={t.zoneId} className="rounded-xl border border-stone-200 bg-stone-50/50 p-2.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-stone-900 truncate">
                        {t.code && <span className="font-mono text-[#881337] mr-1.5">{t.code}</span>}
                        {t.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-[11px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          {paidCount} paid
                        </span>
                        <span className={`font-mono font-bold ${over ? 'text-rose-700' : 'text-stone-800'}`}>
                          {t.seatsUsed}/{cap || '—'}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px] text-stone-600">
                      {freeCount > 0 && <span>{freeCount} free</span>}
                      {vipCount > 0 && <span>{vipCount} VIP</span>}
                      {t.reserved > 0 && <span className="text-amber-700 font-bold">{t.reserved} reserved</span>}
                      {t.unpaid > 0 && <span>{t.unpaid} unpaid</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};
