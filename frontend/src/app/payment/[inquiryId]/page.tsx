'use client';

import React, { Suspense } from 'react';
import { DirectPaymentPage } from '@/features/payment-direct/DirectPaymentPage';
import { formatIndianDate } from '@/utils/dateFormat';

export { formatIndianDate };

export default function PaymentRetryRoutePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-rose-600/20 border-t-rose-600 rounded-full animate-spin" />
            <p className="text-sm font-semibold tracking-wide text-rose-700">
              Loading Payment Gateway...
            </p>
          </div>
        </div>
      }
    >
      <DirectPaymentPage />
    </Suspense>
  );
}
