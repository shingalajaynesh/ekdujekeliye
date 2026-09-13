'use client';

import React from 'react';
import Link from 'next/link';
import { ProgramDetail } from '../types';
import { CheckCircleIcon } from '../../../components/Icons';
import { formatIndianDate } from '@/utils/dateFormat';

interface EarlyRegistrationSuccessViewProps {
  createdInquiryId: string;
  event: ProgramDetail;
  husbandName: string;
  wifeName: string;
  surname: string;
}

export function EarlyRegistrationSuccessView({
  createdInquiryId,
  event,
  husbandName,
  wifeName,
  surname
}: EarlyRegistrationSuccessViewProps) {
  return (
    <div className="bg-white border border-rose-200 rounded-3xl p-8 md:p-12 shadow-2xl text-center space-y-6 max-w-2xl mx-auto animate-fade-in">
      <div className="w-16 h-16 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto text-3xl font-bold">
        <CheckCircleIcon className="w-8 h-8 text-rose-600" />
      </div>
      <div>
        <span className="text-xs font-extrabold text-rose-700 uppercase tracking-widest block mb-1">
          Early Registration Received &bull; વહેલી નોંધણી મળી ગઈ છે
        </span>
        <h2 className="text-2xl md:text-3xl font-extrabold text-stone-900">Registration Received</h2>
      </div>

      {/* Prominent Registration Number Badge */}
      <div className="bg-rose-50/80 border border-rose-300 rounded-2xl p-5 text-center space-y-1 shadow-inner">
        <span className="text-[11px] font-bold text-rose-900 uppercase tracking-widest block">
          Registration ID (નોંધણી નંબર)
        </span>
        <span className="text-3xl md:text-4xl font-extrabold text-rose-700 tracking-tight block select-all">
          {createdInquiryId}
        </span>
        <span className="text-xs text-stone-600 block font-medium">
          Payment is not required at this stage. (હાલમાં પેમેન્ટ કરવાની જરૂર નથી.)
        </span>
      </div>

      {/* English & Gujarati Success Messages */}
      <div className="space-y-4 text-left">
        <div className="p-4 bg-stone-50 border border-stone-200 rounded-2xl text-xs text-stone-700 leading-relaxed space-y-2">
          <p className="font-bold text-stone-900 text-sm">English Notice:</p>
          <p>Thank you. Your registration has been received successfully.</p>
          <p>Online payment will open shortly.</p>
          <p>We will notify you when payment becomes available.</p>
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 font-semibold">
            <strong>Important:</strong> Your seat is not confirmed yet. Your seat will be confirmed only after successful payment.
          </div>
        </div>

        <div className="p-4 bg-stone-50 border border-stone-200 rounded-2xl text-xs text-stone-700 leading-relaxed space-y-2">
          <p className="font-bold text-stone-900 text-sm">ગુજરાતી વિગત:</p>
          <p>આભાર. તમારી નોંધણી સફળતાપૂર્વક મળી ગઈ છે.</p>
          <p>ઓનલાઈન પેમેન્ટ થોડા સમયમાં શરૂ થશે.</p>
          <p>પેમેન્ટ શરૂ થયા બાદ તમને જાણ કરવામાં આવશે.</p>
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 font-semibold">
            <strong>મહત્વપૂર્ણ:</strong> હાલ તમારી સીટ કન્ફર્મ નથી. સફળ પેમેન્ટ થયા બાદ જ તમારી સીટ કન્ફર્મ થશે.
          </div>
        </div>
      </div>

      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-5 text-left space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-stone-500 font-medium">Event:</span>
          <span className="font-bold text-stone-900">{event.name}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-stone-500 font-medium">Date &amp; Time:</span>
          <span className="font-semibold text-stone-900">
            {formatIndianDate(event.date)} at {event.time}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-stone-500 font-medium">Couple:</span>
          <span className="font-semibold text-stone-900">
            {husbandName} &amp; {wifeName} {surname}
          </span>
        </div>
      </div>

      <div className="pt-2 flex flex-col sm:flex-row gap-4">
        <Link
          href="/"
          className="flex-1 py-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl transition-all text-center text-sm shadow-md"
        >
          Back to Home Page
        </Link>
      </div>
    </div>
  );
}
