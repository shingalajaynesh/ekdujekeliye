'use client';

import React from 'react';
import { Program } from '../../../../types';
import { formatToDDMMYYYY, parseDateToISO } from '../../../../utils/dateFormat';
import {
  CalendarIcon,
  BuildingIcon,
  PencilIcon,
  LayersIcon,
  TicketIcon,
  FileTextIcon,
  TrashIcon,
  SparklesIcon
} from '../../../../components/Icons';

interface EventCardProps {
  prog: Program;
  todayStr: string;
  duplicatingId: string | null;
  exportingPdfId: string | null;
  isSuperAdmin: boolean;
  canExportPdf?: boolean;
  onStartEdit: (prog: Program) => void;
  onDuplicate: (prog: Program) => void;
  onExportCheckInPdf: (prog: Program) => void;
  onDelete: (id: string, name: string) => void;
}

export const EventCard: React.FC<EventCardProps> = ({
  prog,
  todayStr,
  duplicatingId,
  exportingPdfId,
  isSuperAdmin,
  canExportPdf = true,
  onStartEdit,
  onDuplicate,
  onExportCheckInPdf,
  onDelete
}) => {
  const isTbd = prog.date === 'TBD' || prog.date === 'TBA' || prog.status === 'date_tba' || !prog.isDateFinal;
  const isoProgDate = parseDateToISO(prog.date);
  const isCompleted = prog.status === 'completed' || prog.status === 'archived' || (isoProgDate < todayStr && !isTbd);
  const capacity = prog.capacity && prog.capacity > 0 ? prog.capacity : 1000;
  const approved = prog.approvedCount ?? prog.bookingsCount ?? 0;
  const pending = prog.pendingCount ?? 0;
  const isCapacityReached = capacity > 0 && approved >= capacity;
  const isHousefull = isCapacityReached;
  const availableSlots = isHousefull ? 0 : Math.max(0, capacity - approved);
  const fillPercentage = Math.min(100, Math.round((approved / capacity) * 100));

  return (
    <div
      className={`bg-white border ${
        isHousefull
          ? 'border-rose-300 bg-rose-50/10 ring-1 ring-rose-300/40'
          : isCompleted
          ? 'border-stone-200 bg-stone-50/60'
          : 'border-stone-200 hover:border-rose-300 shadow-xs hover:shadow-md'
      } rounded-2xl p-4 sm:p-5 transition-all flex flex-col justify-between space-y-4`}
    >
      <div className="space-y-3">
        {/* Top Badge Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md border tracking-wider inline-block mb-1.5 bg-stone-100 text-stone-700 border-stone-200">
              {prog.city || 'Gujarat'}
            </span>
            <h3 className="font-extrabold text-stone-900 text-sm leading-snug break-words">
              {prog.name}
            </h3>
          </div>
          <span
            className={`text-[9px] font-extrabold uppercase px-2.5 py-1 rounded-lg border flex-shrink-0 whitespace-nowrap ${
              isHousefull
                ? 'bg-rose-600 text-white border-rose-700 shadow-xs animate-pulse'
                : isCompleted
                ? 'bg-stone-100 text-stone-600 border-stone-200'
                : isTbd
                ? 'bg-sky-50 text-sky-700 border-sky-200'
                : prog.status === 'registration_closed' || prog.isInquiryClosed
                ? 'bg-stone-600 text-white border-stone-700 shadow-xs'
                : prog.status === 'few_seats' || fillPercentage >= 85
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {isHousefull
              ? 'HOUSEFULL'
              : isCompleted
              ? 'COMPLETED'
              : isTbd
              ? 'Date TBA'
              : prog.status === 'registration_closed' || prog.isInquiryClosed
              ? 'CLOSED'
              : prog.status === 'few_seats' || fillPercentage >= 85
              ? 'FEW SEATS LEFT'
              : 'UPCOMING'}
          </span>
        </div>

        {/* Schedule & Venue Details */}
        <div className="space-y-1.5 text-xs text-stone-600">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-3.5 h-3.5 text-stone-400 flex-shrink-0" />
            <span className="font-medium text-stone-800">
              {isTbd ? 'Date to be announced' : `${formatToDDMMYYYY(prog.date)} (${prog.time || '8:30 PM'})`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <BuildingIcon className="w-3.5 h-3.5 text-stone-400 flex-shrink-0" />
            <span className="font-medium text-stone-800 truncate">
              {prog.venue || 'Venue to be announced'}
            </span>
          </div>
        </div>

        {/* Capacity & Booking Stats Box */}
        <div className="bg-stone-50 border border-stone-200/80 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-stone-700">Capacity &amp; Bookings:</span>
            <span className="font-extrabold text-stone-900">
              {approved} / {capacity} couples
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-stone-200 rounded-full h-2 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                fillPercentage >= 100
                  ? 'bg-rose-600'
                  : fillPercentage >= 85
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${fillPercentage}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-1 pt-1 text-[11px] text-center border-t border-stone-200/60 font-bold">
            <div className="text-emerald-700">✓ {approved} Confirmed</div>
            <div className="text-amber-700">⏳ {pending} Pending</div>
            <div className={isHousefull ? "text-rose-700 font-extrabold" : "text-emerald-700 font-extrabold"}>
              {availableSlots} Left
            </div>
          </div>
        </div>

        {/* Fee & Inquiries Details */}
        <div className="flex items-center justify-between text-xs px-1 text-stone-600 flex-wrap gap-1.5">
          <div className="flex items-center gap-1 font-bold text-stone-900">
            <span>Fee:</span>
            <span className="text-rose-700 font-extrabold">₹{prog.price !== undefined ? prog.price : 1500} INR</span>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {prog.visibleToStaff && (
              <span className="text-[10px] bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md border border-emerald-200 font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <span>Staff Portal Active</span>
              </span>
            )}
            {(prog.cardTemplate || prog.cardTemplateUrl) && (
              <span className="text-[10px] bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-200 font-bold flex items-center gap-1">
                <SparklesIcon className="w-3 h-3" />
                <span>Custom Card PNG</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Actions Footer */}
      <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onStartEdit(prog)}
            className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer min-h-[38px]"
          >
            <PencilIcon className="w-3.5 h-3.5 text-stone-600" />
            <span>Edit</span>
          </button>

          <button
            type="button"
            disabled={duplicatingId === prog.id}
            onClick={() => onDuplicate(prog)}
            className="px-2.5 py-2 bg-stone-50 hover:bg-stone-100 text-stone-700 font-bold text-xs rounded-xl border border-stone-200 flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 min-h-[38px]"
            title="Duplicate slot"
          >
            <LayersIcon className="w-3.5 h-3.5 text-stone-500" />
            <span>Copy</span>
          </button>

          {prog.slug && (
            <a
              href={`/event/${prog.slug}`}
              target="_blank"
              rel="noreferrer"
              className="p-2 text-stone-500 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors min-h-[38px] flex items-center justify-center"
              title="View Public Page"
            >
              <TicketIcon className="w-4 h-4" />
            </a>
          )}

          {canExportPdf && (
            <button
              type="button"
              disabled={exportingPdfId === prog.id}
              onClick={() => onExportCheckInPdf(prog)}
              className="px-2.5 py-2 bg-stone-50 hover:bg-rose-50 text-stone-700 hover:text-rose-700 font-bold text-xs rounded-xl border border-stone-200 hover:border-rose-200 flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 min-h-[38px]"
              title="Check-In PDF (50 tokens per sheet)"
            >
              <FileTextIcon className="w-3.5 h-3.5 text-rose-600" />
              <span>{exportingPdfId === prog.id ? 'Loading...' : 'Check-In PDF'}</span>
            </button>
          )}
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => onDelete(prog.id, prog.name)}
            className="p-2 text-stone-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors cursor-pointer min-h-[38px] flex items-center justify-center"
            title="Delete event slot"
          >
            <TrashIcon className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
