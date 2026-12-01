'use client';

import React from 'react';
import Link from 'next/link';
import { VipLinkInfo } from '../types';
import { LockIcon, AlertTriangleIcon, MapPinIcon, CalendarIcon } from '@/components/Icons';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { OFFICIAL_HELPLINE } from '@/constants/helpline';

interface VipClosedCardProps {
  linkInfo: VipLinkInfo;
}

export function VipClosedCard({ linkInfo }: VipClosedCardProps) {
  return (
    <div className="max-w-2xl mx-auto bg-white border border-rose-200/90 rounded-3xl p-6 sm:p-10 md:p-12 shadow-2xl text-center space-y-7 animate-fade-in relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-rose-600 via-amber-500 to-rose-600" />

      <div className="relative inline-block">
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center mx-auto shadow-inner">
          <LockIcon className="w-10 h-10 sm:w-12 sm:h-12 text-rose-600" />
        </div>
        <span className="absolute -bottom-2 -right-2 px-2.5 py-0.5 bg-rose-600 text-white text-[10px] font-black rounded-full uppercase tracking-wider shadow-md">
          CLOSED
        </span>
      </div>

      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300 font-black text-xs tracking-wider uppercase shadow-xs">
          <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
          <span>HOUSEFULL &bull; બેઠકો પૂર્ણ થયેલ છે</span>
        </div>

        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-stone-900 tracking-tight leading-tight">
          {linkInfo.name || 'આ લિંક પર'} VIP રજીસ્ટ્રેશન પૂર્ણ થયેલ છે
        </h1>

        <p className="text-xs sm:text-sm text-stone-600 max-w-md mx-auto font-medium leading-relaxed">
          આદરણીય મહેમાનો, <strong>{linkInfo.programName || 'એક દુજે કે લિયે'}</strong> કાર્યક્રમ માટે આ VIP
          લિંક પર ફાળવેલ તમામ બેઠકો પૂર્ણ (Housefull) થઈ ગયેલ છે.
        </p>
      </div>

      {/* Event Details Notice Box */}
      <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-5 text-left space-y-2 text-xs sm:text-sm text-amber-950">
        <div className="flex items-center gap-2 font-black text-amber-900 text-xs sm:text-sm">
          <AlertTriangleIcon className="w-4 h-4 text-amber-700 flex-shrink-0" />
          <span>નવી VIP એન્ટ્રી નોંધણી હાલ બંધ છે</span>
        </div>
        <p className="text-stone-700 text-xs leading-relaxed">
          બેઠક ક્ષમતાના નિયમો મુજબ ફાળવેલી તમામ VIP પાસ બેઠકો ભરાઈ ગઈ હોવાથી નવી અરજી સ્વીકારવામાં આવતી
          નથી.
        </p>
        <div className="pt-2 border-t border-amber-200/80 flex flex-col sm:flex-row justify-between gap-2 text-[11px] text-stone-600">
          <span className="flex items-center gap-1">
            <MapPinIcon className="w-3.5 h-3.5 text-stone-500" />
            <span>{linkInfo.venue || linkInfo.city || 'Event Venue'}</span>
          </span>
          <span className="flex items-center gap-1">
            <CalendarIcon className="w-3.5 h-3.5 text-stone-500" />
            <span>{formatToDDMMYYYY(linkInfo.programDate)} • {linkInfo.programTime}</span>
          </span>
        </div>
      </div>

      <div className="pt-3 flex flex-col sm:flex-row gap-3 justify-center">
        <Link
          href="/"
          className="py-3.5 px-6 bg-stone-900 hover:bg-stone-800 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2"
        >
          <span>મુખ્ય પેજ પર જાઓ (Return to Home)</span>
        </Link>
        <a
          href={OFFICIAL_HELPLINE.tel}
          className="py-3.5 px-6 border border-stone-300 hover:bg-stone-100 text-stone-700 font-bold rounded-2xl text-xs sm:text-sm transition-all flex items-center justify-center gap-2"
        >
          <span>આયોજક ટીમનો સંપર્ક ({OFFICIAL_HELPLINE.display})</span>
        </a>
      </div>
    </div>
  );
}
