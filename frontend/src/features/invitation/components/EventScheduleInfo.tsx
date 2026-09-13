'use client';

import React from 'react';
import { SubmissionData } from '../types';
import { CalendarIcon, ClockIcon, MapPinIcon } from '../../../components/Icons';
import { formatToDDMMYYYY } from '@/utils/dateFormat';

interface EventScheduleInfoProps {
  submission: SubmissionData;
}

export function EventScheduleInfo({ submission }: EventScheduleInfoProps) {
  return (
    <div className="w-full bg-stone-50/80 border border-stone-200/80 rounded-2xl p-3 text-left space-y-1.5 text-xs text-stone-700">
      <div className="font-bold text-stone-900 text-xs leading-snug">
        {submission.program?.name || submission.programName || ''}
      </div>
      <div className="flex items-center gap-1.5 text-[11px] text-stone-600">
        <CalendarIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
        <span>{formatToDDMMYYYY(submission.program?.date || submission.programDate)}</span>
        <span className="text-stone-300">&bull;</span>
        <ClockIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
        <span>{submission.program?.time || submission.programTime || '8:30 PM'}</span>
      </div>
      <div className="flex items-start gap-1.5 text-[11px] text-stone-600">
        <MapPinIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0 mt-0.5" />
        <span className="leading-tight">{submission.program?.venue || submission.venue || ''}</span>
      </div>
    </div>
  );
}
