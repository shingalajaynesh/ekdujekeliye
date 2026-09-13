'use client';

import React from 'react';
import { PassData } from '../types';
import {
  ShieldCheckIcon,
  CheckCircleIcon,
  CalendarIcon,
  ClockIcon,
  MapPinIcon
} from '../../../components/Icons';
import { formatToDDMMYYYY } from '@/utils/dateFormat';

interface PassCardProps {
  pass: PassData;
  qrDataUrl: string;
}

export function PassCard({ pass, qrDataUrl }: PassCardProps) {
  return (
    <div className="w-full max-w-sm bg-white text-stone-900 rounded-3xl shadow-2xl overflow-hidden border border-stone-200/90 flex flex-col print:shadow-none print:border-stone-400">
      {/* Pass Header Banner */}
      <div className="bg-gradient-to-r from-rose-700 via-rose-600 to-amber-700 text-white p-5 text-center relative">
        <div className="flex items-center justify-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-rose-200 mb-1">
          <ShieldCheckIcon className="w-3.5 h-3.5" />
          <span>Official Gate Entry Pass</span>
        </div>
        <h1 className="text-lg font-black tracking-tight leading-tight">EK DUJE KE LIYE</h1>
        <p className="text-xs text-rose-100 font-medium mt-0.5">A Special Program for Couples</p>

        {/* Top Status & Registration Number Banner */}
        <div className="flex items-center justify-center gap-2 mt-3">
          <div className="inline-flex items-center gap-1 bg-emerald-500 text-white px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide uppercase shadow-xs">
            <CheckCircleIcon className="w-3.5 h-3.5" />
            <span>ENTRY APPROVED</span>
          </div>
        </div>
      </div>

      {/* Pass Body */}
      <div className="p-5 sm:p-6 flex flex-col items-center text-center space-y-4">
        {/* HERO REGISTRATION NUMBER BOX */}
        <div className="w-full bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 text-center shadow-xs">
          <span className="text-[11px] font-black text-amber-900 uppercase tracking-widest block">
            REGISTRATION NUMBER
          </span>
          <div className="text-2xl sm:text-3xl font-black tracking-tight text-amber-950 my-0.5">
            {pass.inquiryId}
          </div>
          <span className="text-[10px] text-amber-800/80 font-semibold block">
            Please present this number or QR code at entry
          </span>
        </div>

        {/* Couple Info with Compact Thumbnail */}
        <div className="flex items-center gap-3 bg-stone-50 border border-stone-200/80 rounded-2xl p-3 w-full text-left">
          {pass.couplePhoto ? (
            <img
              src={pass.couplePhoto}
              alt="Couple"
              className="w-12 h-12 rounded-xl object-cover border border-stone-300 flex-shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-700 font-bold flex items-center justify-center flex-shrink-0 text-sm">
              EDKL
            </div>
          )}
          <div className="min-w-0 flex-1">
            <span className="text-[10px] font-extrabold text-rose-700 uppercase tracking-wider block">
              Admit Couple
            </span>
            <h2 className="text-sm font-bold text-stone-900 truncate">{pass.coupleName}</h2>
          </div>
        </div>

        {/* Event Details Box */}
        <div className="w-full bg-stone-50/70 border border-stone-200/60 rounded-2xl p-3 text-left space-y-1.5 text-xs text-stone-700">
          <div className="font-bold text-stone-900 text-xs leading-snug">{pass.programName}</div>
          <div className="flex items-center gap-1.5 text-[11px] text-stone-600">
            <CalendarIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
            <span>{formatToDDMMYYYY(pass.programDate)}</span>
            <span className="text-stone-300">&bull;</span>
            <ClockIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
            <span>{pass.programTime}</span>
          </div>
          <div className="flex items-start gap-1.5 text-[11px] text-stone-600">
            <MapPinIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0 mt-0.5" />
            <span className="leading-tight">{pass.venue}</span>
          </div>
        </div>

        {/* Large, Reliable Gate QR Code */}
        <div className="bg-white p-3.5 rounded-2xl border-2 border-stone-900/10 shadow-sm flex flex-col items-center w-full">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Entry QR Code"
              className="w-56 h-56 sm:w-60 sm:h-60 object-contain mx-auto"
            />
          ) : (
            <div className="w-56 h-56 bg-stone-100 flex items-center justify-center text-xs text-stone-400 mx-auto">
              Generating QR...
            </div>
          )}
          <span className="text-[10px] font-bold text-stone-500 mt-2 uppercase tracking-wider">
            Scan at Gate Entrance
          </span>
        </div>

        {/* Discreet Staff Manual Fallback Box */}
        <div className="w-full bg-stone-100 border border-stone-200 rounded-xl p-2.5 text-center text-stone-600">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-stone-500 font-medium">Pass Security ID:</span>
            <span className="font-bold text-stone-800">{pass.passId}</span>
          </div>
          <span className="text-[9px] text-stone-400 block mt-0.5 font-medium">
            (For gate coordinator use only if camera scanner fails)
          </span>
        </div>

        {/* Security Notice */}
        <p className="text-[10px] text-stone-500 leading-tight text-center">
          Please keep your screen brightness high when presenting this pass at the gate. Valid for admission of registered couple only.
        </p>
      </div>
    </div>
  );
}
