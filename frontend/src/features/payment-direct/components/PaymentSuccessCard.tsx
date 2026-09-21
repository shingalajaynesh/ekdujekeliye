'use client';

import React, { useState, useEffect } from 'react';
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
  const [seconds, setSeconds] = useState(3);

  useEffect(() => {
    if (!statusData?.inquiryId) return;
    const interval = setInterval(() => {
      setSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          window.location.href = `/pass/${encodeURIComponent(statusData.inquiryId)}`;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [statusData?.inquiryId]);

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

        {/* Auto Redirect Countdown Pill */}
        <div className="mt-3 inline-flex items-center gap-2 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3.5 py-1.5 rounded-full text-xs font-semibold animate-pulse">
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Redirecting to your entry pass in {seconds}s...</span>
        </div>
      </div>

      {/* Prominent Registration Number Badge */}
      <div className="bg-gradient-to-r from-amber-50 via-rose-50 to-amber-50 border border-amber-300 rounded-2xl p-4 text-center space-y-1 shadow-inner">
        <span className="text-[11px] font-bold text-amber-900 uppercase tracking-widest block">
          રજીસ્ટ્રેશન નંબર (Registration Pass ID)
        </span>
        <span className="text-2xl sm:text-3xl font-extrabold text-amber-700 tracking-tight block select-all">
          {statusData.inquiryId}
        </span>
        <span className="text-[10px] text-stone-600 block font-medium">
          Save this ID for reference &amp; venue check-in
        </span>
      </div>

      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 text-left text-xs space-y-2.5">
        <div className="flex justify-between items-center">
          <span className="text-stone-500 font-medium flex items-center gap-1.5">
            <UserIcon className="w-3.5 h-3.5 text-stone-400" />
            <span>Couple Name:</span>
          </span>
          <span className="font-bold text-stone-900">{coupleDisplayName}</span>
        </div>
        {statusData.phoneNumber && (
          <div className="flex justify-between items-center">
            <span className="text-stone-500 font-medium flex items-center gap-1.5">
              <PhoneIcon className="w-3.5 h-3.5 text-stone-400" />
              <span>Mobile Number:</span>
            </span>
            <span className="font-bold text-stone-900">{statusData.phoneNumber}</span>
          </div>
        )}
        <div className="flex justify-between items-center">
          <span className="text-stone-500 font-medium flex items-center gap-1.5">
            <CalendarIcon className="w-3.5 h-3.5 text-stone-400" />
            <span>Event Date:</span>
          </span>
          <span className="font-semibold text-stone-900">
            {formatIndianDate(statusData.programDate)}
          </span>
        </div>
      </div>

      <Link
        href={`/pass/${statusData.inquiryId}`}
        className="inline-flex items-center justify-center gap-2 w-full py-4 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold rounded-2xl transition-all shadow-xl shadow-rose-600/25 text-center cursor-pointer"
      >
        <TicketIcon className="w-4 h-4" />
        <span>View &amp; Download Pass</span>
      </Link>
    </div>
  );
}
