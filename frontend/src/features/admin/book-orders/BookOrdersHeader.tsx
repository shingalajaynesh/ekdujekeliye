import React from 'react';
import type { BookOrder } from '../../../types/book';
import { BookOpenIcon, TruckIcon, PrinterIcon, DownloadIcon, RefreshCwIcon } from '../../../components/Icons';
import { LuxuryDateRangePicker } from '../../../components/LuxuryDateRangePicker';

export interface BookOrdersHeaderProps {
  dateRange: string;
  startDate: string;
  endDate: string;
  setDateRange: React.Dispatch<React.SetStateAction<string>>;
  setStartDate: React.Dispatch<React.SetStateAction<string>>;
  setEndDate: React.Dispatch<React.SetStateAction<string>>;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  isSuperAdmin: boolean;
  allPageOrders: BookOrder[];
  selectedOrderIds: string[];
  setBulkNandanInitialOrders: React.Dispatch<React.SetStateAction<BookOrder[]>>;
  setIsBulkNandanOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setPrintScope: React.Dispatch<React.SetStateAction<"selected" | "unprinted" | "current_page">>;
  effectiveUnprintedCount: number;
  setIsPrintHubOpen: React.Dispatch<React.SetStateAction<boolean>>;
  canExportData: boolean;
  handleExportCsv: () => Promise<void>;
  loadOrders: ({ silent }?: { silent?: boolean | undefined; }) => Promise<void>;
  isSearching: boolean;
}

export function BookOrdersHeader({ dateRange, startDate, endDate, setDateRange, setStartDate, setEndDate, setPage, isSuperAdmin, allPageOrders, selectedOrderIds, setBulkNandanInitialOrders, setIsBulkNandanOpen, setPrintScope, effectiveUnprintedCount, setIsPrintHubOpen, canExportData, handleExportCsv, loadOrders, isSearching }: BookOrdersHeaderProps) {
  return (
    <>
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-rose-100 text-rose-800 shrink-0">
              <BookOpenIcon className="w-5 h-5" />
            </span>
            <h1 className="text-lg sm:text-2xl font-black text-stone-900 truncate">
              પુસ્તક ઓર્ડર મેનેજમેન્ટ (Book Orders)
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 font-medium mt-1">
            'એક દૂજે કે લિયે' શિપિંગ સ્લિપ પ્રિન્ટ (4×6 ઇંચ લેબલ), Razorpay ચેક &amp; કુરિયર ટ્રેકિંગ
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-end gap-2 sm:flex-wrap">
          {/* Canonical Luxury Date Range Picker */}
          <div className="col-span-2 sm:w-48">
            <LuxuryDateRangePicker
              dateRange={dateRange}
              startDate={startDate}
              endDate={endDate}
              onRangeChange={(range, start, end) => {
                setDateRange(range);
                setStartDate(start || '');
                setEndDate(end || '');
                setPage(1);
              }}
              label="ઓર્ડર તારીખ"
              size="sm"
            />
          </div>

          {/* Bulk Nandan Courier Dispatch Button (Krishna Super Admin Portal Only) */}
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => {
                const selectedPaid = allPageOrders.filter(
                  (o) => selectedOrderIds.includes(o.orderId) && o.payment?.status === 'captured'
                );
                setBulkNandanInitialOrders(selectedPaid);
                setIsBulkNandanOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold shadow-xs transition-all cursor-pointer min-h-[42px] sm:min-h-[38px]"
              title="Dispatch paid book orders with Nandan Courier Limited"
            >
              <TruckIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">Nandan Courier ડિસ્પેચ</span>
            </button>
          )}

          {/* Global Print & Download Hub Button */}
          <button
            type="button"
            onClick={() => {
              if (selectedOrderIds.length > 0) {
                setPrintScope('selected');
              } else if (effectiveUnprintedCount > 0) {
                setPrintScope('unprinted');
              } else {
                setPrintScope('current_page');
              }
              setIsPrintHubOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold shadow-xs transition-all cursor-pointer min-h-[42px] sm:min-h-[38px]"
            title="Open Print & PDF Download Hub"
          >
            <PrinterIcon className="w-4 h-4 shrink-0" />
            <span className="truncate">પ્રિન્ટ / PDF</span>
          </button>

          {canExportData && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-bold shadow-2xs transition-all cursor-pointer min-h-[42px] sm:min-h-[38px]"
            >
              <DownloadIcon className="w-4 h-4 text-stone-600 shrink-0" />
              <span className="truncate">Export Excel</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => loadOrders({ silent: true })}
            disabled={isSearching}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-bold shadow-2xs transition-all cursor-pointer min-h-[42px] sm:min-h-[38px] disabled:opacity-50"
            title="Refresh Orders"
          >
            <RefreshCwIcon className={`w-4 h-4 text-stone-600 shrink-0 ${isSearching ? 'animate-spin' : ''}`} />
            <span className="sm:hidden">Refresh</span>
          </button>
        </div>
      </div>
    </>
  );
}
