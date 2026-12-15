import React from 'react';

export interface BookOrdersStatsRibbonProps {
  isSuperAdmin: boolean;
  setStatusFilter: React.Dispatch<React.SetStateAction<string>>;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  statusFilter: string;
  stats: { totalOrders: number; archivedDrafts: number; totalCapturedOrders: number; paymentPending: number; unprinted: number; printed: number; totalRevenue: number | undefined; needsDispatch: number; shipped: number; delivered: number; };
}

export function BookOrdersStatsRibbon({ isSuperAdmin, setStatusFilter, setPage, statusFilter, stats }: BookOrdersStatsRibbonProps) {
  return (
    <>
      {/* Stats Summary Ribbon (Interactive Filter Cards) */}
      <div className={`grid grid-cols-2 ${isSuperAdmin ? 'sm:grid-cols-3 lg:grid-cols-7' : 'sm:grid-cols-2 lg:grid-cols-6'} gap-2.5 sm:gap-3`}>
        {/* Total Captured */}
        <button
          type="button"
          onClick={() => { setStatusFilter('paid'); setPage(1); }}
          className={`p-3.5 sm:p-4 bg-white rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'paid' ? 'border-rose-700 ring-2 ring-rose-700/20' : 'border-stone-200/90 hover:border-stone-300'
            }`}
        >
          <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider block">
            કુલ પેઇડ ઓર્ડર
          </span>
          <p className="text-xl sm:text-2xl font-black font-mono text-stone-900">{stats.totalCapturedOrders}</p>
          <span className="text-[10px] text-stone-500 font-medium block">સફળ પેમેન્ટ થયેલ</span>
        </button>

        {/* Unprinted (Needs Slip Printing) */}
        <button
          type="button"
          onClick={() => { setStatusFilter('unprinted'); setPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'unprinted'
            ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/20'
            : 'bg-white border-stone-200/90 hover:border-amber-300'
            }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider block">
              પ્રિન્ટ બાકી
            </span>
            {Number(stats.unprinted || 0) > 0 && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 font-mono">
                {stats.unprinted}
              </span>
            )}
          </div>
          <p className="text-xl sm:text-2xl font-black font-mono text-amber-800">{stats.unprinted || 0}</p>
          <span className="text-[10px] text-amber-700 font-medium block">4×6 લેબલ પ્રિન્ટ બાકી</span>
        </button>

        {/* Printed */}
        <button
          type="button"
          onClick={() => { setStatusFilter('printed'); setPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'printed'
            ? 'bg-blue-50 border-blue-600 ring-2 ring-blue-600/20'
            : 'bg-white border-stone-200/90 hover:border-blue-300'
            }`}
        >
          <span className="text-[11px] font-bold text-blue-900 uppercase tracking-wider block">
            પ્રિન્ટ થયેલ
          </span>
          <p className="text-xl sm:text-2xl font-black font-mono text-blue-800">{stats.printed || 0}</p>
          <span className="text-[10px] text-blue-700 font-medium block">સ્લિપ તૈયાર</span>
        </button>

        {/* Needs Dispatch */}
        <button
          type="button"
          onClick={() => { setStatusFilter('needs_dispatch'); setPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'needs_dispatch'
            ? 'bg-rose-50 border-rose-600 ring-2 ring-rose-600/20'
            : 'bg-white border-stone-200/90 hover:border-rose-300'
            }`}
        >
          <span className="text-[11px] font-bold text-rose-800 uppercase tracking-wider block">
            ડિસ્પેચ બાકી
          </span>
          <p className="text-xl sm:text-2xl font-black font-mono text-rose-700">{stats.needsDispatch || 0}</p>
          <span className="text-[10px] text-rose-600 font-medium block">કુરિયર રવાના બાકી</span>
        </button>

        {/* Shipped & Delivered */}
        <button
          type="button"
          onClick={() => { setStatusFilter('shipped'); setPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'shipped'
            ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600/20'
            : 'bg-white border-stone-200/90 hover:border-emerald-300'
            }`}
        >
          <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
            રવાના થયેલ
          </span>
          <p className="text-xl sm:text-2xl font-black font-mono text-emerald-800">{stats.shipped || 0}</p>
          <span className="text-[10px] text-emerald-700 font-medium block">ટ્રેકિંગ ઉપલબ્ધ</span>
        </button>

        {/* Payment Pending Drafts */}
        <button
          type="button"
          onClick={() => { setStatusFilter('payment_pending'); setPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'payment_pending'
            ? 'bg-orange-50 border-orange-500 ring-2 ring-orange-500/20'
            : 'bg-white border-stone-200/90 hover:border-orange-300'
            }`}
        >
          <span className="text-[11px] font-bold text-orange-800 uppercase tracking-wider block">
            પેમેન્ટ બાકી
          </span>
          <p className="text-xl sm:text-2xl font-black font-mono text-orange-700">{stats.paymentPending || 0}</p>
          <span className="text-[10px] text-orange-600 font-medium block">ચેકઆઉટ ડ્રાફ્ટ</span>
        </button>

        {/* Super Admin Total Revenue */}
        {isSuperAdmin && typeof stats.totalRevenue === 'number' && (
          <div className="p-4 bg-stone-900 text-white rounded-2xl shadow-2xs space-y-1 col-span-2 sm:col-span-1">
            <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
              કુલ પુસ્તક આવક
            </span>
            <p className="text-xl sm:text-2xl font-black font-mono text-amber-400">
              ₹{stats.totalRevenue.toLocaleString('en-IN')}
            </p>
            <span className="text-[10px] text-stone-400 font-medium block">સફળ ચૂકવણી</span>
          </div>
        )}
      </div>
    </>
  );
}
