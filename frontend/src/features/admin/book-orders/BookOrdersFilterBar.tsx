import React from 'react';
import { CheckCircleIcon, PrinterIcon, TruckIcon, SearchIcon, XIcon } from '../../../components/Icons';

export interface BookOrdersFilterBarProps {
  stats: { totalOrders: number; archivedDrafts: number; totalCapturedOrders: number; paymentPending: number; unprinted: number; printed: number; totalRevenue: number | undefined; needsDispatch: number; shipped: number; delivered: number; };
  statusFilter: string;
  setStatusFilter: React.Dispatch<React.SetStateAction<string>>;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  localSearch: string;
  setLocalSearch: React.Dispatch<React.SetStateAction<string>>;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  isSearching: boolean;
}

export function BookOrdersFilterBar({ stats, statusFilter, setStatusFilter, setPage, localSearch, setLocalSearch, setSearchQuery, isSearching }: BookOrdersFilterBarProps) {
  return (
    <>
      {/* Filter Tabs & Search Bar */}
      <div className="p-3.5 bg-white rounded-2xl border border-stone-200/90 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'paid', label: 'કન્ફર્મ ઓર્ડર', count: stats.totalCapturedOrders, icon: CheckCircleIcon },
            { id: 'unprinted', label: 'પ્રિન્ટ બાકી', count: stats.unprinted, icon: PrinterIcon },
            { id: 'printed', label: 'પ્રિન્ટ થયેલ', count: stats.printed, icon: CheckCircleIcon },
            { id: 'needs_dispatch', label: 'ડિસ્પેચ બાકી', count: stats.needsDispatch },
            { id: 'shipped', label: 'રવાના', count: stats.shipped, icon: TruckIcon },
            { id: 'delivered', label: 'ડિલિવર થયેલ', count: stats.delivered },
            { id: 'payment_pending', label: 'પેમેન્ટ બાકી લીડ્સ', count: stats.paymentPending },
            { id: 'archived', label: 'રદ / આર્કાઇવ', count: stats.archivedDrafts },
            { id: 'all', label: 'સક્રિય ઓર્ડર', count: stats.totalOrders }
          ].map((tab) => {
            const IconComp = tab.icon;
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${isActive
                  ? 'bg-rose-700 text-white shadow-2xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
              >
                {IconComp && <IconComp className="w-3 h-3" />}
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${isActive ? 'bg-white/20 text-white' : 'bg-stone-200/80 text-stone-700'
                      }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search Field */}
        <div className="relative w-full md:w-88 shrink-0">
          <SearchIcon className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                setPage(1);
                setSearchQuery(localSearch.trim());
              }
            }}
            placeholder="Order ID, નામ, +91 ફોન, શહેર, PIN, pay_..."
            className="w-full min-h-[42px] sm:min-h-[38px] pl-9 pr-14 py-2 bg-stone-50 border border-stone-200 rounded-xl text-base md:text-xs focus:outline-none focus:border-rose-600 focus:bg-white"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {isSearching && (
              <div className="w-3.5 h-3.5 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
            )}
            {localSearch && (
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('');
                  setSearchQuery('');
                  setPage(1);
                }}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/60 cursor-pointer"
                aria-label="Clear search"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
