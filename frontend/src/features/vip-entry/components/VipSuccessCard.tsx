'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircleIcon, TicketIcon } from '@/components/Icons';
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
    <div className="bg-white border border-rose-200 rounded-3xl p-6 sm:p-10 md:p-12 shadow-2xl text-center space-y-6 max-w-2xl mx-auto animate-fade-in">
      <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto text-3xl font-bold shadow-sm">
        <CheckCircleIcon className="w-9 h-9 text-emerald-600" />
      </div>

      <div className="space-y-2">
        <span className="px-3.5 py-1 bg-amber-50 text-amber-800 border border-amber-300 text-xs font-extrabold rounded-full uppercase tracking-wider inline-block">
          ⏳ મંજૂરી પ્રક્રિયામાં &bull; Pending Approval
        </span>
        <h2 className="text-2xl md:text-3xl font-extrabold text-stone-900">
          VIP પાસ વિનંતી સફળતાપૂર્વક નોંધાઈ ગઈ છે!
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 font-medium max-w-md mx-auto">
          નમસ્તે <strong className="text-stone-900 font-bold">{submittedData.husbandName} &amp; {submittedData.wifeName}</strong>, તમારી VIP એન્ટ્રી વિનંતી સિસ્ટમમાં નોંધાઈ ગઈ છે.
        </p>
      </div>

      {/* Inquiry ID Badge */}
      <div className="bg-gradient-to-r from-amber-50 via-rose-50 to-amber-50 border border-amber-300 rounded-2xl p-5 text-center space-y-1.5 shadow-inner">
        <span className="text-[11px] font-bold text-amber-900 uppercase tracking-widest block">
          તમારો VIP નોંધણી નંબર (Inquiry ID)
        </span>
        <div className="text-3xl sm:text-4xl font-extrabold text-amber-700 tracking-tight font-mono select-all">
          {submittedData.inquiryId}
        </div>
        <p className="text-xs text-stone-600 font-medium">
          આયોજક (Organizer) દ્વારા મંજૂરી મળતાં જ તમારો એન્ટ્રી પાસ સક્રિય થઈ જશે.
        </p>
      </div>

      {/* Event Summary Box */}
      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-5 text-left space-y-2 text-xs sm:text-sm">
        <div className="flex justify-between">
          <span className="text-stone-500 font-medium">કાર્યક્રમ (Event):</span>
          <span className="font-bold text-stone-900">{submittedData.programName}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-stone-500 font-medium">તારીખ અને સમય:</span>
          <span className="font-semibold text-stone-900">{formatToDDMMYYYY(submittedData.programDate)}</span>
        </div>
        {submittedData.venue && (
          <div className="flex justify-between">
            <span className="text-stone-500 font-medium">સ્થળ (Venue):</span>
            <span className="font-semibold text-stone-900">{submittedData.venue}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-stone-200 pt-2">
          <span className="text-stone-500 font-medium">આમંત્રણ પ્રકાર:</span>
          <span className="font-bold text-rose-700">{categoryBadgeLabel}</span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
        <Link
          href={`/pass/${submittedData.inquiryId}`}
          className="flex-1 py-3.5 px-6 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-md shadow-rose-600/20 flex items-center justify-center gap-2 cursor-pointer"
        >
          <TicketIcon className="w-4 h-4" />
          <span>ચેક પાસ સ્ટેટસ (View Pass)</span>
        </Link>

        <button
          type="button"
          onClick={onReset}
          className="py-3.5 px-6 border border-stone-300 hover:bg-stone-100 text-stone-700 font-bold rounded-2xl text-xs sm:text-sm transition-all cursor-pointer"
        >
          બીજી VIP નોંધણી કરો (New Entry)
        </button>
      </div>
    </div>
  );
}
