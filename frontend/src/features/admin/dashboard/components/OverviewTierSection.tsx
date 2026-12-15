'use client';

import React from 'react';
import { TierStat } from '../../../../services/admin/dashboardApi';

/** Overview section 4: per-tier seats, fill and revenue. */
export interface OverviewTierSectionProps {
  roleAccentPill: string;
  safeTierStats: TierStat[];
}

export const OverviewTierSection: React.FC<OverviewTierSectionProps> = ({ roleAccentPill, safeTierStats }) => {
  // 4. Dynamic Ticket Tier Comparative Bar Chart Visualizer
  return (
    <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
        <div>
          <div className="flex items-center gap-2">
            <span className={`text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border ${roleAccentPill}`}>
              Tier Intelligence
            </span>
            <span className="text-xs font-semibold text-stone-500">
              {safeTierStats.length} {safeTierStats.length === 1 ? 'Tier Configured' : 'Tiers Configured'}
            </span>
          </div>
          <h2 className="text-lg font-extrabold text-stone-900 tracking-tight mt-1">
            Ticket Tier Intake & Capacity Distribution
          </h2>
        </div>
        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="flex items-center gap-1.5 text-stone-600">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#047857]" /> Approved
          </span>
          <span className="flex items-center gap-1.5 text-stone-600">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706]" /> Pending
          </span>
          <span className="flex items-center gap-1.5 text-stone-600">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#9F1239]" /> Rejected
          </span>
        </div>
      </div>

      {/* Dynamic Tier Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {safeTierStats.map((tier, idx) => {
          const tierTot = tier.total || 0;
          const appPct = tierTot > 0 ? ((tier.approved / tierTot) * 100) : 0;
          const pendPct = tierTot > 0 ? ((tier.pending / tierTot) * 100) : 0;
          const rejPct = tierTot > 0 ? ((tier.rejected / tierTot) * 100) : 0;
          const tierCap = Number(tier.capacity || 0);
          const remainingSeats = tierCap > 0 ? Math.max(0, tierCap - (tier.approved || 0)) : null;

          return (
            <div
              key={tier.id || tier.name || `tier-card-${idx}`}
              className={`p-4 rounded-xl border transition-all ${tier.isHighestDemand
                  ? 'bg-amber-50/50 border-amber-300'
                  : 'bg-stone-50/70 border-stone-200 hover:border-stone-300'
                }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-stone-900 text-base">
                      {tier.name}
                    </span>
                    {tier.isHighestDemand && (
                      <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 tracking-wider">
                        <svg className="w-2.5 h-2.5 fill-current text-amber-700" viewBox="0 0 20 20">
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                        Highest Demand
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-stone-500 mt-0.5">
                    {tier.price ? `₹${tier.price.toLocaleString('en-IN')} / couple` : 'Standard Pass'}
                    {tierCap > 0 ? ` • Capacity: ${tierCap}` : ''}
                    {remainingSeats !== null ? ` • Left: ${remainingSeats}` : ''}
                  </div>
                </div>

                <span className="font-mono font-black text-xl text-stone-900">
                  {tier.total}
                  <span className="text-[10px] text-stone-400 font-normal block text-right">inquiries</span>
                </span>
              </div>

              {/* Stacked Horizontal Visualization Bar */}
              <div className="mt-3.5 space-y-1">
                <div className="w-full bg-stone-200 rounded-full h-3 flex overflow-hidden p-0.5 gap-0.5">
                  {tierTot > 0 ? (
                    <>
                      <div
                        className="h-full bg-[#047857] rounded-sm transition-all"
                        style={{ width: `${appPct}%` }}
                        title={`Approved: ${tier.approved} (${appPct.toFixed(0)}%)`}
                      />
                      <div
                        className="h-full bg-[#D97706] rounded-sm transition-all"
                        style={{ width: `${pendPct}%` }}
                        title={`Pending: ${tier.pending} (${pendPct.toFixed(0)}%)`}
                      />
                      <div
                        className="h-full bg-[#9F1239] rounded-sm transition-all"
                        style={{ width: `${rejPct}%` }}
                        title={`Rejected: ${tier.rejected} (${rejPct.toFixed(0)}%)`}
                      />
                    </>
                  ) : (
                    <div className="h-full bg-stone-300 w-full rounded-sm" />
                  )}
                </div>
              </div>

              {/* Micro-Details Grid (Responsive 2-col on small mobile, 5-col on sm+) */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 mt-3 pt-3 border-t border-stone-200/60 text-center">
                <div className="bg-white rounded-lg p-1.5 border border-stone-200">
                  <span className="text-[10px] font-bold text-stone-500 block whitespace-nowrap">Approved</span>
                  <span className="text-xs font-black text-[#047857] font-mono block">{tier.approved}</span>
                </div>
                <div className="bg-white rounded-lg p-1.5 border border-stone-200">
                  <span className="text-[10px] font-bold text-stone-500 block whitespace-nowrap">Pending</span>
                  <span className="text-xs font-black text-[#D97706] font-mono block">{tier.pending}</span>
                </div>
                <div className="bg-white rounded-lg p-1.5 border border-stone-200">
                  <span className="text-[10px] font-bold text-stone-500 block whitespace-nowrap">Admitted</span>
                  <span className="text-xs font-black text-[#15803d] font-mono block">{tier.present}</span>
                </div>
                <div className="bg-white rounded-lg p-1.5 border border-stone-200">
                  <span className="text-[10px] font-bold text-stone-500 block whitespace-nowrap">Seats Left</span>
                  <span
                    className={`text-xs font-black font-mono block ${
                      remainingSeats === null
                        ? 'text-stone-400'
                        : remainingSeats === 0
                          ? 'text-rose-700'
                          : tier.fillPercentage >= 85
                            ? 'text-amber-700'
                            : 'text-sky-700'
                    }`}
                  >
                    {remainingSeats === null ? '—' : remainingSeats}
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1 bg-white rounded-lg p-1.5 border border-stone-200">
                  <span className="text-[10px] font-bold text-stone-500 block whitespace-nowrap">Fill Rate</span>
                  <span className="text-xs font-black text-stone-900 font-mono block">{tier.fillPercentage}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tier Comparison Summary Table (Static Below Cards) */}
      <div className="overflow-x-auto border border-stone-200 rounded-xl">
        <table className="w-full text-left text-xs min-w-[620px]">
          <thead className="bg-stone-100 text-stone-700 font-extrabold uppercase text-[10px] tracking-wider border-b border-stone-200">
            <tr>
              <th className="py-2.5 px-3.5 whitespace-nowrap">Ticket Tier / Zone</th>
              <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Price</th>
              <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Total Demand</th>
              <th className="py-2.5 px-3.5 text-right text-[#047857] whitespace-nowrap">Approved Passes</th>
              <th className="py-2.5 px-3.5 text-right text-[#D97706] whitespace-nowrap">Pending Review</th>
              <th className="py-2.5 px-3.5 text-right text-[#9F1239] whitespace-nowrap">Rejected</th>
              <th className="py-2.5 px-3.5 text-right text-[#15803d] whitespace-nowrap">Gate Present</th>
              <th className="py-2.5 px-3.5 text-right text-sky-700 whitespace-nowrap">Seats Left</th>
              <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Fill Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 font-medium text-stone-700">
            {safeTierStats.map((tier, idx) => {
              const tierCap = Number(tier.capacity || 0);
              const remainingSeats = tierCap > 0 ? Math.max(0, tierCap - (tier.approved || 0)) : null;
              return (
              <tr key={tier.id || tier.name || `tier-tbl-${idx}`} className="hover:bg-stone-50 transition-colors">
                <td className="py-2.5 px-3.5 font-bold text-stone-900 flex items-center gap-2 whitespace-nowrap">
                  <span>{tier.name}</span>
                  {tier.isHighestDemand && (
                    <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 whitespace-nowrap">
                      Top Demand
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono text-stone-600 whitespace-nowrap">
                  {tier.price ? `₹${tier.price}` : 'Free'}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono font-black text-stone-900 whitespace-nowrap">
                  {tier.total}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#047857] whitespace-nowrap">
                  {tier.approved}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#D97706] whitespace-nowrap">
                  {tier.pending}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#9F1239] whitespace-nowrap">
                  {tier.rejected}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#15803d] whitespace-nowrap">
                  {tier.present}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono font-bold text-sky-700 whitespace-nowrap">
                  {remainingSeats === null ? '—' : `${remainingSeats}${tierCap > 0 ? ` / ${tierCap}` : ''}`}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono font-extrabold text-stone-900 whitespace-nowrap">
                  {tier.fillPercentage}%
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
