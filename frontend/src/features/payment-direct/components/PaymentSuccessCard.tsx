'use client';

import React from 'react';
import Link from 'next/link';
import { PaymentStatusResponse } from '../types';
import {
  CheckCircleIcon,
  UserIcon,
  PhoneIcon,
  CalendarIcon,
  TicketIcon
} from '../../../components/Icons';
import { formatIndianDate } from '@/utils/dateFormat';

interface PaymentSuccessCardProps {
  statusData: PaymentStatusResponse;
  coupleDisplayName: string;
}

export function PaymentSuccessCard({ statusData, coupleDisplayName }: PaymentSuccessCardProps) {
  return (
    <div className="bg-white border border-emerald-200 rounded-3xl p-8 md:p-10 shadow-2xl text-center space-y-6">
      <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
        <CheckCircleIcon className="w-8 h-8 text-emerald-600" />
      </div>
      <div>
        <span className="text-xs font-bold text-emerald-700 uppercase tracking-widest block mb-1">
          Payment Captured
        </span>
        <h1 className="text-2xl md:text-3xl font-extrabold text-stone-900">Pass Confirmed!</h1>
        <p className="text-stone-600 text-sm mt-2 font-medium">
          Your payment for <strong>{statusData.programName}</strong> is confirmed.
        </p>
      </div>

      {/* Prominent Registration Number Badge */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center space-y-1 shadow-2xs">
        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest block">
          રજીસ્ટ્રેશન નંબર (Registration Pass ID)
        </span>
        <span className="text-2xl sm:text-3xl font-mono font-bold text-slate-900 tracking-tight block select-all">
          {statusData.inquiryId}
        </span>
        <span className="text-[10px] text-slate-500 block font-medium">
          Save this ID for reference &amp; venue check-in
        </span>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-xs space-y-2.5">
        <div className="flex justify-between items-center">
          <span className="text-slate-500 font-medium flex items-center gap-1.5">
            <UserIcon className="w-3.5 h-3.5 text-slate-400" />
            <span>Couple Name:</span>
          </span>
          <span className="font-bold text-slate-900">{coupleDisplayName}</span>
        </div>
        {statusData.phoneNumber && (
          <div className="flex justify-between items-center">
            <span className="text-slate-500 font-medium flex items-center gap-1.5">
              <PhoneIcon className="w-3.5 h-3.5 text-slate-400" />
              <span>Mobile Number:</span>
            </span>
            <span className="font-semibold text-slate-900">{statusData.phoneNumber}</span>
          </div>
        )}
        <div className="flex justify-between items-center">
          <span className="text-slate-500 font-medium flex items-center gap-1.5">
            <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
            <span>Event Date:</span>
          </span>
          <span className="font-semibold text-slate-900">
            {formatIndianDate(statusData.programDate)}
          </span>
        </div>
      </div>

      <Link
        href={`/pass/${statusData.inquiryId}`}
        className="inline-flex items-center justify-center gap-2 w-full py-3.5 sm:py-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl transition-colors text-center cursor-pointer shadow-sm text-sm"
      >
        <TicketIcon className="w-4 h-4 text-slate-300" />
        <span>View &amp; Download Pass</span>
      </Link>
    </div>
  );
}
