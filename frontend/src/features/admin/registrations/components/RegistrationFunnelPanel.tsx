'use client';

import React from 'react';
import type { FunnelStatusKey, RegistrationFunnel } from '../../../../services/admin/dashboardApi';

interface RegistrationFunnelPanelProps {
  funnel?: RegistrationFunnel | null;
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
 * always show the same numbers.
 */
export const RegistrationFunnelPanel: React.FC<RegistrationFunnelPanelProps> = ({ funnel }) => {
  if (!funnel || funnel.total === 0) return null;

  const { status } = funnel;
  const waitingTotal = status.inquiry + status.reserved + status.unpaid;
  const paidShareOfTotal = Math.round((status.paid / funnel.total) * 100);
  const nonPaidApprovedTotal = status.freeSeat + status.vip + status.complimentary;

  return (
    <section
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5 shadow-xs"
      aria-label="Registration desk breakdown"
    >
      {/* Header + Top Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight">
            Registration desk
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Every inquiry counted once across waiting, approved seats, and rejected.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
            <span className="font-mono font-black">{status.paid}</span> paid
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 font-semibold">
            <strong className="font-mono">{funnel.approved}</strong> approved /{' '}
            <strong className="font-mono">{funnel.total}</strong> total ({paidShareOfTotal}% paid)
          </span>
        </div>
      </div>

      {/* Unified Stacked Proportion Bar */}
      <div>
        <div
          className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100 gap-px"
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
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-slate-500">
          {BAR_SEGMENTS.filter((seg) => status[seg.key] > 0).map((seg) => (
            <span key={seg.key} className="inline-flex items-center gap-1 whitespace-nowrap">
              <span className={`h-2 w-2 rounded-full ${seg.bar}`} aria-hidden="true" />
              {seg.label}: <strong className="font-mono text-slate-700">{status[seg.key]}</strong>
            </span>
          ))}
        </div>
      </div>

      {/* 3-Stage Funnel Cards: Approved Seats | Waiting / Checkout | Rejected */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* 1. Approved Seats */}
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/35 p-3.5 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 block">
                Approved seats
              </span>
              <span className="text-[11px] text-emerald-700/80 font-medium">
                Confirmed seat &amp; QR pass issued
              </span>
            </div>
            <span className="font-mono text-2xl font-black text-emerald-900 leading-none">
              {funnel.approved}
            </span>
          </div>

          <dl className="space-y-1.5 pt-2 border-t border-emerald-200/60 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-slate-700 font-semibold min-w-0">
                <span className="h-2 w-2 rounded-full bg-emerald-600 shrink-0" />
                <span className="truncate">Paid</span>
                <span className="text-[10px] text-slate-500 font-normal hidden sm:inline truncate">
                  · payment verified
                </span>
              </dt>
              <dd className="font-mono font-black text-emerald-800 shrink-0">{status.paid}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-slate-700 font-semibold min-w-0">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                <span className="truncate">Free seat</span>
                <span className="text-[10px] text-slate-500 font-normal hidden sm:inline truncate">
                  · free-seat link
                </span>
              </dt>
              <dd className="font-mono font-bold text-slate-800 shrink-0">{status.freeSeat}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-slate-700 font-semibold min-w-0">
                <span className="h-2 w-2 rounded-full bg-[#D97706] shrink-0" />
                <span className="truncate">VIP</span>
                <span className="text-[10px] text-slate-500 font-normal hidden sm:inline truncate">
                  · VIP invite pass
                </span>
              </dt>
              <dd className="font-mono font-bold text-slate-800 shrink-0">{status.vip}</dd>
            </div>
            {status.complimentary > 0 && (
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-slate-700 font-semibold min-w-0">
                  <span className="h-2 w-2 rounded-full bg-teal-400 shrink-0" />
                  <span className="truncate">Complimentary</span>
                  <span className="text-[10px] text-slate-500 font-normal hidden sm:inline truncate">
                    · ₹0 admin
                  </span>
                </dt>
                <dd className="font-mono font-bold text-slate-800 shrink-0">{status.complimentary}</dd>
              </div>
            )}
          </dl>
        </div>

        {/* 2. Waiting / In Checkout Pipeline */}
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/35 p-3.5 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 block">
                Waiting pipeline
              </span>
              <span className="text-[11px] text-amber-800/80 font-medium">
                Not yet paid or approved
              </span>
            </div>
            <span className="font-mono text-2xl font-black text-amber-900 leading-none">
              {waitingTotal}
            </span>
          </div>

          <dl className="space-y-1.5 pt-2 border-t border-amber-200/60 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-700 min-w-0">
                <div className="flex items-center gap-1.5 font-semibold">
                  <span className="h-2 w-2 rounded-full bg-sky-500 shrink-0" />
                  <span>Inquiry</span>
                </div>
                <span className="block pl-3.5 text-[10px] text-slate-500">
                  Step 1 filled, no tier picked yet
                </span>
              </dt>
              <dd className="font-mono font-black text-slate-900 shrink-0">{status.inquiry}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-700 min-w-0">
                <div className="flex items-center gap-1.5 font-semibold">
                  <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                  <span>Reserved</span>
                  {status.reserved > 0 && (
                    <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                      Live
                    </span>
                  )}
                </div>
                <span className="block pl-3.5 text-[10px] text-slate-500">
                  Payment checkout open (&lt;30 min), moves to Unpaid after 30 min
                </span>
              </dt>
              <dd className="font-mono font-black text-amber-800 shrink-0">{status.reserved}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-700 min-w-0">
                <div className="flex items-center gap-1.5 font-semibold">
                  <span className="h-2 w-2 rounded-full bg-amber-300 shrink-0" />
                  <span>Unpaid</span>
                </div>
                <span className="block pl-3.5 text-[10px] text-slate-500">
                  Left checkout or 30m hold expired
                </span>
              </dt>
              <dd className="font-mono font-black text-slate-900 shrink-0">{status.unpaid}</dd>
            </div>
          </dl>
        </div>

        {/* 3. Rejected / Cancelled + Rates */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-800 block">
                Rejected / Closed
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                Rejected, cancelled, or refunded
              </span>
            </div>
            <span className="font-mono text-2xl font-black text-rose-700 leading-none">
              {status.rejected}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80 text-xs">
            <div className="bg-white rounded-lg border border-slate-200/80 px-2.5 py-2">
              <span className="text-[10px] font-bold text-slate-500 block">Paid conversion</span>
              <span className="font-mono font-black text-sm text-emerald-700">
                {paidShareOfTotal}%
              </span>
            </div>
            <div className="bg-white rounded-lg border border-slate-200/80 px-2.5 py-2">
              <span className="text-[10px] font-bold text-slate-500 block">Non-paid seats</span>
              <span className="font-mono font-black text-sm text-slate-800">
                {nonPaidApprovedTotal}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Category (Tier) Breakdown & Source Table */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Tier: seats used AND actual paid breakdown by category */}
        {funnel.tiers.length > 0 && (
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-2.5">
              <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Seats &amp; paid by category
              </h4>
              <span className="text-[10px] font-semibold text-slate-400">
                Green = Paid · Amber = Free/VIP
              </span>
            </div>
            <ul className="space-y-2.5">
              {funnel.tiers.map((t) => {
                const cap = Number(t.capacity || 0);
                const over = cap > 0 && t.seatsUsed > cap;
                const hasPaidBreakdown = typeof t.paid === 'number';
                const paidCount = hasPaidBreakdown ? Number(t.paid || 0) : 0;
                const freeCount = Number(t.freeSeat || 0);
                const vipCount = Number(t.vip || 0);
                const compCount = Number(t.complimentary || 0);
                const nonPaidSeats = hasPaidBreakdown
                  ? Math.max(0, t.seatsUsed - paidCount)
                  : 0;
                const rejectedCount = Number(t.rejected || 0);
                const scaleMax = cap > 0 ? Math.max(cap, t.seatsUsed) : Math.max(1, t.seatsUsed);
                const paidBarPct = hasPaidBreakdown
                  ? Math.min(100, (paidCount / scaleMax) * 100)
                  : cap > 0
                    ? Math.min(100, (t.seatsUsed / cap) * 100)
                    : 0;
                const nonPaidBarPct = hasPaidBreakdown
                  ? Math.min(Math.max(0, 100 - paidBarPct), (nonPaidSeats / scaleMax) * 100)
                  : 0;
                const seatsLeft = cap > 0 ? cap - t.seatsUsed : null;

                return (
                  <li
                    key={t.zoneId}
                    className={`rounded-xl border p-3 ${
                      over ? 'border-rose-200 bg-rose-50/30' : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {t.code && (
                          <span className="font-mono text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-50 text-[#881337] border border-rose-200 shrink-0">
                            {t.code}
                          </span>
                        )}
                        <span className="font-bold text-slate-900 truncate">{t.name}</span>
                        {Number(t.price || 0) > 0 && (
                          <span className="text-[10px] font-mono font-semibold text-slate-500 shrink-0">
                            ₹{Number(t.price).toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {hasPaidBreakdown && (
                          <span className="font-mono text-[11px] font-black px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                            {paidCount} paid
                          </span>
                        )}
                        <span
                          className={`font-mono font-bold whitespace-nowrap ${
                            over ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {t.seatsUsed} / {cap || '—'}
                        </span>
                      </div>
                    </div>

                    {/* Dual-Segment Bar: Actual Paid (emerald) + Free/VIP/Comp (amber) */}
                    <div className="mt-2 flex h-2 w-full rounded-full bg-slate-200/80 overflow-hidden gap-px">
                      <div
                        className={`h-full ${hasPaidBreakdown ? 'bg-emerald-600' : over ? 'bg-rose-600' : 'bg-[#BE123C]'}`}
                        style={{ width: `${paidBarPct}%` }}
                        title={hasPaidBreakdown ? `Paid: ${paidCount}` : `Seats used: ${t.seatsUsed}`}
                      />
                      {nonPaidBarPct > 0 && (
                        <div
                          className="h-full bg-[#D97706]"
                          style={{ width: `${nonPaidBarPct}%` }}
                          title={`Free seat / VIP / Comp: ${nonPaidSeats}`}
                        />
                      )}
                    </div>

                    {/* Per-Category Paid, Free, VIP, Comp, Reserved, Unpaid, Left */}
                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600">
                      {hasPaidBreakdown && (
                        <span className="font-bold text-emerald-800">
                          <span className="font-mono">{paidCount}</span> paid
                        </span>
                      )}
                      {freeCount > 0 && (
                        <span className="text-emerald-700 font-semibold">
                          <span className="font-mono">{freeCount}</span> free seat
                        </span>
                      )}
                      {vipCount > 0 && (
                        <span className="text-amber-800 font-semibold">
                          <span className="font-mono">{vipCount}</span> VIP
                        </span>
                      )}
                      {compCount > 0 && (
                        <span className="text-teal-700 font-semibold">
                          <span className="font-mono">{compCount}</span> comp
                        </span>
                      )}
                      {t.reserved > 0 && (
                        <span className="text-amber-700 font-semibold">
                          <span className="font-mono">{t.reserved}</span> reserved
                        </span>
                      )}
                      {t.unpaid > 0 && (
                        <span className="text-slate-600">
                          <span className="font-mono">{t.unpaid}</span> unpaid
                        </span>
                      )}
                      {rejectedCount > 0 && (
                        <span className="text-rose-700">
                          <span className="font-mono">{rejectedCount}</span> rejected
                        </span>
                      )}
                      {seatsLeft !== null && (
                        <span
                          className={`ml-auto font-mono font-bold ${
                            over ? 'text-rose-700' : seatsLeft === 0 ? 'text-slate-500' : 'text-sky-700'
                          }`}
                        >
                          {over
                            ? `over by ${Math.abs(seatsLeft)}`
                            : seatsLeft === 0
                              ? 'full'
                              : `${seatsLeft} left`}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Source Table */}
        <div className={funnel.tiers.length === 0 ? 'lg:col-span-2' : ''}>
          <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2.5">
            By source
          </h4>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-left text-slate-500">
                  <th className="py-2 px-3 font-bold whitespace-nowrap">Source</th>
                  <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">Total</th>
                  <th className="py-2 px-2.5 font-bold text-right text-emerald-700 whitespace-nowrap">Paid</th>
                  <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">Approved</th>
                  <th className="py-2 px-2.5 font-bold text-right whitespace-nowrap">Waiting</th>
                  <th className="py-2 px-3 font-bold text-right whitespace-nowrap">Rejected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {funnel.sources.map((s) => (
                  <tr key={s.key} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-semibold text-slate-800 whitespace-nowrap">{s.label}</td>
                    <td className="py-2 px-2.5 text-right font-mono text-slate-900">{s.total}</td>
                    <td className="py-2 px-2.5 text-right font-mono font-bold text-emerald-700">{s.paid}</td>
                    <td className="py-2 px-2.5 text-right font-mono font-semibold text-slate-800">{s.approved}</td>
                    <td className="py-2 px-2.5 text-right font-mono text-amber-700 whitespace-nowrap">
                      {waitingOf(s)}
                      {s.reserved > 0 && (
                        <span className="ml-1 text-[10px] font-bold text-amber-800">({s.reserved} res)</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-rose-700">{s.rejected}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
