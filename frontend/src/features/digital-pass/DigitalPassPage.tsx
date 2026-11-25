'use client';

import React from 'react';
import Link from 'next/link';
import { useDigitalPass } from './hooks/useDigitalPass';
import { PassCard } from './components/PassCard';
import { PassActions } from './components/PassActions';
import { SaveToGalleryModal } from './components/SaveToGalleryModal';
import { AlertTriangleIcon, SparklesIcon } from '../../components/Icons';

export function DigitalPassPage() {
  const {
    inquiryId,
    pass,
    loading,
    error,
    qrDataUrl,
    downloading,
    downloadSuccess,
    passImageDataUrl,
    showSaveModal,
    setShowSaveModal,
    isIos,
    handleDownloadPass,
    handleDownloadInvitation,
    triggerDirectDownload
  } = useDigitalPass();

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#FAF9F6] flex flex-col items-center justify-center p-4 text-stone-900">
        <div className="w-10 h-10 border-4 border-rose-600 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-stone-700">Loading your Digital Entry Pass...</p>
      </div>
    );
  }

  if (error || !pass) {
    const isPaymentPending = error && (error.toLowerCase().includes('payment') || error.toLowerCase().includes('pending') || error.toLowerCase().includes('not active'));

    return (
      <div className="min-h-dvh bg-[#FAF9F6] flex flex-col items-center justify-center p-4 text-stone-900">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-xl">
          <div className={`w-14 h-14 ${isPaymentPending ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-rose-50 text-rose-600 border-rose-200'} border rounded-2xl flex items-center justify-center mx-auto`}>
            <AlertTriangleIcon className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-stone-900 tracking-tight">
            {isPaymentPending ? 'Payment Verification Pending' : 'Pass Not Available'}
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            {isPaymentPending
              ? 'Your registration has been recorded, but payment has not been completed yet. Please complete your payment to activate your entry pass.'
              : (error || 'The requested digital pass could not be found.')}
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
            {isPaymentPending ? (
              <a
                href={`/payment/${encodeURIComponent(inquiryId)}`}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-gradient-to-r from-amber-600 via-rose-600 to-amber-700 hover:from-amber-700 hover:to-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-600/20"
              >
                Complete Payment Now →
              </a>
            ) : (
              <a
                href={`/login?redirect=${typeof window !== 'undefined' ? encodeURIComponent(window.location.pathname + window.location.search) : ''}`}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-rose-600/20"
              >
                Sign In with WhatsApp
              </a>
            )}
            <a
              href="/"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold transition-all"
            >
              Return to Home
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#FAF9F6] text-stone-900 flex flex-col items-center justify-start sm:justify-center p-3 sm:p-6 pb-safe print:bg-white print:text-black print:p-0">
      {/* Top Quick Navigation Strip */}
      <div className="w-full max-w-md mb-3 flex items-center justify-between gap-2 print:hidden">
        <Link
          href="/"
          className="text-xs font-bold text-stone-600 hover:text-stone-900 inline-flex items-center gap-1 min-h-[38px] px-2 -ml-2 rounded-xl hover:bg-stone-100 transition-colors"
        >
          ← Home
        </Link>
        <Link
          href={`/invitation/${encodeURIComponent(pass.inquiryId)}`}
          className="text-xs font-bold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 min-h-[38px] rounded-xl inline-flex items-center gap-1.5 transition-all"
        >
          <SparklesIcon className="w-3.5 h-3.5" />
          <span>Invitation Card</span>
        </Link>
      </div>

      {/* Mobile-First Digital Pass Card */}
      <PassCard pass={pass} qrDataUrl={qrDataUrl} />

      {/* Action Footer */}
      <PassActions
        downloading={downloading}
        downloadSuccess={downloadSuccess}
        onDownloadPass={handleDownloadPass}
        onDownloadInvitation={handleDownloadInvitation}
      />

      {/* Save to Photos & Gallery Modal (Universal for Android & iOS) */}
      <SaveToGalleryModal
        show={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        isIos={isIos}
        passImageDataUrl={passImageDataUrl}
        inquiryId={pass.inquiryId}
        onTriggerDownload={triggerDirectDownload}
      />

      {/* Brand Watermark */}
      <div className="mt-4 text-center text-xs text-stone-500 font-medium print:hidden">
        &copy; {new Date().getFullYear()} Ek Duje Ke Liye &bull; All Rights Reserved
      </div>
    </div>
  );
}
