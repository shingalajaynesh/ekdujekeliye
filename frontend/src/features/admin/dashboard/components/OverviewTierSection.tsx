'use client';

import React from 'react';
import { RegistrationFunnelTier, TierStat } from '../../../../services/admin/dashboardApi';

/** Unified Category Intelligence: merges capacity/attendance tierStats with paid/free/vip/reserved funnel splits. */
export interface OverviewTierSectionProps {
  roleAccentPill: string;
  safeTierStats: TierStat[];
  funnelTiers?: RegistrationFunnelTier[];
  compactSummaryOnly?: boolean;
  onDrillDownTier?: (tierId: string) => void;
}

interface MergedCategoryRow {
  id: string;
  name: string;
  code: string;
  price: number;
  capacity: number;
  total: number;
  approved: number;
  paid: number | null;
  freeSeat: number;
  vip: number;
  complimentary: number;
  reserved: number;
  unpaid: number;
  pending: number;
  rejected: number;
  present: number;
  missingPhoto: number;
  fillPercentage: number;
  attendanceRate: number;
  isHighestDemand: boolean;
}

function normalizeZoneKey(v?: string): string {
  return String(v || '')
    .replace(/\s*\([^)]*\)/g, '')
    .trim()
    .toLowerCase();
}

export const OverviewTierSection: React.FC<OverviewTierSectionProps> = ({
  roleAccentPill,
  safeTierStats,
  funnelTiers = [],
  compactSummaryOnly = false,
  onDrillDownTier
}) => {
  const [viewMode, setViewMode] = React.useState<'cards' | 'matrix'>('cards');

  const mergedRows = React.useMemo<MergedCategoryRow[]>(() => {
    const matchedFunnelKeys = new Set<string>();
    const findFunnelMatch = (tier: TierStat): RegistrationFunnelTier | undefined => {
      const idLower = String(tier.id || '').toLowerCase();
      const nameNorm = normalizeZoneKey(tier.name);
      return funnelTiers.find((ft) => {
        if (ft.zoneId && ft.zoneId.toLowerCase() === idLower) return true;
        return nameNorm && normalizeZoneKey(ft.name) === nameNorm;
      });
    };

    const rows: MergedCategoryRow[] = safeTierStats.map((tier) => {
      const ft = findFunnelMatch(tier);
      if (ft?.zoneId) matchedFunnelKeys.add(ft.zoneId.toLowerCase());
      const cap = Number(tier.capacity || ft?.capacity || 0);
      const approved = ft ? ft.seatsUsed : tier.approved || 0;
      const present = ft?.present ?? tier.present ?? 0;
      const fillPct = cap > 0 ? Math.min(100, Math.round((approved / cap) * 100)) : tier.fillPercentage || 0;
      const attRate = approved > 0 ? parseFloat(((present / approved) * 100).toFixed(1)) : 0;

      return {
        id: tier.id || ft?.zoneId || tier.name,
        name: tier.name || ft?.name || 'Tier',
        code: ft?.code || '',
        price: Number(tier.price || ft?.price || 0),
        capacity: cap,
        total: ft?.total ?? tier.total ?? 0,
        approved,
        paid: typeof ft?.paid === 'number' ? ft.paid : null,
        freeSeat: Number(ft?.freeSeat || 0),
        vip: Number(ft?.vip || 0),
        complimentary: Number(ft?.complimentary || 0),
        reserved: Number(ft?.reserved || 0),
        unpaid: Number(ft?.unpaid || 0),
        pending: tier.pending || (Number(ft?.reserved || 0) + Number(ft?.unpaid || 0)),
        rejected: Number(ft?.rejected ?? tier.rejected ?? 0),
        present,
        missingPhoto: Number(ft?.missingPhoto || 0),
        fillPercentage: fillPct,
        attendanceRate: attRate,
        isHighestDemand: Boolean(tier.isHighestDemand)
      };
    });

    // Include any funnel tier not already represented in safeTierStats (e.g., all-events or unassigned zone seats)
    for (const ft of funnelTiers) {
      if (matchedFunnelKeys.has(String(ft.zoneId || '').toLowerCase())) continue;
      if (ft.zoneId === 'unassigned' && ft.seatsUsed + ft.reserved + ft.unpaid === 0) continue;
      const cap = Number(ft.capacity || 0);
      const approved = ft.seatsUsed || 0;
      const present = Number(ft.present || 0);
      rows.push({
        id: ft.zoneId,
        name: ft.name,
        code: ft.code || '',
        price: Number(ft.price || 0),
        capacity: cap,
        total: Number(ft.total || approved + ft.reserved + ft.unpaid),
        approved,
        paid: typeof ft.paid === 'number' ? ft.paid : null,
        freeSeat: Number(ft.freeSeat || 0),
        vip: Number(ft.vip || 0),
        complimentary: Number(ft.complimentary || 0),
        reserved: Number(ft.reserved || 0),
        unpaid: Number(ft.unpaid || 0),
        pending: Number(ft.reserved || 0) + Number(ft.unpaid || 0),
        rejected: Number(ft.rejected || 0),
        present,
        missingPhoto: Number(ft.missingPhoto || 0),
        fillPercentage: cap > 0 ? Math.min(100, Math.round((approved / cap) * 100)) : 0,
        attendanceRate: approved > 0 ? parseFloat(((present / approved) * 100).toFixed(1)) : 0,
        isHighestDemand: false
      });
    }

    return rows;
  }, [safeTierStats, funnelTiers]);

  if (mergedRows.length === 0) return null;

  const hasAnyPaidSplit = mergedRows.some((r) => r.paid !== null);
  const sumPaid = mergedRows.reduce((s, r) => s + (r.paid ?? 0), 0);
  const sumApproved = mergedRows.reduce((s, r) => s + r.approved, 0);
  const sumPresent = mergedRows.reduce((s, r) => s + r.present, 0);

  return (
    <section
      className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4"
      aria-label="Category seat and paid breakdown"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border ${roleAccentPill}`}>
              Category Matrix
            </span>
            <span className="text-xs font-semibold text-stone-500">
              {mergedRows.length} {mergedRows.length === 1 ? 'category' : 'categories'}
            </span>
            {hasAnyPaidSplit && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono">
                {sumPaid} Paid / {sumApproved} Seats
              </span>
            )}
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 border border-stone-200 font-mono">
              {sumPresent} Gate In
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-stone-900 tracking-tight mt-1">
            Seats, Actual Paid &amp; Gate Attendance by Category
          </h2>
        </div>

        {/* Desktop Cards vs Matrix Toggle (mobile stays optimized card grid) */}
        {!compactSummaryOnly && (
          <div className="hidden md:flex items-center gap-2">
            <div className="flex items-center bg-stone-100 p-0.5 rounded-xl border border-stone-200">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer ${
                  viewMode === 'cards' ? 'bg-white text-stone-900 font-extrabold shadow-2xs' : 'text-stone-500 font-bold hover:text-stone-900'
                }`}
              >
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('matrix')}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all cursor-pointer ${
                  viewMode === 'matrix' ? 'bg-white text-stone-900 font-extrabold shadow-2xs' : 'text-stone-500 font-bold hover:text-stone-900'
                }`}
              >
                Matrix Table
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bar Color Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold text-stone-600">
        {hasAnyPaidSplit ? (
          <>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" /> Actual Paid
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706]" /> Free Seat / VIP / Comp
            </span>
          </>
        ) : (
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#BE123C]" /> Approved Seats
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-stone-200 border border-stone-300" /> Remaining Capacity
        </span>
      </div>

      {/* Cards Grid (Always on < md; default on Desktop) */}
      <div
        className={`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 ${
          !compactSummaryOnly && viewMode === 'matrix' ? 'md:hidden' : ''
        }`}
      >
        {mergedRows.map((row) => {
          const cap = row.capacity;
          const over = cap > 0 && row.approved > cap;
          const hasPaid = row.paid !== null;
          const paidVal = row.paid ?? 0;
          const nonPaidVal = hasPaid ? Math.max(0, row.approved - paidVal) : 0;
          const scale = cap > 0 ? Math.max(cap, row.approved) : Math.max(1, row.approved);
          const paidPctBar = hasPaid
            ? Math.min(100, (paidVal / scale) * 100)
            : cap > 0
              ? Math.min(100, (row.approved / cap) * 100)
              : 0;
          const nonPaidPctBar = hasPaid
            ? Math.min(Math.max(0, 100 - paidPctBar), (nonPaidVal / scale) * 100)
            : 0;
          const remaining = cap > 0 ? cap - row.approved : null;
          const waitingTotal = row.reserved + row.unpaid || row.pending;

          return (
            <div
              key={row.id}
              className={`rounded-xl border p-3.5 sm:p-4 transition-all flex flex-col justify-between gap-3 ${
                over
                  ? 'bg-rose-50/40 border-rose-200'
                  : row.isHighestDemand
                    ? 'bg-amber-50/40 border-amber-300/90'
                    : 'bg-stone-50/60 border-stone-200 hover:border-stone-300'
              }`}
            >
              {/* Top Row */}
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {row.code && (
                        <span className="font-mono text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-50 text-[#881337] border border-rose-200 shrink-0">
                          {row.code}
                        </span>
                      )}
                      <span className="font-extrabold text-stone-900 text-sm sm:text-base truncate">
                        {row.name}
                      </span>
                      {row.isHighestDemand && (
                        <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                          Top Demand
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-semibold text-stone-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                      <span>{row.price > 0 ? `₹${row.price.toLocaleString('en-IN')}` : 'Standard'}</span>
                      <span>·</span>
                      <span>{row.total} inquiries</span>
                      {cap > 0 && (
                        <>
                          <span>·</span>
                          <span className={over ? 'text-rose-700 font-bold' : ''}>
                            {row.fillPercentage}% full
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    {hasPaid && (
                      <span className="inline-block font-mono text-[11px] font-black px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                        {paidVal} paid
                      </span>
                    )}
                    <div className={`font-mono text-sm font-black mt-0.5 ${over ? 'text-rose-700' : 'text-stone-900'}`}>
                      {row.approved}
                      <span className="text-xs font-semibold text-stone-500"> / {cap || '—'}</span>
                    </div>
                  </div>
                </div>

                {/* Dual-Segment Bar */}
                <div className="w-full bg-stone-200/80 rounded-full h-2.5 flex overflow-hidden gap-px">
                  <div
                    className={`h-full transition-all ${hasPaid ? 'bg-emerald-600' : over ? 'bg-rose-600' : 'bg-[#BE123C]'}`}
                    style={{ width: `${paidPctBar}%` }}
                  />
                  {nonPaidPctBar > 0 && (
                    <div
                      className="h-full bg-[#D97706] transition-all"
                      style={{ width: `${nonPaidPctBar}%` }}
                    />
                  )}
                </div>
              </div>

              {/* Micro Breakdown Grid */}
              {!compactSummaryOnly && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center pt-1">
                  <div className="bg-white rounded-lg p-1.5 border border-stone-200/90">
                    <span className="text-[10px] font-bold text-stone-500 block">Actual Paid</span>
                    <span className="font-mono text-xs font-black text-emerald-700 block">
                      {hasPaid ? paidVal : row.approved}
                    </span>
                  </div>
                  <div className="bg-white rounded-lg p-1.5 border border-stone-200/90">
                    <span className="text-[10px] font-bold text-stone-500 block">Free / VIP</span>
                    <span className="font-mono text-xs font-black text-amber-800 block">
                      {hasPaid ? nonPaidVal : 0}
                    </span>
                    {hasPaid && (row.freeSeat > 0 || row.vip > 0 || row.complimentary > 0) && (
                      <span className="text-[9px] text-stone-500 block truncate">
                        {row.freeSeat > 0 ? `${row.freeSeat}F ` : ''}
                        {row.vip > 0 ? `${row.vip}V ` : ''}
                        {row.complimentary > 0 ? `${row.complimentary}C` : ''}
                      </span>
                    )}
                  </div>
                  <div className="bg-white rounded-lg p-1.5 border border-stone-200/90">
                    <span className="text-[10px] font-bold text-stone-500 block">Waiting</span>
                    <span className="font-mono text-xs font-black text-stone-800 block">{waitingTotal}</span>
                    {row.reserved > 0 && (
                      <span className="text-[9px] font-bold text-amber-700 block">{row.reserved} reserved</span>
                    )}
                  </div>
                  <div className="bg-white rounded-lg p-1.5 border border-stone-200/90">
                    <span className="text-[10px] font-bold text-stone-500 block">Gate In</span>
                    <span className="font-mono text-xs font-black text-[#15803d] block">
                      {row.present} <span className="text-[9px] font-semibold">({row.attendanceRate}%)</span>
                    </span>
                  </div>
                </div>
              )}

              {/* Footer Action & Operational Alerts */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/70 text-[11px]">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-stone-600 font-semibold">
                  {remaining !== null && (
                    <span className={over ? 'text-rose-700 font-bold' : remaining === 0 ? 'text-stone-500' : 'text-sky-700 font-bold'}>
                      {over ? `Over by ${Math.abs(remaining)}` : remaining === 0 ? 'Full' : `${remaining} seats left`}
                    </span>
                  )}
                  {row.rejected > 0 && <span className="text-rose-700">{row.rejected} rejected</span>}
                  {row.missingPhoto > 0 && (
                    <span className="text-[#9F1239] font-bold">{row.missingPhoto} missing photo</span>
                  )}
                </div>

                {onDrillDownTier && !compactSummaryOnly && row.id !== 'general' && row.id !== 'unassigned' && (
                  <button
                    type="button"
                    onClick={() => onDrillDownTier(row.id)}
                    className="text-[11px] font-extrabold text-[#881337] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Filter tier →
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Matrix View (md+, only when switched to 'matrix') */}
      {!compactSummaryOnly && viewMode === 'matrix' && (
        <div className="hidden md:block overflow-x-auto border border-stone-200 rounded-xl">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="bg-stone-100 text-stone-700 font-extrabold uppercase text-[10px] tracking-wider border-b border-stone-200">
              <tr>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Category / Tier</th>
                <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Price</th>
                <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Demand</th>
                <th className="py-2.5 px-2.5 text-right text-emerald-700 whitespace-nowrap">Paid</th>
                <th className="py-2.5 px-2.5 text-right text-amber-800 whitespace-nowrap">Free / VIP</th>
                <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Seats / Cap</th>
                <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Waiting (Res)</th>
                <th className="py-2.5 px-2.5 text-right text-[#15803d] whitespace-nowrap">Gate In</th>
                <th className="py-2.5 px-2.5 text-right text-rose-700 whitespace-nowrap">No Photo</th>
                <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Left</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 font-medium text-stone-700">
              {mergedRows.map((row) => {
                const cap = row.capacity;
                const remaining = cap > 0 ? cap - row.approved : null;
                const over = remaining !== null && remaining < 0;
                const hasPaid = row.paid !== null;
                const nonPaidVal = hasPaid ? Math.max(0, row.approved - (row.paid ?? 0)) : 0;
                const waitingTotal = row.reserved + row.unpaid || row.pending;

                return (
                  <tr
                    key={`mtx-${row.id}`}
                    onClick={() => onDrillDownTier && row.id !== 'general' && row.id !== 'unassigned' && onDrillDownTier(row.id)}
                    className={`transition-colors ${onDrillDownTier && row.id !== 'general' && row.id !== 'unassigned' ? 'hover:bg-stone-50 cursor-pointer' : 'hover:bg-stone-50/70'}`}
                  >
                    <td className="py-2.5 px-3.5 font-bold text-stone-900 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {row.code && (
                          <span className="font-mono text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-50 text-[#881337] border border-rose-200">
                            {row.code}
                          </span>
                        )}
                        <span>{row.name}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono text-stone-600 whitespace-nowrap">
                      {row.price > 0 ? `₹${row.price.toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-bold text-stone-900">{row.total}</td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-black text-emerald-700">
                      {hasPaid ? row.paid : '—'}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono text-amber-800 whitespace-nowrap">
                      {hasPaid ? nonPaidVal : '—'}
                    </td>
                    <td className={`py-2.5 px-2.5 text-right font-mono font-bold whitespace-nowrap ${over ? 'text-rose-700' : 'text-stone-900'}`}>
                      {row.approved} / {cap || '—'}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono text-amber-700 whitespace-nowrap">
                      {waitingTotal}
                      {row.reserved > 0 ? ` (${row.reserved}r)` : ''}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#15803d] whitespace-nowrap">
                      {row.present} <span className="text-[10px] font-normal">({row.attendanceRate}%)</span>
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-bold text-rose-700">
                      {row.missingPhoto}
                    </td>
                    <td className={`py-2.5 px-3.5 text-right font-mono font-bold whitespace-nowrap ${over ? 'text-rose-700' : 'text-sky-700'}`}>
                      {remaining === null ? '—' : over ? `+${Math.abs(remaining)} over` : remaining}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
