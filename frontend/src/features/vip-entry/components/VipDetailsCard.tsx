'use client';

import React from 'react';
import { CalendarIcon, CheckCircle2Icon, ClockIcon, MapPinIcon, TicketIcon } from '@/components/Icons';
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
            <span className="font-extrabold text-amber-700 text-lg block">
              માનવંત અતિથિ પાસ (VIP Entry)
            </span>
            {linkInfo.targetZoneName && (
              <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-900 border border-rose-300">
                <span>સીટ ઝોન: {linkInfo.targetZoneName}</span>
                {linkInfo.zoneGate && <span className="opacity-80">({linkInfo.zoneGate})</span>}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Tier Inclusions / Amenities */}
      {linkInfo.targetZoneName && (
        <div className="bg-gradient-to-br from-amber-500/10 via-amber-100/40 to-yellow-500/10 border border-amber-300 rounded-2xl p-4 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-black text-amber-950 uppercase tracking-wider text-[11px]">
              {linkInfo.zoneBadge || linkInfo.targetZoneName} વિશેષતાઓ:
            </span>
            {linkInfo.zoneGate && (
              <span className="font-black text-[10px] bg-amber-200 text-amber-950 px-2 py-0.5 rounded-md">
                {linkInfo.zoneGate}
              </span>
            )}
          </div>
          {linkInfo.zoneSubtitle && (
            <p className="text-[11px] text-stone-600 font-medium italic">
              {linkInfo.zoneSubtitle}
            </p>
          )}
          {linkInfo.zoneAmenities && linkInfo.zoneAmenities.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-[11px] text-stone-800 font-medium">
              {linkInfo.zoneAmenities.slice(0, 6).map((amenity, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <span className="text-amber-600 font-bold">•</span>
                  <span className="truncate">{amenity}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Zero-Payment Instant Pass Box */}
      <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-bold flex items-start gap-2.5">
        <CheckCircle2Icon className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
        <span className="leading-relaxed">
          આ સત્તાવાર VIP આમંત્રણ લિંક દ્વારા ₹0 (નિઃશુલ્ક) તાત્કાલિક કન્ફર્મ પાસ અને આમંત્રણ કાર્ડ તરત જ મળશે.
        </span>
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
          <li>કન્ફર્મેશન બાદ QR પાસ અને આમંત્રણ કાર્ડ તરત જ સ્ક્રીન પર અને WhatsApp પર મળશે.</li>
        </ul>
      </div>
    </div>
  );
}
