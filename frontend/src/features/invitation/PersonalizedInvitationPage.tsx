'use client';

import React from 'react';
import Link from 'next/link';
import { usePersonalizedInvitation } from './hooks/usePersonalizedInvitation';
import { InvitationHeader } from './components/InvitationHeader';
import { InvitationCardPreview } from './components/InvitationCardPreview';
import { PhotoAdjustmentControls } from './components/PhotoAdjustmentControls';
import { EventScheduleInfo } from './components/EventScheduleInfo';
import { InvitationActions } from './components/InvitationActions';
import { SaveInvitationModal } from './components/SaveInvitationModal';
import { AlertTriangleIcon } from '../../components/Icons';

export function PersonalizedInvitationPage() {
  const {
    inquiryId,
    submission,
    loading,
    error,
    hasAdjusted,
    setHasAdjusted,
    canvasDataUrl,
    useCanvasDirectly,
    userZoom,
    setUserZoom,
    userOffsetX,
    setUserOffsetX,
    userOffsetY,
    setUserOffsetY,
    savingAdjustments,
    saveSuccessMessage,
    downloadingCard,
    showSaveModal,
    setShowSaveModal,
    modalCardImageUrl,
    isIos,
    setCanvasRef,
    handleSaveAdjustments,
    handleDownloadCard,
    handleShareWhatsApp,
    triggerDirectDownload
  } = usePersonalizedInvitation();

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#FAF9F6] flex flex-col items-center justify-center p-4 text-stone-900">
        <div className="w-10 h-10 border-4 border-rose-600 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-stone-700">
          Loading your Personalized Invitation Card...
        </p>
      </div>
    );
  }

  if (error || !submission) {
    return (
      <div className="min-h-dvh bg-[#FAF9F6] flex flex-col items-center justify-center p-4 text-stone-900">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-xl">
          <div className="w-14 h-14 bg-rose-50 text-rose-600 border border-rose-200 rounded-2xl flex items-center justify-center mx-auto">
            <AlertTriangleIcon className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-stone-900 tracking-tight">
            Invitation Card Not Available
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            {error || 'The requested registration or invitation card could not be loaded.'}
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
            <Link
              href={`/login?redirect=${typeof window !== 'undefined' ? encodeURIComponent(window.location.pathname + window.location.search) : ''}`}
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-rose-600/20"
            >
              Sign In with WhatsApp
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold transition-all"
            >
              Return to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const coupleDisplayName =
    `${submission.husbandName || ''} & ${submission.wifeName || ''} ${submission.surname || ''}`.trim() ||
    'Respected Couple';

  return (
    <div className="min-h-dvh bg-[#FAF9F6] text-stone-900 flex flex-col items-center justify-start sm:justify-center p-3 sm:p-6 pb-safe print:bg-white print:text-black">
      {/* Top Breadcrumb & Actions Bar */}
      <InvitationHeader inquiryId={inquiryId} />

      {/* Main Studio Card Container: Stacked on Mobile, 2-Column Presentation Studio on Desktop */}
      <div className="w-full max-w-md lg:max-w-4xl bg-white text-stone-900 rounded-3xl shadow-2xl overflow-hidden border border-stone-200/90 p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
        <div className="lg:col-span-5 flex flex-col items-center space-y-3 w-full">
          <InvitationCardPreview
            setCanvasRef={setCanvasRef}
            useCanvasDirectly={useCanvasDirectly}
            hasAdjusted={hasAdjusted}
            canvasDataUrl={canvasDataUrl}
            submission={submission}
            coupleDisplayName={coupleDisplayName}
            userOffsetX={userOffsetX}
            setUserOffsetX={setUserOffsetX}
            userOffsetY={userOffsetY}
            setUserOffsetY={setUserOffsetY}
            setHasAdjusted={setHasAdjusted}
          />
        </div>

        <div className="lg:col-span-7 space-y-4 w-full">
          <PhotoAdjustmentControls
            userZoom={userZoom}
            setUserZoom={setUserZoom}
            userOffsetX={userOffsetX}
            setUserOffsetX={setUserOffsetX}
            userOffsetY={userOffsetY}
            setUserOffsetY={setUserOffsetY}
            setHasAdjusted={setHasAdjusted}
            handleSaveAdjustments={handleSaveAdjustments}
            savingAdjustments={savingAdjustments}
            saveSuccessMessage={saveSuccessMessage}
          />

          <EventScheduleInfo submission={submission} />

          <InvitationActions
            downloadingCard={downloadingCard}
            handleDownloadCard={handleDownloadCard}
            handleShareWhatsApp={handleShareWhatsApp}
            inquiryId={inquiryId}
          />
        </div>
      </div>

      <SaveInvitationModal
        show={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        isIos={isIos}
        modalCardImageUrl={modalCardImageUrl}
        inquiryId={submission.inquiryId}
        onTriggerDownload={triggerDirectDownload}
      />

      {/* Brand Footer */}
      <div className="mt-4 text-center text-xs text-stone-500 font-medium print:hidden">
        &copy; {new Date().getFullYear()} Ek Duje Ke Liye &bull; All Rights Reserved
      </div>
    </div>
  );
}
