'use client';

import React from 'react';
import Link from 'next/link';
import { useCoupleFeedback } from './hooks/useCoupleFeedback';
import { FeedbackBanner } from './components/FeedbackBanner';
import { CoupleHeaderCard } from './components/CoupleHeaderCard';
import { FeedbackThankYouCard } from './components/FeedbackThankYouCard';
import { FeedbackForm } from './components/FeedbackForm';
import { AlertTriangleIcon } from '../../components/Icons';

export function CoupleFeedbackPage() {
  const {
    loading,
    error,
    data,
    overallRating,
    setOverallRating,
    connectionRating,
    setConnectionRating,
    selectedTakeaways,
    toggleTakeaway,
    venueRating,
    setVenueRating,
    recommendLevel,
    setRecommendLevel,
    feedbackText,
    setFeedbackText,
    isTestimonialAllowed,
    setIsTestimonialAllowed,
    submitting,
    submitted,
    handleSubmit
  } = useCoupleFeedback();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] flex flex-col items-center justify-center p-4 text-stone-800">
        <div className="w-10 h-10 border-3 border-rose-800 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs text-stone-600 font-bold tracking-wide">
          સેમિનાર પ્રતિભાવ ફોર્મ લોડ થઈ રહ્યું છે...
        </p>
        <p className="text-[11px] text-stone-400 font-medium mt-1">Loading Seminar Review Form...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] flex flex-col items-center justify-center p-4 text-stone-800">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-xl">
          <div className="w-14 h-14 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl flex items-center justify-center mx-auto">
            <AlertTriangleIcon className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-stone-900 tracking-tight">
            Feedback Form Not Available
          </h2>
          <p className="text-xs text-stone-600 leading-relaxed">
            {error || 'The requested feedback form link is invalid or has expired.'}
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-block px-5 py-2.5 bg-rose-800 hover:bg-rose-900 text-white rounded-xl text-xs font-bold transition-all shadow-md"
            >
              Return to Ek Duje Ke Liye
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-stone-900 py-8 px-4 sm:px-6 flex flex-col items-center justify-center select-none">
      {/* Luxury Traditional Container */}
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-xl overflow-hidden border border-rose-100/90 flex flex-col">
        <FeedbackBanner />
        <CoupleHeaderCard data={data} />

        {submitted ? (
          <FeedbackThankYouCard
            coupleName={data.coupleName}
            inquiryId={data.inquiryId}
            overallRating={overallRating}
          />
        ) : (
          <FeedbackForm
            overallRating={overallRating}
            setOverallRating={setOverallRating}
            connectionRating={connectionRating}
            setConnectionRating={setConnectionRating}
            selectedTakeaways={selectedTakeaways}
            toggleTakeaway={toggleTakeaway}
            venueRating={venueRating}
            setVenueRating={setVenueRating}
            recommendLevel={recommendLevel}
            setRecommendLevel={setRecommendLevel}
            feedbackText={feedbackText}
            setFeedbackText={setFeedbackText}
            isTestimonialAllowed={isTestimonialAllowed}
            setIsTestimonialAllowed={setIsTestimonialAllowed}
            submitting={submitting}
            handleSubmit={handleSubmit}
          />
        )}
      </div>
    </div>
  );
}
