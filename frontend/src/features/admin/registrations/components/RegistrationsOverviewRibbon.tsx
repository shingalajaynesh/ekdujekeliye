'use client';

import React from 'react';
import type { RegistrationFunnel } from '../../../../services/admin/dashboardApi';

export interface RegistrationsOverviewRibbonProps {
  total: number;
  approved: number;
  present: number;
  pending: number;
  rejected: number;
  regularTotal: number;
  vipTotal: number;
  statusFilter: string;
  attendanceFilter: string;
  funnel?: RegistrationFunnel | null;
  onFilterChange: (filters: { status: string; attendance: string }) => void;
}

export const RegistrationsOverviewRibbon: React.FC<RegistrationsOverviewRibbonProps> = ({
  total,
  approved,
  present,
  pending,
  rejected,
  regularTotal,
  vipTotal,
  statusFilter,
  attendanceFilter,
  funnel,
  onFilterChange
}) => {
  const isAllActive = statusFilter === 'all' && attendanceFilter === 'all';
  const isApprovedActive = statusFilter === 'approved' && attendanceFilter === 'all';
  const isAdmittedActive = attendanceFilter === 'present';
  const isPendingActive = statusFilter === 'pending' && attendanceFilter === 'all';
  const isInquiryActive = statusFilter === 'inquiry' && attendanceFilter === 'all';
  const isRejectedActive = statusFilter === 'rejected' && attendanceFilter === 'all';

  const paidCount = funnel?.status?.paid;
  const reservedCount = funnel?.status?.reserved ?? 0;
  const inquiryCount = funnel?.status?.inquiry ?? Math.max(0, total - approved - pending - rejected);
  const waitingTotal = funnel?.waiting ?? (pending + inquiryCount);

  const handleCardClick = (type: 'all' | 'approved' | 'admitted' | 'pending' | 'inquiry' | 'rejected') => {
    if (type === 'all') {
      onFilterChange({ status: 'all', attendance: 'all' });
    } else if (type === 'approved') {
      onFilterChange({
        status: isApprovedActive ? 'all' : 'approved',
        attendance: 'all'
      });
    } else if (type === 'admitted') {
      onFilterChange({
        status: 'all',
        attendance: isAdmittedActive ? 'all' : 'present'
      });
    } else if (type === 'pending') {
      onFilterChange({
        status: isPendingActive ? 'all' : 'pending',
        attendance: 'all'
      });
    } else if (type === 'inquiry') {
      onFilterChange({
        status: isInquiryActive ? 'all' : 'inquiry',
        attendance: 'all'
      });
    } else if (type === 'rejected') {
      onFilterChange({
        status: isRejectedActive ? 'all' : 'rejected',
        attendance: 'all'
      });
    }
  };

  const attendanceRate = approved > 0 ? parseFloat(((present / approved) * 100).toFixed(1)) : 0;
  const awaitingArrivalCouples = Math.max(0, approved - present);

  return (
    <>
      {/* Mobile (< md): Slim 1-row horizontal pill strip so search + couple list sit above the fold */}
      <div className="md:hidden flex items-center gap-1.5 overflow-x-auto pb-1 -mx-0.5 px-0.5">
        <button
          type="button"
          onClick={() => handleCardClick('all')}
          className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
            isAllActive ? 'bg-[#2563eb] text-white border-[#2563eb] shadow-2xs' : 'bg-white text-stone-700 border-stone-200'
          }`}
        >
          All <span className="font-mono ml-1">{total}</span>
        </button>

        <button
          type="button"
          onClick={() => handleCardClick('approved')}
          className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
            isApprovedActive ? 'bg-[#047857] text-white border-[#047857] shadow-2xs' : 'bg-white text-[#047857] border-emerald-200'
          }`}
        >
          Approved <span className="font-mono ml-1">{approved}</span>
          {typeof paidCount === 'number' && !isApprovedActive && (
            <span className="ml-1 text-[10px] font-bold opacity-80">({paidCount}₹)</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => handleCardClick('pending')}
          className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
            isPendingActive ? 'bg-[#d97706] text-white border-[#d97706] shadow-2xs' : 'bg-white text-amber-800 border-amber-200'
          }`}
        >
          Pending <span className="font-mono ml-1">{pending}</span>
          {reservedCount > 0 && !isPendingActive && (
            <span className="ml-1 text-[10px] font-black text-amber-900">· {reservedCount}h</span>
          )}
        </button>

        {inquiryCount > 0 && (
          <button
            type="button"
            onClick={() => handleCardClick('inquiry')}
            className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
              isInquiryActive ? 'bg-sky-600 text-white border-sky-600 shadow-2xs' : 'bg-white text-sky-800 border-sky-200'
            }`}
          >
            Inquiry <span className="font-mono ml-1">{inquiryCount}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handleCardClick('admitted')}
          className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
            isAdmittedActive ? 'bg-[#15803d] text-white border-[#15803d] shadow-2xs' : 'bg-white text-[#15803d] border-green-200'
          }`}
        >
          Gate In <span className="font-mono ml-1">{present}</span>
        </button>

        <button
          type="button"
          onClick={() => handleCardClick('rejected')}
          className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
            isRejectedActive ? 'bg-[#9f1239] text-white border-[#9f1239] shadow-2xs' : 'bg-white text-[#9f1239] border-rose-200'
          }`}
        >
          Rejected <span className="font-mono ml-1">{rejected}</span>
        </button>
      </div>

      {/* Desktop / Tablet (md+): Clean 5-card filter ribbon */}
      <div className="hidden md:grid md:grid-cols-6 lg:grid-cols-5 gap-3">
      {/* 1. Total Inquiries */}
      <button
        type="button"
        onClick={() => handleCardClick('all')}
        className={`col-span-2 sm:col-span-2 lg:col-span-1 text-left p-3 sm:p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group active:scale-[0.99] bg-white ${
          isAllActive
            ? 'border-[#2563eb] shadow-sm ring-2 ring-[#2563eb]/20'
            : 'border-stone-200 hover:border-[#2563eb]/60 shadow-xs'
        }`}
        title="Filter all registrations"
      >
        {isAllActive && <div className="absolute top-0 left-0 right-0 h-1 bg-[#2563eb]" />}
        <div className="flex items-center justify-between gap-1">
          <span className={`text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider block whitespace-nowrap ${isAllActive ? 'text-[#2563eb]' : 'text-stone-500'}`}>
            Total Inquiries
          </span>
          {isAllActive && (
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#2563eb] text-white uppercase tracking-wider whitespace-nowrap">
              Active
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-between gap-2 mt-1">
          <span className="text-xl sm:text-2xl font-black block truncate font-mono text-[#2563eb]">
            {total}
          </span>
          <span className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap bg-blue-50 text-[#2563eb] border-blue-200">
            <span className="hidden sm:inline">{regularTotal} Public • {vipTotal} VIP</span>
            <span className="sm:hidden">{regularTotal} Pub • {vipTotal} VIP</span>
          </span>
        </div>
        <span className="text-[10px] font-medium block truncate mt-1 whitespace-nowrap text-blue-700/80">
          All registered couple entries
        </span>
      </button>

      {/* 2. Approved Passes */}
      <button
        type="button"
        onClick={() => handleCardClick('approved')}
        className={`sm:col-span-2 lg:col-span-1 text-left p-3 sm:p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group active:scale-[0.99] bg-white ${
          isApprovedActive
            ? 'border-[#047857] shadow-sm ring-2 ring-[#047857]/20'
            : 'border-stone-200 hover:border-[#047857]/60 shadow-xs'
        }`}
        title="Filter approved passes"
      >
        {isApprovedActive && <div className="absolute top-0 left-0 right-0 h-1 bg-[#047857]" />}
        <div className="flex items-center justify-between gap-1">
          <span className={`text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider block whitespace-nowrap ${isApprovedActive ? 'text-[#047857]' : 'text-stone-500'}`}>
            Approved Passes
          </span>
          {isApprovedActive && (
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#047857] text-white uppercase tracking-wider whitespace-nowrap">
              Active
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-between gap-2 mt-1">
          <span className="text-xl sm:text-2xl font-black block truncate font-mono text-[#047857]">
            {approved}
          </span>
          <span className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap bg-emerald-50 text-[#047857] border-emerald-200">
            {typeof paidCount === 'number' ? `${paidCount} Paid` : 'Confirmed'}
          </span>
        </div>
        <span className="text-[10px] font-medium block truncate mt-1 whitespace-nowrap text-emerald-700/90">
          Active digital entry passes
        </span>
      </button>

      {/* 3. Gate Admitted */}
      <button
        type="button"
        onClick={() => handleCardClick('admitted')}
        className={`sm:col-span-2 lg:col-span-1 text-left p-3 sm:p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group active:scale-[0.99] bg-white ${
          isAdmittedActive
            ? 'border-[#15803d] shadow-sm ring-2 ring-[#15803d]/20'
            : 'border-stone-200 hover:border-[#15803d]/60 shadow-xs'
        }`}
        title="Filter gate admitted / present guests"
      >
        {isAdmittedActive && <div className="absolute top-0 left-0 right-0 h-1 bg-[#15803d]" />}
        <div className="flex items-center justify-between gap-1">
          <span className={`text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider block whitespace-nowrap ${isAdmittedActive ? 'text-[#15803d]' : 'text-[#15803d]'}`}>
            Gate Admitted
          </span>
          <span className="flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full border whitespace-nowrap bg-green-50 text-[#15803d] border-green-200">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
            Live Sync
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2 mt-1">
          <span className="text-xl sm:text-2xl font-black block truncate font-mono text-[#15803d]">
            {present}
          </span>
          <span className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap bg-green-50 text-[#15803d] border-green-200">
            {attendanceRate}%
          </span>
        </div>
        <span className="text-[10px] font-medium block truncate mt-1 whitespace-nowrap text-[#15803d]/90">
          {awaitingArrivalCouples} awaiting arrival
        </span>
      </button>

      {/* 4. Pending Review */}
      <button
        type="button"
        onClick={() => handleCardClick('pending')}
        className={`sm:col-span-3 lg:col-span-1 text-left p-3 sm:p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group active:scale-[0.99] bg-white ${
          isPendingActive
            ? 'border-[#d97706] shadow-sm ring-2 ring-[#d97706]/20'
            : 'border-stone-200 hover:border-[#d97706]/60 shadow-xs'
        }`}
        title="Filter pending review registrations"
      >
        {isPendingActive && <div className="absolute top-0 left-0 right-0 h-1 bg-[#d97706]" />}
        <div className="flex items-center justify-between gap-1">
          <span className={`text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider block whitespace-nowrap ${isPendingActive ? 'text-[#d97706]' : 'text-stone-500'}`}>
            Pending Review
          </span>
          {isPendingActive && (
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#d97706] text-white uppercase tracking-wider whitespace-nowrap">
              Active
            </span>
          )}
        </div>
        <span className="text-xl sm:text-2xl font-black block truncate mt-1 font-mono text-[#d97706]">
          {pending}
        </span>
        <span className="text-[10px] font-medium block truncate mt-1 whitespace-nowrap text-[#d97706]/90">
          {reservedCount > 0 ? `${reservedCount} live hold · ${waitingTotal} waiting` : 'Awaiting verification'}
        </span>
      </button>

      {/* 5. Rejected / Failed */}
      <button
        type="button"
        onClick={() => handleCardClick('rejected')}
        className={`sm:col-span-3 lg:col-span-1 text-left p-3 sm:p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group active:scale-[0.99] bg-white ${
          isRejectedActive
            ? 'border-[#9f1239] shadow-sm ring-2 ring-[#9f1239]/20'
            : 'border-stone-200 hover:border-[#9f1239]/60 shadow-xs'
        }`}
        title="Filter rejected / declined entries"
      >
        {isRejectedActive && <div className="absolute top-0 left-0 right-0 h-1 bg-[#9f1239]" />}
        <div className="flex items-center justify-between gap-1">
          <span className={`text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider block whitespace-nowrap ${isRejectedActive ? 'text-[#9f1239]' : 'text-stone-500'}`}>
            Rejected / Failed
          </span>
          {isRejectedActive && (
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#9f1239] text-white uppercase tracking-wider whitespace-nowrap">
              Active
            </span>
          )}
        </div>
        <span className="text-xl sm:text-2xl font-black block truncate mt-1 font-mono text-[#9f1239]">
          {rejected}
        </span>
        <span className="text-[10px] font-medium block truncate mt-1 whitespace-nowrap text-[#9f1239]/90">
          Declined or failed
        </span>
      </button>
    </div>
    </>
  );
};
