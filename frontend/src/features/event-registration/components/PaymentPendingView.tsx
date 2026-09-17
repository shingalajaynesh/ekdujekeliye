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

      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 text-left text-xs space-y-1.5">
        <p>
          <strong className="text-stone-500">Inquiry ID:</strong>{' '}
          <span className="text-amber-800 font-bold text-sm">{createdInquiryId}</span>
        </p>
        <p>
          <strong className="text-stone-500">Amount Due:</strong> ₹{price}
        </p>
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
