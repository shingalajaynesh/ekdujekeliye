'use client';

import React from 'react';
import type { FunnelStatusKey, RegistrationFunnel } from '../../../../services/admin/dashboardApi';

interface RegistrationFunnelPanelProps {
  funnel?: RegistrationFunnel | null;
}

const STATUS_ROWS: Array<{ key: FunnelStatusKey; label: string; hint: string; dot: string }> = [
  { key: 'inquiry', label: 'Inquiry', hint: 'Filled step 1, no category yet', dot: 'bg-sky-500' },
  { key: 'reserved', label: 'Reserved', hint: 'Checkout open, seat held 30 min', dot: 'bg-amber-500' },
  { key: 'unpaid', label: 'Unpaid', hint: 'Left checkout, gets payment reminder', dot: 'bg-amber-300' },
  { key: 'paid', label: 'Paid', hint: 'Online / cash paid', dot: 'bg-emerald-600' },
  { key: 'freeSeat', label: 'Free seat', hint: 'Free-seat link', dot: 'bg-emerald-400' },
  { key: 'vip', label: 'VIP', hint: 'VIP pass', dot: 'bg-[#D97706]' },
  { key: 'complimentary', label: 'Complimentary', hint: 'Approved at ₹0 by admin', dot: 'bg-emerald-300' },
  { key: 'rejected', label: 'Rejected', hint: 'Rejected or cancelled', dot: 'bg-rose-500' }
];

const waitingOf = (row: Record<FunnelStatusKey, number>) => row.inquiry + row.reserved + row.unpaid;

/**
 * Registration Desk breakdown. Reads the backend funnel only, so Overview and Registrations
 * always show the same numbers.
 */
export const RegistrationFunnelPanel: React.FC<RegistrationFunnelPanelProps> = ({ funnel }) => {
  if (!funnel || funnel.total === 0) return null;

  const statusRows = STATUS_ROWS.filter((r) => r.key !== 'complimentary' || funnel.status.complimentary > 0);

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5" aria-label="Registration desk breakdown">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-extrabold text-slate-900">Registration desk</h3>
        <span className="text-xs text-slate-500">
          <strong className="font-mono text-slate-900">{funnel.approved}</strong> approved of{' '}
          <strong className="font-mono text-slate-900">{funnel.total}</strong> registrations
        </span>
      </div>

      {/* Status: one bar, every registration counted once */}
      <div>
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
          {statusRows.map((r) =>
            funnel.status[r.key] > 0 ? (
              <div key={r.key} className={r.dot} style={{ width: `${(funnel.status[r.key] / funnel.total) * 100}%` }} />
            ) : null
          )}
        </div>
        <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3">
          {statusRows.map((r) => (
            <div key={r.key} title={r.hint}>
              <dt className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                <span className={`h-2 w-2 rounded-full ${r.dot}`} />
                {r.label}
              </dt>
              <dd className="font-mono text-lg font-black text-slate-900 leading-tight">{funnel.status[r.key]}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Source */}
        <div>
          <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">By source</h4>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500">
                <th className="py-1 font-bold">Source</th>
                <th className="py-1 font-bold text-right">Total</th>
                <th className="py-1 font-bold text-right">Approved</th>
                <th className="py-1 font-bold text-right">Waiting</th>
                <th className="py-1 font-bold text-right">Rejected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {funnel.sources.map((s) => (
                <tr key={s.key}>
                  <td className="py-1.5 font-semibold text-slate-800">{s.label}</td>
                  <td className="py-1.5 text-right font-mono text-slate-900">{s.total}</td>
                  <td className="py-1.5 text-right font-mono font-bold text-emerald-700">{s.approved}</td>
                  <td className="py-1.5 text-right font-mono text-amber-700">{waitingOf(s)}</td>
                  <td className="py-1.5 text-right font-mono text-rose-700">{s.rejected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Tier: seats used against capacity */}
        {funnel.tiers.length > 0 && (
          <div>
            <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">Seats by tier</h4>
            <ul className="space-y-2.5">
              {funnel.tiers.map((t) => {
                const pct = t.capacity > 0 ? Math.min(100, (t.seatsUsed / t.capacity) * 100) : 0;
                const over = t.capacity > 0 && t.seatsUsed > t.capacity;
                return (
                  <li key={t.zoneId}>
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 truncate">
                        {t.code && <span className="font-mono font-black text-[#881337] mr-1.5">{t.code}</span>}
                        {t.name}
                      </span>
                      <span className={`font-mono font-bold whitespace-nowrap ${over ? 'text-rose-700' : 'text-slate-900'}`}>
                        {t.seatsUsed} / {t.capacity || '—'}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full ${over ? 'bg-rose-600' : 'bg-[#BE123C]'}`} style={{ width: `${pct}%` }} />
                    </div>
                    {(t.reserved > 0 || t.unpaid > 0 || over) && (
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {t.reserved > 0 && <span>{t.reserved} reserved · </span>}
                        {t.unpaid > 0 && <span>{t.unpaid} unpaid</span>}
                        {over && <span className="text-rose-700 font-bold"> · over capacity by {t.seatsUsed - t.capacity}</span>}
                      </p>
                    )}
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
