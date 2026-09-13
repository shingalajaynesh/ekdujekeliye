'use client';

import React from 'react';
import Link from 'next/link';
import {
  MapPinIcon,
  CalendarIcon,
  ClockIcon,
  SparklesIcon,
  AlertTriangleIcon,
  TicketIcon
} from '../../../components/Icons';
import { formatIndianDate } from '../../../utils/dateFormat';
import { Program } from '../types';

interface EventCardProps {
  prog: Program;
}

export function EventCard({ prog }: EventCardProps) {
  const isExternal = prog.registrationMode === 'external';
  const isCompleted = prog.status === 'completed';
  const isHousefull = prog.status === 'housefull' || prog.isHousefull === true;
  const isClosed = prog.status === 'registration_closed' || prog.isClosed === true || prog.isInquiryClosed === true;
  const isTba = prog.status === 'date_tba';
  const isEarlyReg = Boolean(prog.earlyRegistrationMode || prog.isPaymentEnabled === false);
  const eventPrice = prog.price !== undefined ? prog.price : 1500;

  let statusLabel = 'UPCOMING';
  let statusClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (isCompleted) {
    statusLabel = 'COMPLETED';
    statusClass = 'bg-stone-100 text-stone-600 border-stone-200';
  } else if (isHousefull) {
    statusLabel = 'HOUSEFULL';
    statusClass = 'bg-rose-50 text-rose-800 border-rose-300 font-extrabold';
  } else if (isClosed) {
    statusLabel = 'REGISTRATION CLOSED';
    statusClass = 'bg-stone-100 text-stone-600 border-stone-200';
  } else if (isEarlyReg) {
    statusLabel = 'EARLY REGISTRATION OPEN';
    statusClass = 'bg-rose-50 text-rose-800 border-rose-300 font-extrabold';
  } else if (prog.status === 'few_seats') {
    statusLabel = 'FEW SEATS LEFT';
    statusClass = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (isTba) {
    statusLabel = 'DATE TBA';
    statusClass = 'bg-blue-50 text-blue-800 border-blue-200';
  }

  return (
    <div className="bg-white border border-stone-200/90 hover:border-rose-400/70 rounded-3xl p-6 md:p-8 transition-all duration-300 shadow-md shadow-stone-200/50 hover:shadow-2xl hover:shadow-rose-950/10 flex flex-col justify-between space-y-6 group">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 border border-rose-200 text-rose-800 font-bold text-xs rounded-lg uppercase tracking-wider">
              <MapPinIcon className="w-3.5 h-3.5 text-rose-600" />
              <span>{prog.city || 'Surat'}</span>
            </span>
            <span className="hidden sm:inline-block px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-900 font-bold text-[10px] rounded-lg uppercase tracking-wider">
              Couple Program
            </span>
          </div>
          <span className={`px-3 py-1 font-bold text-[11px] rounded-lg border uppercase tracking-wider ${statusClass}`}>
            {statusLabel}
          </span>
        </div>

        <h3 className="text-2xl font-extrabold text-stone-900 group-hover:text-rose-700 transition-colors">
          {prog.name}
        </h3>

        <div className="space-y-2.5 text-sm text-stone-600">
          <div className="flex items-center gap-3">
            <CalendarIcon className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span className="font-semibold text-stone-800">{formatIndianDate(prog.date)}</span>
          </div>
          <div className="flex items-center gap-3">
            <ClockIcon className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span className="font-medium text-stone-700">{prog.time}</span>
          </div>
          <div className="flex items-start gap-3">
            <MapPinIcon className="w-4 h-4 text-stone-500 flex-shrink-0 mt-0.5" />
            <span className="text-xs text-stone-600 leading-tight">
              {prog.venue || 'Venue to be announced'}
            </span>
          </div>
        </div>

        {isEarlyReg && (
          <div className="p-3 bg-rose-50/70 border border-rose-200/90 rounded-2xl text-[11px] text-rose-900 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <SparklesIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
              <span>Early Registration Open (વહેલી નોંધણી શરૂ)</span>
            </div>
            <p className="text-stone-600 leading-relaxed font-medium">
              Register now without immediate payment. Online payment link will be sent on your WhatsApp shortly.
            </p>
          </div>
        )}
      </div>

      <div className="space-y-3 pt-3 border-t border-stone-200">
        <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 font-semibold bg-stone-50 border border-stone-200 rounded-xl px-3 py-1.5">
          <span className="text-amber-800 flex items-center gap-1.5 font-bold">
            <AlertTriangleIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
            <span>Non-Refundable &amp; No Event Transfer</span>
          </span>
          <span className="text-stone-500 font-medium text-[10px]">(ફી રિફંડ કે અન્ય ઇવેન્ટમાં ટ્રાન્સફર થશે નહીં)</span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="text-[10px] text-stone-500 block uppercase font-bold tracking-wider">Couple Pass</span>
            <span className="text-2xl font-extrabold text-stone-900">₹{eventPrice}</span>
          </div>

          {isCompleted || isHousefull || isClosed ? (
            <button
              disabled
              className="px-6 py-3 bg-stone-200 text-stone-500 font-bold text-xs uppercase rounded-xl cursor-not-allowed"
            >
              {isCompleted ? 'Completed' : isHousefull ? 'Housefull' : 'Closed'}
            </button>
          ) : isExternal ? (
            <a
              href={prog.externalRegistrationUrl || 'https://linktr.ee/ekdujekeliye'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-rose-600/20 text-center"
            >
              <span>Register on Portal</span>
            </a>
          ) : (
            <Link
              href={`/event/${prog.slug || prog.id}`}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-rose-600/20 text-center transform hover:scale-105 active:scale-95"
            >
              <TicketIcon className="w-4 h-4" />
              <span>{isEarlyReg ? 'Register Now' : 'Register for Seminar'}</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
