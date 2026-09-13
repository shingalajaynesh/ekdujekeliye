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

export function EventRegistrationPage() {
  const {
    event,
    loading,
    error,
    husbandName,
    setHusbandName,
    wifeName,
    setWifeName,
    surname,
    setSurname,
    phoneNumber,
    setPhoneNumber,
    whatsappOptIn,
    setWhatsappOptIn,
    couplePhotoPreview,
    handlePhotoChange,
    fileInputRef,
    submitting,
    paymentStatus,
    createdInquiryId,
    createdCustomerToken,
    errorMessage,
    initiatePaymentForInquiry,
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

  const isClosed =
    event.status === 'housefull' ||
    event.isHousefull === true ||
    event.status === 'registration_closed' ||
    event.isInquiryClosed === true;

  const isEarlyReg = Boolean(event.earlyRegistrationMode || event.isPaymentEnabled === false);
  const price = event.price !== undefined ? event.price : 1500;

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex flex-col justify-between font-sans">
      <EventHeader />

      <main className="flex-grow max-w-5xl mx-auto px-6 py-10 w-full z-10">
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
          />
        )}

        {paymentStatus === 'pending' && createdInquiryId && (
          <PaymentPendingView
            createdInquiryId={createdInquiryId}
            createdCustomerToken={createdCustomerToken}
            price={price}
            errorMessage={errorMessage}
            submitting={submitting}
            onRetryPayment={() =>
              initiatePaymentForInquiry(createdInquiryId, createdCustomerToken || undefined)
            }
          />
        )}

        {paymentStatus !== 'success' &&
          paymentStatus !== 'pending' &&
          paymentStatus !== 'early_received' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <EventDetailsCard event={event} isEarlyReg={isEarlyReg} price={price} />
              <RegistrationForm
                isClosed={isClosed}
                isEarlyReg={isEarlyReg}
                price={price}
                submitting={submitting}
                errorMessage={errorMessage}
                husbandName={husbandName}
                setHusbandName={setHusbandName}
                wifeName={wifeName}
                setWifeName={setWifeName}
                surname={surname}
                setSurname={setSurname}
                phoneNumber={phoneNumber}
                setPhoneNumber={setPhoneNumber}
                whatsappOptIn={whatsappOptIn}
                setWhatsappOptIn={setWhatsappOptIn}
                couplePhotoPreview={couplePhotoPreview}
                handlePhotoChange={handlePhotoChange}
                fileInputRef={fileInputRef}
                handleSubmit={handleSubmit}
              />
            </div>
          )}
      </main>

      <EventFooter />
    </div>
  );
}
