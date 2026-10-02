'use client';

import React from 'react';
import Link from 'next/link';
import { useDirectPayment } from './hooks/useDirectPayment';
import { PaymentHeader } from './components/PaymentHeader';
import { PaymentSuccessCard } from './components/PaymentSuccessCard';
import { PaymentPendingCard } from './components/PaymentPendingCard';
import { UpgradePaymentCard } from './components/UpgradePaymentCard';
import { PaymentFooter } from './components/PaymentFooter';
import { PhonePeQrModal } from '../event-registration/components/PhonePeQrModal';

export function DirectPaymentPage() {
  const {
    statusData,
    setStatusData,
    loading,
    error,
    paying,
    paySuccess,
    setPaySuccess,
    redirectCountdown,
    coupleDisplayName,
    phonePeModalOpen,
    setPhonePeModalOpen,
    isPhonePeEvent,
    openRazorpayCheckout,
    handlePayNow,
    handleUnpaidTierChange,
    isUpgradeFlow,
    targetTier,
    deltaAmount,
    upgradedInquiryId,
    handlePayUpgrade
  } = useDirectPayment();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-rose-600/20 border-t-rose-600 rounded-full animate-spin" />
          <p className="text-sm font-semibold tracking-wide text-rose-700">
            Checking Registration &amp; Payment Status...
          </p>
        </div>
      </div>
    );
  }

  if (error || !statusData) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-3xl p-8 shadow-xl text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto text-2xl font-bold">
            !
          </div>
          <h2 className="text-2xl font-extrabold text-stone-900">Record Not Found</h2>
          <p className="text-sm text-stone-600 leading-relaxed font-medium">
            {error || 'We could not find this registration inquiry.'}
          </p>
          <Link
            href="/"
            className="inline-block w-full py-3.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold rounded-2xl transition-all shadow-md shadow-rose-600/25"
          >
            ← Return to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex flex-col justify-between font-sans">
      <PaymentHeader />

      <main className="flex-grow max-w-xl mx-auto px-4 sm:px-6 py-8 sm:py-10 w-full z-10 flex flex-col justify-center">
        {isUpgradeFlow ? (
          <UpgradePaymentCard
            statusData={statusData}
            coupleDisplayName={coupleDisplayName}
            targetTier={targetTier}
            deltaAmount={deltaAmount}
            paying={paying}
            error={error}
            onPayUpgrade={handlePayUpgrade}
            paySuccess={paySuccess}
            upgradedInquiryId={upgradedInquiryId}
          />
        ) : paySuccess || statusData.passAvailable ? (
          <PaymentSuccessCard statusData={statusData} coupleDisplayName={coupleDisplayName} />
        ) : (
          <PaymentPendingCard
            statusData={statusData}
            coupleDisplayName={coupleDisplayName}
            error={error}
            paying={paying}
            redirectCountdown={redirectCountdown}
            handlePayNow={handlePayNow}
            isPhonePeEvent={isPhonePeEvent}
            onTierChange={handleUnpaidTierChange}
          />
        )}
      </main>

      {statusData && (
        <PhonePeQrModal
          isOpen={phonePeModalOpen}
          onClose={() => setPhonePeModalOpen(false)}
          inquiryId={statusData.inquiryId}
          coupleName={coupleDisplayName}
          phoneNumber={statusData.phoneNumber}
          eventName={statusData.programName}
          initialAmount={statusData.amount || statusData.price || 1500}
          initialZoneName={statusData.zoneName}
          initialGate={statusData.gate}
          onPaymentSuccess={() => {
            setPhonePeModalOpen(false);
            setPaySuccess(true);
            setStatusData((prev) =>
              prev ? { ...prev, passAvailable: true, paymentStatus: 'captured' } : null
            );
            window.location.href = `/pass/${encodeURIComponent(statusData.inquiryId)}`;
          }}
          onFallbackRazorpay={() => {
            setPhonePeModalOpen(false);
            openRazorpayCheckout();
          }}
        />
      )}

      <PaymentFooter />
    </div>
  );
}
