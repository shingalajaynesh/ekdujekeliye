'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircleIcon, ExternalLinkIcon, TicketIcon } from '@/components/Icons';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { SubmittedVipData } from '../types';

interface VipSuccessCardProps {
  submittedData: SubmittedVipData;
  categoryBadgeLabel: string;
  onReset: () => void;
}

export function VipSuccessCard({
  submittedData,
  categoryBadgeLabel,
  onReset
}: VipSuccessCardProps) {
  return (
    <div className="bg-white border border-emerald-200 rounded-3xl p-6 sm:p-10 md:p-12 shadow-2xl text-center space-y-6 max-w-2xl mx-auto animate-fade-in">
      <div className="w-16 h-16 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-700 flex items-center justify-center mx-auto text-3xl font-bold shadow-sm">
        <CheckCircleIcon className="w-9 h-9 text-emerald-700" />
      </div>

      <div className="space-y-2">
        <span className="px-3.5 py-1 bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold rounded-full uppercase tracking-wider inline-block">
          ✓ પાસ કન્ફર્મ &bull; Instant Confirmed VIP Pass
        </span>
        <h2 className="text-2xl md:text-3xl font-extrabold text-stone-900">
          તમારો VIP પાસ સફળતાપૂર્વક કન્ફર્મ થઈ ગયો છે!
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 font-medium max-w-md mx-auto">
          નમસ્તે <strong className="text-stone-900 font-bold">{submittedData.husbandName} &amp; {submittedData.wifeName}</strong>, આપનો સત્તાવાર VIP એન્ટ્રી પાસ અને આમંત્રણ કાર્ડ તૈયાર છે.
        </p>
      </div>

      {/* Confirmed Pass ID Badge */}
      <div className="bg-gradient-to-r from-amber-50 via-rose-50 to-amber-50 border border-amber-300 rounded-2xl p-5 text-center space-y-1.5 shadow-inner">
        <span className="text-[11px] font-bold text-amber-900 uppercase tracking-widest block">
          તમારો સત્તાવાર VIP પાસ નંબર (Pass ID)
        </span>
        <div className="text-3xl sm:text-4xl font-extrabold text-amber-700 tracking-tight font-mono select-all">
          {submittedData.inquiryId}
        </div>
        <p className="text-xs text-stone-600 font-medium">
          આપના રજીસ્ટર્ડ મોબાઇલ નંબર પર ડિજિટલ આમંત્રણ કાર્ડ અને QR પાસ WhatsApp દ્વારા મોકલી દેવામાં આવ્યા છે.
        </p>
      </div>

      {/* Event Summary Box */}
      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-5 text-left space-y-2 text-xs sm:text-sm">
        <div className="flex justify-between gap-2">
          <span className="text-stone-500 font-medium">કાર્યક્રમ (Event):</span>
          <span className="font-bold text-stone-900 text-right">{submittedData.programName}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-stone-500 font-medium">તારીખ અને સમય:</span>
          <span className="font-semibold text-stone-900 text-right">
            {formatToDDMMYYYY(submittedData.programDate)}
            {submittedData.programTime ? ` • ${submittedData.programTime}` : ''}
          </span>
        </div>
        {submittedData.venue && (
          <div className="flex justify-between gap-2">
            <span className="text-stone-500 font-medium">સ્થળ (Venue):</span>
            <span className="font-semibold text-stone-900 text-right">{submittedData.venue}</span>
          </div>
        )}
        {submittedData.zoneName && (
          <div className="flex justify-between gap-2">
            <span className="text-stone-500 font-medium">બેઠક શ્રેણી (Tier):</span>
            <span className="font-extrabold text-amber-900 text-right">
              {submittedData.zoneName}
              {submittedData.gate ? ` (${submittedData.gate})` : ''}
            </span>
          </div>
        )}
        <div className="flex justify-between gap-2 border-t border-stone-200 pt-2">
          <span className="text-stone-500 font-medium">આમંત્રણ પ્રકાર:</span>
          <span className="font-bold text-rose-700 text-right">{categoryBadgeLabel}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-stone-500 font-medium">ફી (Fees):</span>
          <span className="font-black text-emerald-700">₹0 (100% Complimentary VIP)</span>
        </div>
      </div>

      {/* Instant Pass & Card Action Buttons */}
      <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
        <Link
          href={`/pass/${encodeURIComponent(submittedData.inquiryId)}`}
          className="flex-1 py-3.5 px-6 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-md shadow-rose-600/20 flex items-center justify-center gap-2 cursor-pointer"
        >
          <TicketIcon className="w-4 h-4" />
          <span>તમારો QR પાસ જુઓ (View Pass)</span>
          <ExternalLinkIcon className="w-4 h-4" />
        </Link>

        <Link
          href={`/invitation/${encodeURIComponent(submittedData.inquiryId)}`}
          className="py-3.5 px-5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold rounded-2xl text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>આમંત્રણ કાર્ડ જુઓ</span>
          <ExternalLinkIcon className="w-3.5 h-3.5" />
        </Link>

        <button
          type="button"
          onClick={onReset}
          className="py-3.5 px-5 border border-stone-300 hover:bg-stone-100 text-stone-700 font-bold rounded-2xl text-xs sm:text-sm transition-all cursor-pointer"
        >
          નવી નોંધણી
        </button>
      </div>
    </div>
  );
}
