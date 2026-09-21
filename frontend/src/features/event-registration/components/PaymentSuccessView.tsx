'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ProgramDetail } from '../types';
import { CheckCircleIcon, TicketIcon, UserIcon, PhoneIcon, CalendarIcon } from '../../../components/Icons';
import { formatIndianDate } from '@/utils/dateFormat';

interface PaymentSuccessViewProps {
  createdInquiryId: string;
  event: ProgramDetail;
  husbandName: string;
  wifeName: string;
  surname: string;
  phoneNumber?: string;
}

export function PaymentSuccessView({
  createdInquiryId,
  event,
  husbandName,
  wifeName,
  surname,
  phoneNumber
}: PaymentSuccessViewProps) {
  const [seconds, setSeconds] = useState(3);

  useEffect(() => {
    if (!createdInquiryId) return;
    const interval = setInterval(() => {
      setSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          window.location.href = `/pass/${encodeURIComponent(createdInquiryId)}`;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [createdInquiryId]);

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

        {/* Auto Redirect Countdown Pill */}
        <div className="mt-3 inline-flex items-center gap-2 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3.5 py-1.5 rounded-full text-xs font-semibold animate-pulse">
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Redirecting to your digital pass in {seconds}s...</span>
        </div>
      </div>

      {/* Prominent Registration Number Badge */}
      <div className="bg-gradient-to-r from-amber-50 via-rose-50 to-amber-50 border border-amber-300 rounded-2xl p-5 text-center space-y-1 shadow-inner">
        <span className="text-[11px] font-bold text-amber-900 uppercase tracking-widest block">
          તમારો રજીસ્ટ્રેશન નંબર (Registration Pass ID)
        </span>
        <span className="text-3xl md:text-4xl font-extrabold text-amber-700 tracking-tight block select-all">
          {createdInquiryId}
        </span>
        <span className="text-xs text-stone-600 block font-medium">
          Save this ID for reference &amp; check-in at the seminar venue.
        </span>
      </div>

      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-5 text-left text-xs sm:text-sm space-y-2.5">
        <div className="flex justify-between items-center">
          <span className="text-stone-500 font-medium flex items-center gap-1.5">
            <UserIcon className="w-3.5 h-3.5 text-stone-400" />
            <span>Couple Name:</span>
          </span>
          <span className="font-bold text-stone-900">
            {husbandName} &amp; {wifeName} {surname}
          </span>
        </div>
        {phoneNumber && (
          <div className="flex justify-between items-center">
            <span className="text-stone-500 font-medium flex items-center gap-1.5">
              <PhoneIcon className="w-3.5 h-3.5 text-stone-400" />
              <span>Mobile Number:</span>
            </span>
            <span className="font-bold text-stone-900">{phoneNumber}</span>
          </div>
        )}
        <div className="flex justify-between items-center">
          <span className="text-stone-500 font-medium flex items-center gap-1.5">
            <CalendarIcon className="w-3.5 h-3.5 text-stone-400" />
            <span>Event Date:</span>
          </span>
          <span className="font-semibold text-stone-900">
            {formatIndianDate(event.date)} at {event.time}
          </span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-stone-500 font-medium">Event:</span>
          <span className="font-bold text-stone-900">{event.name}</span>
        </div>
      </div>

      <div className="pt-2 flex flex-col sm:flex-row gap-4">
        <Link
          href={`/pass/${createdInquiryId}`}
          className="flex-1 py-4 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold rounded-2xl transition-all shadow-xl shadow-rose-600/20 text-center inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <TicketIcon className="w-4 h-4" />
          <span>View &amp; Download Couple Pass</span>
        </Link>
        <Link
          href="/"
          className="py-4 px-6 border border-stone-300 hover:bg-stone-100 text-stone-700 font-bold rounded-2xl transition-all text-center text-sm"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
