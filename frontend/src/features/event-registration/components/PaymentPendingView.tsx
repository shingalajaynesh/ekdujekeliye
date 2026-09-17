'use client';

import React from 'react';
import Link from 'next/link';
import { ClockIcon } from '../../../components/Icons';

interface PaymentPendingViewProps {
  createdInquiryId: string;
  createdCustomerToken: string | null;
  price: number;
  errorMessage: string | null;
  submitting: boolean;
  onRetryPayment: () => void;
  onCheckStatus?: () => void;
}

export function PaymentPendingView({
  createdInquiryId,
  price,
  errorMessage,
  submitting,
  onRetryPayment,
  onCheckStatus
}: PaymentPendingViewProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 md:p-10 shadow-sm text-center space-y-5 max-w-xl mx-auto">
      <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center mx-auto">
        <ClockIcon className="w-6 h-6 text-slate-700" />
      </div>
      <div>
        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
          Registration Saved
        </span>
        <h2 className="text-2xl font-bold text-slate-900">Payment Pending</h2>
        <p className="text-slate-600 text-xs mt-1.5 leading-relaxed font-medium">
          {errorMessage || 'Your registration details are securely saved, but payment has not been completed yet.'}
        </p>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-xs space-y-2">
        <div className="flex justify-between items-center">
          <span className="text-slate-500 font-medium">Inquiry ID:</span>
          <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
            {createdInquiryId}
          </span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-slate-500 font-medium">Amount Due:</span>
          <span className="text-base font-bold text-slate-900">₹{price}</span>
        </div>
      </div>

      <div className="pt-2 flex flex-col gap-2.5">
        <button
          onClick={onRetryPayment}
          disabled={submitting}
          className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-semibold rounded-xl transition-colors cursor-pointer text-sm shadow-xs"
        >
          {submitting ? 'Processing...' : `Complete Payment (₹${price})`}
        </button>

        {onCheckStatus && (
          <button
            onClick={onCheckStatus}
            disabled={submitting}
            className="w-full py-2.5 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl transition-colors border border-slate-300 cursor-pointer text-xs"
          >
            {submitting ? 'Checking...' : 'Check Payment Status (તપાસો પેમેન્ટ સ્ટેટસ)'}
          </button>
        )}

        <Link
          href={`/payment/${createdInquiryId}`}
          className="text-xs text-slate-600 hover:text-slate-900 transition-colors py-1.5 font-medium underline"
        >
          Save payment link for later →
        </Link>
      </div>
    </div>
  );
}
