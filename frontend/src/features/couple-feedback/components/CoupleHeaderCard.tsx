'use client';

import React from 'react';
import { UsersIcon, CalendarIcon, MapPinIcon } from '../../../components/Icons';
import { FeedbackData } from '../types';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';

interface CoupleHeaderCardProps {
  data: FeedbackData;
}

export function CoupleHeaderCard({ data }: CoupleHeaderCardProps) {
  return (
    <div className="px-6 py-4 bg-[#FDFBF7] border-b border-rose-100/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-800 flex items-center justify-center font-bold text-xs flex-shrink-0">
          <UsersIcon className="w-4 h-4" />
        </div>
        <div>
          <span className="text-[10px] text-stone-500 font-bold block uppercase tracking-wider">
            Respected Couple
          </span>
          <span className="font-extrabold text-stone-900 text-sm">
            {data.coupleName || `Inquiry #${data.inquiryId}`}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 text-stone-600 font-medium text-[11px] self-start sm:self-auto">
        {data.eventDate && (
          <span className="flex items-center gap-1">
            <CalendarIcon className="w-3.5 h-3.5 text-rose-800" />
            <span>{formatToDDMMYYYY(data.eventDate)}</span>
          </span>
        )}
        {data.eventVenue && (
          <span className="flex items-center gap-1">
            <MapPinIcon className="w-3.5 h-3.5 text-rose-800" />
            <span className="truncate max-w-[150px]">{data.eventVenue}</span>
          </span>
        )}
      </div>
    </div>
  );
}
