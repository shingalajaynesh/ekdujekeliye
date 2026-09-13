'use client';

import React from 'react';
import { CalendarIcon, MapPinIcon } from '@/components/Icons';
import { formatToDDMMYYYY } from '@/utils/dateFormat';

interface GalleryCoupleCardProps {
  couplePhoto: string | null;
  inquiryId: string;
  coupleName: string;
  eventName: string;
  eventDate: string;
  eventVenue: string;
}

export function GalleryCoupleCard({
  couplePhoto,
  inquiryId,
  coupleName,
  eventName,
  eventDate,
  eventVenue
}: GalleryCoupleCardProps) {
  return (
    <>
      {/* Couple Spotlight & Event Header */}
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 p-4 rounded-2xl bg-gradient-to-br from-rose-50/60 via-amber-50/40 to-stone-50 border border-rose-100/80 text-center sm:text-left">
        {couplePhoto ? (
          <img
            src={couplePhoto}
            alt="Couple"
            className="w-20 h-20 sm:w-22 sm:h-22 rounded-2xl object-cover border-2 border-rose-200 shadow-md flex-shrink-0"
          />
        ) : (
          <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-2xl bg-gradient-to-br from-rose-100 to-amber-100 text-rose-700 font-black flex items-center justify-center flex-shrink-0 text-xl border-2 border-rose-200 shadow-md">
            EDKL
          </div>
        )}

        <div className="space-y-1.5 flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="text-[10px] font-extrabold text-rose-700 bg-rose-100/70 border border-rose-200 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              Honored Couple
            </span>
            <span className="text-[10px] font-bold text-amber-900 bg-amber-100/70 border border-amber-200 px-2.5 py-0.5 rounded-full font-mono">
              {inquiryId}
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-black text-stone-900 tracking-tight truncate">
            {coupleName || 'Respected Couple'}
          </h2>

          <p className="text-xs font-semibold text-stone-700 leading-snug">{eventName}</p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-[11px] text-stone-500 pt-0.5">
            {eventDate && (
              <div className="flex items-center gap-1">
                <CalendarIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                <span>{formatToDDMMYYYY(eventDate)}</span>
              </div>
            )}
            {eventVenue && (
              <div className="flex items-center gap-1">
                <MapPinIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                <span className="truncate max-w-[200px]">{eventVenue}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Heartfelt Appreciation Message */}
      <div className="p-4 sm:p-5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-center space-y-2">
        <p className="text-xs sm:text-sm font-bold text-stone-800 leading-relaxed">
          નમસ્તે <span className="text-rose-700">{coupleName || 'દંપતી'}</span>, એક દુજે કે લિયે કાર્યક્રમમાં જોડાવા બદલ આપનો દિલથી આભાર.
        </p>
        <p className="text-xs text-stone-600 leading-relaxed">
          તમારી સાથે વિતાવેલી સુંદર પળોની યાદો હવે તૈયાર છે. નીચે આપેલ બટન દ્વારા તમારા તમામ ફોટા જુઓ અને આ સુંદર સ્મૃતિઓને કાયમ માટે સાચવી રાખો.
        </p>
      </div>
    </>
  );
}
