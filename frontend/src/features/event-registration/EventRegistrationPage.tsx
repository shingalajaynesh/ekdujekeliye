'use client';

import React from 'react';
import Link from 'next/link';
import { useEventRegistration } from './hooks/useEventRegistration';
import { EventHeader } from './components/EventHeader';
import { EventFooter } from './components/EventFooter';
import { EventDetailsCard } from './components/EventDetailsCard';
import { RegistrationForm } from './components/RegistrationForm';
import { EarlyRegistrationSuccessView } from './components/EarlyRegistrationSuccessView';
import { PaymentSuccessView } from './components/PaymentSuccessView';
import { PaymentPendingView } from './components/PaymentPendingView';
import { GuinnessCountdownTimer } from '../../components/GuinnessCountdownTimer';
import { ManishVoicePlayer } from '../public-home/components/ManishVoicePlayer';
import { BuildingIcon, AlertTriangleIcon } from '../../components/Icons';

export function EventRegistrationPage() {
  const {
    event,
    loading,
    error,
    husbandName,
    setHusbandName,
    husbandMobile,
    setHusbandMobile,
    husbandEmail,
    setHusbandEmail,
    wifeName,
    setWifeName,
    wifeMobile,
    setWifeMobile,
    wifeEmail,
    setWifeEmail,
    surname,
    setSurname,
    phoneNumber,
    setPhoneNumber,
    anniversaryDate,
    setAnniversaryDate,
    primaryContact,
    setPrimaryContact,
    whatsappOptIn,
    setWhatsappOptIn,
    couplePhotoPreview,
    handlePhotoChange,
    fileInputRef,
    selectedZoneId,
    setSelectedZoneId,
    selectedZone,
    effectivePrice,
    referralCode,
    ambassadorInfo,
    ambassadorError,
    isAmbassadorLoading,
    trackingLinkInfo,
    promoCode,
    setPromoCode,
    appliedPromo,
    discountAmount,
    isVerifyingPromo,
    validateAndApply,
    removePromoCode,
    submitting,
    paymentStatus,
    setPaymentStatus,
    createdInquiryId,
    createdCustomerToken,
    errorMessage,
    phonePeModalOpen,
    setPhonePeModalOpen,
    openRazorpayFallback,
    initiatePaymentForInquiry,
    checkPaymentStatus,
    handleSubmit
  } = useEventRegistration();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-rose-600/20 border-t-rose-600 rounded-full animate-spin" />
          <p className="text-sm font-semibold tracking-wide text-rose-700">Loading Event Details...</p>
        </div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-3xl p-8 shadow-xl text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto text-2xl font-bold">
            !
          </div>
          <h2 className="text-2xl font-extrabold text-stone-900">Event Not Found</h2>
          <p className="text-sm text-stone-600 leading-relaxed font-medium">
            {error || 'This event is either completed, unavailable, or the URL is incorrect.'}
          </p>
          <Link
            href="/"
            className="inline-block w-full py-3.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold rounded-2xl transition-all shadow-md shadow-rose-600/25"
          >
            ← View All Upcoming Events
          </Link>
        </div>
      </div>
    );
  }

  const isAmbassadorHousefull = Boolean(
    ambassadorInfo && (
      (ambassadorInfo as any).isHousefull === true ||
      (ambassadorInfo as any).status === 'HOUSEFULL' ||
      ((ambassadorInfo as any).allocatedSeats > 0 &&
       (ambassadorInfo as any).registeredCount >= (ambassadorInfo as any).allocatedSeats)
    )
  );

  const isAmbassadorInactiveOrDeleted = Boolean(!isAmbassadorLoading && referralCode && ambassadorError);

  const isEventCompleted = event.status === 'completed' || event.status === 'archived' || (event as any).isCompleted === true;

  const isClosed =
    event.status === 'housefull' ||
    event.isHousefull === true ||
    event.status === 'registration_closed' ||
    event.status === 'completed' ||
    event.status === 'archived' ||
    event.isInquiryClosed === true ||
    event.isRegistrationOpen === false ||
    (event as any).isClosed === true ||
    isEventCompleted ||
    isAmbassadorHousefull;

  const isEarlyReg = Boolean(event.earlyRegistrationMode || event.isPaymentEnabled === false);
  const price = effectivePrice !== undefined ? effectivePrice : (event.price !== undefined ? event.price : 1500);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex flex-col justify-between font-sans">
      <EventHeader />

      <main className={`flex-grow mx-auto px-4 sm:px-6 py-8 sm:py-10 w-full z-10 ${event.isMegaEvent ? 'max-w-7xl' : 'max-w-5xl'}`}>
        {(event.isRecordAttempt || event.isGuinnessAttempt || event.slug === 'couple-seminar-25-october-2026' || event.isMegaEvent) &&
          !isEventCompleted &&
          paymentStatus !== 'success' &&
          paymentStatus !== 'early_received' && (
            <div className="mb-6 sm:mb-8 space-y-4">
              <div className="flex justify-center sm:justify-start">
                <ManishVoicePlayer />
              </div>
              <GuinnessCountdownTimer variant="event-page" />
            </div>
          )}

        {isEventCompleted && paymentStatus !== 'success' && paymentStatus !== 'early_received' && (
          <div className="mb-6 p-6 sm:p-8 bg-amber-50 border-2 border-amber-300 rounded-3xl text-center space-y-3 shadow-sm">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-full uppercase tracking-wider">
              <BuildingIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Event Concluded / કાર્યક્રમ સંપન્ન થયો</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-stone-900">
              {event.name}
            </h2>
            <p className="text-xs sm:text-sm text-stone-700 max-w-2xl mx-auto font-medium leading-relaxed">
              આ મેગા સેમિનાર ૨૫ ઓક્ટોબર ૨૦૨૬ ના રોજ પંડિત દિનદયાળ ઉપાધ્યાય ઇન્ડોર સ્ટેડિયમ, સુરત ખાતે સફળતાપૂર્વક સંપન્ન થઈ ગયેલ છે. આ કાર્યક્રમના નવા રજીસ્ટ્રેશન હવે બંધ છે. આગામી કાર્યક્રમો માટે નીચે આપેલ બટન પર ક્લિક કરો.
            </p>
            <div className="pt-2">
              <Link
                href="/links"
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-xs font-bold rounded-2xl transition-all shadow-md shadow-rose-600/25"
              >
                <span>આગામી સેમિનાર જુઓ (View Upcoming Seminars)</span>
                <span>&rarr;</span>
              </Link>
            </div>
          </div>
        )}

        {paymentStatus === 'early_received' && createdInquiryId && (
          <EarlyRegistrationSuccessView
            createdInquiryId={createdInquiryId}
            event={event}
            husbandName={husbandName}
            wifeName={wifeName}
            surname={surname}
          />
        )}

        {paymentStatus === 'success' && createdInquiryId && (
          <PaymentSuccessView
            createdInquiryId={createdInquiryId}
            event={event}
            husbandName={husbandName}
            wifeName={wifeName}
            surname={surname}
            phoneNumber={phoneNumber || husbandMobile || wifeMobile}
          />
        )}

        {paymentStatus === 'pending' && createdInquiryId && (
          <PaymentPendingView
            createdInquiryId={createdInquiryId}
            createdCustomerToken={createdCustomerToken}
            price={price}
            errorMessage={errorMessage}
            submitting={submitting}
            event={event}
            husbandName={husbandName}
            wifeName={wifeName}
            surname={surname}
            phoneNumber={phoneNumber || husbandMobile || wifeMobile}
            onRetryPayment={() =>
              initiatePaymentForInquiry(createdInquiryId, createdCustomerToken || undefined)
            }
            onCheckStatus={() => checkPaymentStatus(createdInquiryId)}
          />
        )}

        {paymentStatus !== 'success' &&
          paymentStatus !== 'pending' &&
          paymentStatus !== 'early_received' && (
            isAmbassadorInactiveOrDeleted ? (
              <div className="max-w-2xl mx-auto my-8 p-8 bg-amber-50 border-2 border-amber-300 rounded-3xl shadow-sm text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto font-black">
                  <AlertTriangleIcon className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-black text-amber-950">
                  Ambassador Link Inactive or Deleted
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-amber-900 leading-relaxed">
                  આ એમ્બેસેડર રેફરલ લિંક (<span className="font-mono font-bold text-amber-950 underline">{referralCode}</span>) હવે સક્રિય નથી અથવા સિસ્ટમમાંથી ડિલીટ કરવામાં આવી છે.
                </p>
                <p className="text-xs text-amber-800/80">
                  (This ambassador referral link is inactive or has been removed. You can continue to standard public registration below).
                </p>
                <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== 'undefined') {
                        const url = new URL(window.location.href);
                        url.searchParams.delete('ref');
                        url.searchParams.delete('referrer');
                        url.searchParams.delete('referral');
                        window.location.href = url.pathname + (url.search ? url.search : '');
                      }
                    }}
                    className="w-full sm:w-auto px-6 py-3 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-2xl transition-all shadow-md"
                  >
                    સામાન્ય પબ્લિક રજીસ્ટ્રેશન ચાલુ રાખો (Public Registration) &rarr;
                  </button>
                  <Link
                    href="/"
                    className="w-full sm:w-auto px-6 py-3 bg-white border border-stone-300 hover:bg-stone-50 text-stone-700 text-xs font-bold rounded-2xl transition-all"
                  >
                    ← મુખ્ય હોમપેજ
                  </Link>
                </div>
              </div>
            ) : (
              <div className={event.isMegaEvent ? 'block' : 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-start'}>
                {!event.isMegaEvent && <EventDetailsCard event={event} isEarlyReg={isEarlyReg} price={price} />}
                <RegistrationForm
                  isClosed={isClosed}
                  isCompleted={isEventCompleted}
                  isEarlyReg={isEarlyReg}
                  price={price}
                  submitting={submitting}
                  errorMessage={errorMessage}
                  husbandName={husbandName}
                  setHusbandName={setHusbandName}
                  husbandMobile={husbandMobile}
                  setHusbandMobile={setHusbandMobile}
                  husbandEmail={husbandEmail}
                  setHusbandEmail={setHusbandEmail}
                  wifeName={wifeName}
                  setWifeName={setWifeName}
                  wifeMobile={wifeMobile}
                  setWifeMobile={setWifeMobile}
                  wifeEmail={wifeEmail}
                  setWifeEmail={setWifeEmail}
                  surname={surname}
                  setSurname={setSurname}
                  phoneNumber={phoneNumber}
                  setPhoneNumber={setPhoneNumber}
                  anniversaryDate={anniversaryDate}
                  setAnniversaryDate={setAnniversaryDate}
                  primaryContact={primaryContact}
                  setPrimaryContact={setPrimaryContact}
                  whatsappOptIn={whatsappOptIn}
                  setWhatsappOptIn={setWhatsappOptIn}
                  couplePhotoPreview={couplePhotoPreview}
                  handlePhotoChange={handlePhotoChange}
                  fileInputRef={fileInputRef}
                  handleSubmit={handleSubmit}
                  hasZones={event.hasZones}
                  isRecordAttempt={event.isRecordAttempt || event.isGuinnessAttempt}
                  recordTitle={event.recordTitle}
                  isGuinnessAttempt={event.isGuinnessAttempt}
                  recordAttemptLogoUrl={event.recordAttemptLogoUrl}
                  isMegaEvent={event.isMegaEvent}
                  capacity={event.capacity}
                  zones={event.zones}
                  selectedZoneId={selectedZoneId}
                  setSelectedZoneId={setSelectedZoneId}
                  promoCode={promoCode}
                  setPromoCode={setPromoCode}
                  appliedPromo={appliedPromo}
                  discountAmount={discountAmount}
                  isVerifyingPromo={isVerifyingPromo}
                  validateAndApply={validateAndApply}
                  removePromoCode={removePromoCode}
                  ambassadorInfo={ambassadorInfo}
                  trackingLinkInfo={trackingLinkInfo}
                  referralCode={referralCode}
                  programId={event.id}
                />
              </div>
            )
          )}
      </main>

      <EventFooter />
    </div>
  );
}
