'use client';

import React from 'react';
import { TicketIcon, CheckCircleIcon, SparklesIcon } from '@/components/Icons';

interface VipStatCardsProps {
  totalVipCount: number;
  presentCount: number;
  pendingCheckinCount: number;
}

export function VipStatCards({
  totalVipCount,
  presentCount,
  pendingCheckinCount
}: VipStatCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-1">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
          Total VIP Passes Issued
        </span>
        <div className="flex items-center justify-between">
          <span className="text-2xl sm:text-3xl font-black text-slate-900">{totalVipCount}</span>
          <TicketIcon className="w-6 h-6 text-amber-500 opacity-80" />
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-1">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
          VIP Guests Checked-In (Gate)
        </span>
        <div className="flex items-center justify-between">
          <span className="text-2xl sm:text-3xl font-black text-emerald-600">{presentCount}</span>
          <CheckCircleIcon className="w-6 h-6 text-emerald-600 opacity-80" />
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-1">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
          Awaiting Gate Entry
        </span>
        <div className="flex items-center justify-between">
          <span className="text-2xl sm:text-3xl font-black text-amber-600">{pendingCheckinCount}</span>
          <SparklesIcon className="w-6 h-6 text-amber-500 opacity-80" />
        </div>
      </div>
    </div>
  );
}
