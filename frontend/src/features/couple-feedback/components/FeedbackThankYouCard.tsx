'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircleIcon, StarIcon, CameraIcon } from '../../../components/Icons';

interface FeedbackThankYouCardProps {
  coupleName: string;
  inquiryId: string;
  overallRating: number;
}

export function FeedbackThankYouCard({
  coupleName,
  inquiryId,
  overallRating
}: FeedbackThankYouCardProps) {
  return (
    <div className="p-8 sm:p-12 text-center space-y-6">
      <div className="w-18 h-18 bg-emerald-50 text-emerald-700 border-2 border-emerald-200 rounded-full flex items-center justify-center mx-auto shadow-sm">
        <CheckCircleIcon className="w-10 h-10" />
      </div>

      <div className="space-y-2">
        <h2 className="text-2xl font-serif font-black text-stone-900">
          આપનો દિલથી ખૂબ ખૂબ આભાર!
        </h2>
        <p className="text-xs sm:text-sm font-semibold text-rose-900">
          Thank You So Much, {coupleName}!
        </p>
        <p className="text-xs text-stone-600 max-w-md mx-auto leading-relaxed pt-1">
          આપનો પ્રતિભાવ અમારા માટે અત્યંત મહત્વનો છે. આપના વિચારો અને સૂચનો દ્વારા અમે ભવિષ્યના કપલ્સ માટે આ દામ્પત્ય યાત્રાને વધુ પ્રેરણાદાયી અને મજબૂત બનાવી શકીશું.
        </p>
      </div>

      {/* Confirmed Review Summary Pill */}
      <div className="p-4 bg-stone-50 border border-stone-200 rounded-2xl max-w-sm mx-auto text-xs text-stone-700 space-y-1">
        <span className="font-bold text-stone-900 block">Your Review Rating</span>
        <div className="flex items-center justify-center gap-1 text-amber-500 font-bold">
          {[...Array(overallRating)].map((_, i) => (
            <StarIcon key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
          ))}
          <span className="text-stone-800 ml-1 font-black">({overallRating} / 5 Stars)</span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2 max-w-md mx-auto">
        <Link
          href={`/gallery/${encodeURIComponent(inquiryId)}`}
          className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-rose-800 to-rose-900 hover:from-rose-900 hover:to-stone-900 text-white font-bold rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-2"
        >
          <CameraIcon className="w-4 h-4 text-rose-200" />
          <span>View Seminar Photos (ફોટા જુઓ)</span>
        </Link>

        <Link
          href="/"
          className="w-full sm:w-auto px-6 py-3 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold rounded-xl text-xs transition-colors border border-stone-300"
        >
          Return to Home
        </Link>
      </div>
    </div>
  );
}
