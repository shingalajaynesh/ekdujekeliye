'use client';

import React from 'react';

interface RegistrationsPaginationProps {
  currentCount: number;
  totalSubmissions: number;
  currentPage: number;
  totalPages: number;
  pageSize?: number;
  loading: boolean;
  onPageChange: (page: number) => void;
}

export const RegistrationsPagination: React.FC<RegistrationsPaginationProps> = ({
  currentCount,
  totalSubmissions,
  currentPage,
  totalPages,
  pageSize = 50,
  loading,
  onPageChange
}) => {
  const safeTotalPages = Math.max(1, totalPages);
  const startEntry = totalSubmissions === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endEntry = totalSubmissions === 0 ? 0 : Math.min(startEntry + currentCount - 1, totalSubmissions);

  // Generate pagination buttons with smart sliding window and ellipsis
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (safeTotalPages <= 7) {
      for (let i = 1; i <= safeTotalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);
      if (currentPage > 3) {
        pages.push('ellipsis-start');
      }

      const start = Math.max(2, currentPage - 1);
      const end = Math.min(safeTotalPages - 1, currentPage + 1);

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (currentPage < safeTotalPages - 2) {
        pages.push('ellipsis-end');
      }
      pages.push(safeTotalPages);
    }
    return pages;
  };

  const pageNumbers = getPageNumbers();

  return (
    <div className="flex flex-col sm:flex-row justify-between items-center p-3 sm:p-4 border-t border-slate-200 gap-3 text-xs text-slate-600 bg-slate-50/50">
      {/* Range Summary with Live Indicator */}
      <div className="flex items-center gap-2 text-center sm:text-left">
        <span className="font-medium text-slate-600">
          Showing <span className="font-bold text-slate-900">{startEntry}</span> to{' '}
          <span className="font-bold text-slate-900">{endEntry}</span> of{' '}
          <span className="font-bold text-slate-900">{totalSubmissions}</span> registrations
        </span>
        {loading && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#881337] bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-[#881337] animate-ping" />
            Loading...
          </span>
        )}
      </div>

      {/* Interactive Controls */}
      <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-center">
        {/* First Page Button */}
        <button
          type="button"
          disabled={currentPage <= 1 || loading}
          onClick={() => onPageChange(1)}
          className="px-2.5 py-1.5 min-h-[34px] min-w-[34px] bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 font-bold rounded-lg border border-slate-200 transition-all cursor-pointer disabled:cursor-not-allowed shadow-2xs flex items-center justify-center text-xs"
          title="First Page"
          aria-label="First Page"
        >
          «
        </button>

        {/* Previous Button */}
        <button
          type="button"
          disabled={currentPage <= 1 || loading}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          className="px-3 py-1.5 min-h-[34px] bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 font-bold rounded-lg border border-slate-200 transition-all cursor-pointer disabled:cursor-not-allowed shadow-2xs flex items-center gap-1 text-xs"
          aria-label="Previous Page"
        >
          <span>‹ Prev</span>
        </button>

        {/* Page Number Pills */}
        <div className="hidden sm:flex items-center gap-1">
          {pageNumbers.map((p, idx) => {
            if (typeof p === 'string') {
              return (
                <span key={`ellipsis-${idx}`} className="px-1 text-slate-400 font-black text-xs select-none">
                  •••
                </span>
              );
            }
            const isActive = p === currentPage;
            return (
              <button
                key={`page-${p}`}
                type="button"
                disabled={loading}
                onClick={() => onPageChange(p)}
                className={`min-w-[34px] min-h-[34px] px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer disabled:cursor-not-allowed flex items-center justify-center ${
                  isActive
                    ? 'bg-[#881337] text-white shadow-xs font-black border border-[#881337]'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {p}
              </button>
            );
          })}
        </div>

        {/* Mobile Page Indicator */}
        <span className="sm:hidden text-xs font-bold text-slate-800 px-2 py-1 bg-white border border-slate-200 rounded-lg min-h-[34px] flex items-center">
          {currentPage} / {safeTotalPages}
        </span>

        {/* Next Button */}
        <button
          type="button"
          disabled={currentPage >= safeTotalPages || loading}
          onClick={() => onPageChange(Math.min(safeTotalPages, currentPage + 1))}
          className="px-3 py-1.5 min-h-[34px] bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 font-bold rounded-lg border border-slate-200 transition-all cursor-pointer disabled:cursor-not-allowed shadow-2xs flex items-center gap-1 text-xs"
          aria-label="Next Page"
        >
          <span>Next ›</span>
        </button>

        {/* Last Page Button */}
        <button
          type="button"
          disabled={currentPage >= safeTotalPages || loading}
          onClick={() => onPageChange(safeTotalPages)}
          className="px-2.5 py-1.5 min-h-[34px] min-w-[34px] bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 font-bold rounded-lg border border-slate-200 transition-all cursor-pointer disabled:cursor-not-allowed shadow-2xs flex items-center justify-center text-xs"
          title="Last Page"
          aria-label="Last Page"
        >
          »
        </button>
      </div>
    </div>
  );
};
