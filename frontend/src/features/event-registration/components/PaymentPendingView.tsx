'use client';

import React from 'react';
import Link from 'next/link';
import { ClockIcon, UserIcon, PhoneIcon, CalendarIcon } from '../../../components/Icons';
import { ProgramDetail } from '../types';
import { formatIndianDate } from '@/utils/dateFormat';

interface PaymentPendingViewProps {
  createdInquiryId: string;
  createdCustomerToken: string | null;
  price: number;
  errorMessage: string | null;
  submitting: boolean;
  onRetryPayment: () => void;
  onCheckStatus?: () => void;
  event?: ProgramDetail;
  husbandName?: string;
  wifeName?: string;
  surname?: string;
  phoneNumber?: string;
}

export function PaymentPendingView({
  createdInquiryId,
  price,
  errorMessage,
  submitting,
  onRetryPayment,
  onCheckStatus,
  event,
  husbandName,
  wifeName,
  surname,
  phoneNumber
}: PaymentPendingViewProps) {
  const coupleDisplayName = [husbandName, wifeName].filter(Boolean).join(' & ') + (surname ? ` ${surname}` : '');

  return (
    <div className="bg-white border border-amber-300 rounded-3xl p-8 md:p-12 shadow-2xl text-center space-y-6 max-w-2xl mx-auto">
      <div className="w-16 h-16 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto text-3xl font-bold">
        <ClockIcon className="w-8 h-8 text-amber-600" />
      </div>
      <div>
        <span className="text-xs font-bold text-amber-800 uppercase tracking-widest block mb-1">
          Registration Saved
        </span>
        <h2 className="text-2xl md:text-3xl font-extrabold text-stone-900">Payment Incomplete</h2>
        <p className="text-stone-600 text-sm mt-2 leading-relaxed font-medium">
          {errorMessage || 'Your registration details are securely saved, but payment has not been completed yet.'}
        </p>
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

      {/* Registration Details Card */}
      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 sm:p-5 text-left text-xs space-y-2.5">
        {coupleDisplayName && (
          <div className="flex justify-between items-center">
            <span className="text-stone-500 font-medium flex items-center gap-1.5">
              <UserIcon className="w-3.5 h-3.5 text-stone-400" />
              <span>Couple Name:</span>
            </span>
            <span className="font-bold text-stone-900">{coupleDisplayName}</span>
          </div>
        )}

        {phoneNumber && (
          <div className="flex justify-between items-center">
            <span className="text-stone-500 font-medium flex items-center gap-1.5">
              <PhoneIcon className="w-3.5 h-3.5 text-stone-400" />
              <span>Mobile Number:</span>
            </span>
            <span className="font-bold text-stone-900">{phoneNumber}</span>
          </div>
        )}

        {event && (
          <>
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
          </>
        )}

        <div className="flex justify-between items-center pt-2 border-t border-stone-200/60">
          <span className="text-stone-500 font-bold uppercase tracking-wider">Amount Due:</span>
          <span className="text-base font-extrabold text-stone-900">₹{price}</span>
        </div>
      </div>

      <div className="pt-2 flex flex-col gap-3">
        <button
          onClick={onRetryPayment}
          disabled={submitting}
          className="w-full py-4 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold rounded-2xl transition-all shadow-xl shadow-rose-600/20 cursor-pointer text-sm md:text-base"
        >
          {submitting ? 'Processing...' : `Complete Payment (₹${price})`}
        </button>

        {onCheckStatus && (
          <button
            onClick={onCheckStatus}
            disabled={submitting}
            className="w-full py-3 bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold rounded-2xl transition-all border border-stone-300 cursor-pointer text-xs md:text-sm"
          >
            {submitting ? 'Checking...' : 'તપાસો પેમેન્ટ સ્ટેટસ (Check Payment Status)'}
          </button>
        )}

        <Link
          href={`/payment/${createdInquiryId}`}
          className="text-xs text-rose-700 hover:text-rose-800 transition-colors py-2 font-semibold"
        >
          Save payment link for later →
        </Link>
      </div>
    </div>
  );
}
