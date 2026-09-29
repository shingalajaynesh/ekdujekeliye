'use client';

import React from 'react';
import { CalendarIcon, ClockIcon, MapPinIcon, TicketIcon } from '@/components/Icons';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { VipLinkInfo } from '../types';

interface VipDetailsCardProps {
  linkInfo: VipLinkInfo;
}

export function VipDetailsCard({ linkInfo }: VipDetailsCardProps) {
  return (
    <div className="lg:col-span-5 bg-white border border-stone-200/90 rounded-3xl p-6 md:p-8 shadow-xl space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-bold text-rose-700 uppercase tracking-widest block">
            {linkInfo.city || 'Gujarat'}
          </span>
          <span className="px-2.5 py-0.5 bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-bold rounded-md uppercase tracking-wider">
            VIP Invitation
          </span>
        </div>
        <h2 className="text-xl md:text-2xl font-extrabold text-stone-900 leading-tight">
          {linkInfo.programName || 'એક દુજે કે લિયે'}
        </h2>
        <p className="text-xs text-stone-500 mt-1 font-medium">
          સંબંધોમાં સંવાદ, પ્રેમ અને આત્મીયતાનો અદભુત પરિસંવાદ &bull; મનીષ વઘાસીયા
        </p>
      </div>

      {/* Seminar Schedule Details */}
      <div className="space-y-4 pt-2 text-sm border-t border-stone-100">
        <div className="flex items-center gap-3 text-stone-700">
          <CalendarIcon className="w-5 h-5 text-rose-600 flex-shrink-0" />
          <div>
            <span className="text-xs text-stone-500 block font-medium">તારીખ (Date)</span>
            <span className="font-semibold text-stone-900">
              {formatToDDMMYYYY(linkInfo.programDate) || 'Event Date'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-stone-700">
          <ClockIcon className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <div>
            <span className="text-xs text-stone-500 block font-medium">સમય (Time)</span>
            <span className="font-semibold text-stone-900">{linkInfo.programTime || '8:30 PM'}</span>
          </div>
        </div>

        {linkInfo.venue && (
          <div className="flex items-start gap-3 text-stone-700">
            <MapPinIcon className="w-5 h-5 text-stone-500 flex-shrink-0 mt-0.5" />
            <div>
              <span className="text-xs text-stone-500 block font-medium">સ્થળ (Venue)</span>
              <span className="font-semibold text-stone-900">{linkInfo.venue}</span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 text-stone-700">
          <TicketIcon className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <div>
            <span className="text-xs text-stone-500 block font-medium">પાસ પ્રકાર (Pass Type)</span>
            <span className="font-extrabold text-amber-700 text-lg">
              માનવંત અતિથિ પાસ (Complimentary VIP)
            </span>
          </div>
        </div>
      </div>

      {/* Guidelines Card */}
      <div className="bg-rose-50 border border-rose-200/80 rounded-2xl p-4 text-xs text-rose-900 space-y-2">
        <p className="font-bold flex items-center gap-1.5 text-rose-950">
          <TicketIcon className="w-4 h-4 text-rose-700 flex-shrink-0" />
          <span>મહત્વની સૂચનાઓ (Important Guidelines):</span>
        </p>
        <ul className="list-disc list-inside space-y-1 text-stone-700 font-medium pl-1">
          <li>આ સેમિનાર ફક્ત પરિણીત યુગલો (Couples) માટે છે.</li>
          <li>બાળકોને પ્રવેશ મળશે નહીં (Strictly No Kids).</li>
          <li>એન્ટ્રી પાસ ફક્ત આયોજક દ્વારા મંજૂરી બાદ જ એક્ટિવ થશે.</li>
        </ul>
      </div>
    </div>
  );
}
