'use client';

import React from 'react';
import Link from 'next/link';
import { ProgramDetail } from '../types';
import { CheckCircleIcon, TicketIcon } from '../../../components/Icons';
import { formatIndianDate } from '@/utils/dateFormat';

interface PaymentSuccessViewProps {
  createdInquiryId: string;
  event: ProgramDetail;
  husbandName: string;
  wifeName: string;
  surname: string;
}

export function PaymentSuccessView({
  createdInquiryId,
  event,
  husbandName,
  wifeName,
  surname
}: PaymentSuccessViewProps) {
  return (
    <div className="bg-white border border-emerald-200 rounded-3xl p-8 md:p-12 shadow-2xl text-center space-y-6 max-w-2xl mx-auto animate-fade-in">
      <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto text-3xl font-bold">
        <CheckCircleIcon className="w-8 h-8 text-emerald-600" />
      </div>
      <div>
        <span className="text-xs font-bold text-emerald-700 uppercase tracking-widest block mb-1">
          Registration Confirmed
        </span>
        <h2 className="text-3xl font-extrabold text-stone-900">Payment Successful!</h2>
        <p className="text-stone-600 text-sm mt-2 font-medium">
          Your registration for <strong>{event.name}</strong> has been successfully confirmed and your couple pass is ready.
        </p>
      </div>

      {/* Prominent Registration Number Badge */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center space-y-1 shadow-2xs">
        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest block">
          તમારો રજીસ્ટ્રેશન નંબર (Registration Pass ID)
        </span>
        <span className="text-2xl sm:text-3xl font-mono font-bold text-slate-900 tracking-tight block select-all">
          {createdInquiryId}
        </span>
        <span className="text-xs text-slate-500 block font-medium">
          Save this ID for reference &amp; check-in at the seminar venue.
        </span>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left space-y-2">
        <div className="flex justify-between text-xs sm:text-sm">
          <span className="text-slate-500 font-medium">Event:</span>
          <span className="font-bold text-slate-900">{event.name}</span>
        </div>
        <div className="flex justify-between text-xs sm:text-sm">
          <span className="text-slate-500 font-medium">Date &amp; Time:</span>
          <span className="font-semibold text-slate-900">
            {formatIndianDate(event.date)} at {event.time}
          </span>
        </div>
        <div className="flex justify-between text-xs sm:text-sm">
          <span className="text-slate-500 font-medium">Couple:</span>
          <span className="font-semibold text-slate-900">
            {husbandName} &amp; {wifeName} {surname}
          </span>
        </div>
      </div>

      <div className="pt-2 flex flex-col sm:flex-row gap-3">
        <Link
          href={`/pass/${createdInquiryId}`}
          className="flex-1 py-3.5 sm:py-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl transition-colors text-center inline-flex items-center justify-center gap-2 cursor-pointer text-sm shadow-sm"
        >
          <TicketIcon className="w-4 h-4 text-slate-300" />
          <span>View &amp; Download Couple Pass</span>
        </Link>
        <Link
          href="/"
          className="py-3.5 px-6 border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl transition-colors text-center text-sm"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
