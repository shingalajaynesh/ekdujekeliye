'use client';

import React from 'react';

interface RegistrationsPaginationProps {
  currentCount: number;
  totalSubmissions: number;
  currentPage: number;
  totalPages: number;
  loading: boolean;
  onPageChange: (page: number) => void;
}

export const RegistrationsPagination: React.FC<RegistrationsPaginationProps> = ({
  currentCount,
  totalSubmissions,
  currentPage,
  totalPages,
  loading,
  onPageChange
}) => {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-center p-4 border-t border-slate-200 gap-3 text-xs text-slate-600">
      <span className="text-center sm:text-left">
        Showing {currentCount} of {totalSubmissions} entries (Page {currentPage} of {totalPages})
      </span>
      <div className="flex gap-2 w-full sm:w-auto justify-center">
        <button
          disabled={currentPage <= 1 || loading}
          onClick={() => onPageChange(currentPage - 1)}
          className="flex-1 sm:flex-none px-4 py-2 min-h-[38px] bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 font-bold rounded-xl cursor-pointer transition-all whitespace-nowrap"
        >
          Previous
        </button>
        <button
          disabled={currentPage >= totalPages || loading}
          onClick={() => onPageChange(currentPage + 1)}
          className="flex-1 sm:flex-none px-4 py-2 min-h-[38px] bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 font-bold rounded-xl cursor-pointer transition-all whitespace-nowrap"
        >
          Next
        </button>
      </div>
    </div>
  );
};
