'use client';

import React from 'react';
import { ProgramDetail } from '../types';
import { formatIndianDate } from '@/utils/dateFormat';
import {
  CalendarIcon,
  ClockIcon,
  MapPinIcon,
  TicketIcon,
  ShieldCheckIcon
} from '../../../components/Icons';
import { ManishVoicePlayer } from '../../public-home/components/ManishVoicePlayer';
import { WorldRecordSealIcon } from '../../../components/WorldRecordSealIcon';

interface EventDetailsCardProps {
  event: ProgramDetail;
  isEarlyReg: boolean;
  price: number;
}

export function EventDetailsCard({ event, isEarlyReg, price }: EventDetailsCardProps) {
  return (
    <div className="lg:col-span-5 bg-white border border-stone-200/90 rounded-3xl p-6 md:p-8 shadow-xl space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-bold text-rose-700 uppercase tracking-widest block">
            {event.city || 'Event Details'}
          </span>
          <span className="px-2.5 py-0.5 bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-bold rounded-md uppercase tracking-wider">
            Couple Program
          </span>
        </div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-stone-900 leading-tight">
          {event.name}
        </h1>
        <p className="text-xs text-stone-500 mt-1 font-medium">
          A Special Program for Couples led by Mr. Manish Vaghasiya
        </p>
      </div>

      {(event.isRecordAttempt || event.isGuinnessAttempt || event.slug === 'couple-seminar-25-october-2026') && (
        <div className="pt-1">
          <ManishVoicePlayer />
        </div>
      )}

      {/* Official World Record Attempt Highlight Box */}
      {(event.isRecordAttempt || event.isGuinnessAttempt) && (
        <div className="p-4 bg-amber-50/90 border-2 border-amber-300 rounded-2xl flex items-start gap-3.5 shadow-xs text-left">
          {event.recordAttemptLogoUrl && !event.recordAttemptLogoUrl.includes('guinness') ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={event.recordAttemptLogoUrl}
              alt={event.recordTitle || "World Record Attempt"}
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain flex-shrink-0 drop-shadow-xs"
            />
          ) : (
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-amber-100/80 border border-amber-300 p-2 flex items-center justify-center flex-shrink-0">
              <WorldRecordSealIcon className="w-full h-full text-amber-600 drop-shadow-xs" />
            </div>
          )}
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                Official Attempt
              </span>
              <span className="text-[10px] font-bold text-amber-950 bg-amber-100/80 border border-amber-300 px-2 py-0.5 rounded-md">
                3,350 Couples Capacity
              </span>
            </div>
            <h3 className="text-sm font-extrabold text-stone-900 leading-tight">
              {event.recordTitle || 'World Record Official Attempt'}
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed font-medium">
              Official record verification and mass couple milestone. Admitted couples receive official pass verification, commemorative seminar kit, and designated stadium entry.
            </p>
          </div>
        </div>
      )}

      {/* Prominent Early Registration Notice Box */}
      {isEarlyReg && (
        <div className="bg-rose-50/90 border border-rose-300 rounded-3xl p-5 shadow-xs space-y-4 text-stone-800">
          <div className="flex items-center gap-2 border-b border-rose-200 pb-2.5">
            <ClockIcon className="w-4 h-4 text-rose-700 flex-shrink-0" />
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-rose-900 block">
                Early Registration Open &bull; વહેલી નોંધણી શરૂ
              </span>
              <span className="text-[10px] text-stone-500 font-medium">Online payment will open shortly</span>
            </div>
          </div>

          {/* English Notice */}
          <div className="space-y-1 text-xs text-stone-700 leading-relaxed bg-white/90 p-3.5 rounded-2xl border border-rose-100">
            <h4 className="font-extrabold text-stone-900 text-xs">Early Registration Open</h4>
            <p>Registration for this event is now open.</p>
            <p>At present, only registration is being accepted. Online payment will be enabled shortly.</p>
            <p className="font-semibold text-rose-900">
              Your registration will be recorded now, but your seat will be confirmed only after the payment link is shared and your payment is successfully completed.
            </p>
            <p>Once payment opens, we will send the payment link to your registered WhatsApp number.</p>
            <p>After successful payment, you will receive your confirmation and Digital Entry Pass.</p>
          </div>

          {/* Gujarati Notice */}
          <div className="space-y-1 text-xs text-stone-700 leading-relaxed bg-white/90 p-3.5 rounded-2xl border border-rose-100">
            <h4 className="font-extrabold text-stone-900 text-xs">વહેલી નોંધણી શરૂ</h4>
            <p>આ કાર્યક્રમ માટે નોંધણી શરૂ થઈ ગઈ છે.</p>
            <p>હાલમાં માત્ર નોંધણી સ્વીકારવામાં આવી રહી છે. ઓનલાઈન પેમેન્ટની સુવિધા થોડા દિવસોમાં શરૂ કરવામાં આવશે.</p>
            <p className="font-semibold text-rose-900">
              હમણાં તમારી નોંધણી નોંધાઈ જશે, પરંતુ તમારી સીટ પેમેન્ટ લિંક મળ્યા બાદ અને સફળ પેમેન્ટ પૂર્ણ થયા પછી જ કન્ફર્મ થશે.
            </p>
            <p>પેમેન્ટ શરૂ થયા પછી તમારા નોંધાયેલા WhatsApp નંબર પર પેમેન્ટ લિંક મોકલવામાં આવશે.</p>
            <p>સફળ પેમેન્ટ થયા બાદ તમને કન્ફર્મેશન અને Digital Entry Pass મળશે.</p>
          </div>
        </div>
      )}

      <div className="space-y-3.5 pt-2 text-sm">
        <div className="flex items-center gap-3 text-stone-700">
          <CalendarIcon className="w-5 h-5 text-rose-600 flex-shrink-0" />
          <div>
            <span className="text-xs text-stone-500 block font-medium">Date</span>
            <span className="font-semibold text-stone-900">{formatIndianDate(event.date)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-stone-700">
          <ClockIcon className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <div>
            <span className="text-xs text-stone-500 block font-medium">Time</span>
            <span className="font-semibold text-stone-900">{event.time}</span>
          </div>
        </div>

        <div className="flex items-start gap-3 text-stone-700">
          <MapPinIcon className="w-5 h-5 text-stone-500 flex-shrink-0 mt-0.5" />
          <div>
            <span className="text-xs text-stone-500 block font-medium">Venue</span>
            <span className="font-semibold text-stone-900">{event.venue || `${event.city || 'Gujarat'}`}</span>
            {event.mapUrl && (
              <a
                href={event.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-rose-700 hover:underline block mt-0.5 font-bold"
              >
                View on Google Maps →
              </a>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 text-stone-700">
          <TicketIcon className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <div>
            <span className="text-xs text-stone-500 block font-medium">Couple Pass Fee</span>
            <span className="font-extrabold text-stone-900 text-2xl">₹{price}</span>
            <span className="text-xs text-stone-500 ml-1.5 font-medium">
              {isEarlyReg ? '(Payment opens shortly)' : '(Per Couple)'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-stone-700 pt-1 border-t border-stone-100">
          <span className="text-xs text-rose-700 font-bold block">Event Type:</span>
          <span className="text-xs text-stone-700 font-semibold">Interactive Couple Seminar</span>
        </div>
      </div>

      {event.description && (
        <div className="pt-4 border-t border-stone-200 text-xs text-stone-600 leading-relaxed">
          {event.description}
        </div>
      )}

      <div className="bg-rose-50 border border-rose-200/80 rounded-2xl p-4 text-xs text-rose-900 space-y-1.5">
        <p className="font-bold flex items-center gap-1.5">
          <ShieldCheckIcon className="w-3.5 h-3.5 text-rose-600" />
          <span>Important Seminar Guidelines:</span>
        </p>
        <ul className="list-disc pl-4 space-y-1 text-stone-700">
          <li>Program format exclusively for couples (2 persons per pass — married, engaged, or committed).</li>
          <li>Children are strictly not permitted inside the seminar hall.</li>
          <li>
            <strong className="text-amber-900 font-bold">Non-Refundable &amp; No Event Transfer:</strong> સેમિનાર ફી કોઈપણ સંજોગોમાં રિફંડ કે આગામી ઇવેન્ટમાં ટ્રાન્સફર થશે નહીં. ન આવી શકો તો પોતાની જાતે અન્ય કપલને પાસ આપી શકો છો (પર્સનલાઇઝ્ડ ગિફ્ટ/ફોટો બદલાશે નહીં).
          </li>
          <li>
            {isEarlyReg
              ? 'Digital pass issued after online payment opens and is completed.'
              : 'Instant digital pass issued immediately upon Razorpay payment.'}
          </li>
        </ul>
      </div>
    </div>
  );
}
