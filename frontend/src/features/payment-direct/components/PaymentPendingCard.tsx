'use client';

import React from 'react';
import Link from 'next/link';
import { PaymentStatusResponse } from '../types';
import {
  ClockIcon,
  ShieldCheckIcon,
  UserIcon,
  PhoneIcon,
  CalendarIcon,
  MapPinIcon,
  AlertTriangleIcon,
  SparklesIcon,
  TicketIcon
} from '../../../components/Icons';
import { formatIndianDate } from '@/utils/dateFormat';

interface PaymentPendingCardProps {
  statusData: PaymentStatusResponse;
  coupleDisplayName: string;
  error: string | null;
  paying: boolean;
  redirectCountdown: number | null;
  handlePayNow: () => void;
  isPhonePeEvent?: boolean;
}

export function PaymentPendingCard({
  statusData,
  coupleDisplayName,
  error,
  paying,
  redirectCountdown,
  handlePayNow,
  isPhonePeEvent = false
}: PaymentPendingCardProps) {
  const fee = statusData.price !== undefined ? statusData.price : statusData.amount || 1500;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 md:p-9 shadow-sm space-y-5">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center mx-auto">
          <ClockIcon className="w-6 h-6 text-slate-700" />
        </div>
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
          Complete Your Booking
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Payment Pending</h1>
        <p className="text-xs text-slate-600 font-medium">
          Please complete your payment to register and receive your official couple entry pass.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl text-center">
          {error}
        </div>
      )}

      {/* Verification Notice Badge */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-0.5">
        <span className="text-[11px] font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 flex-wrap">
          <ShieldCheckIcon className="w-4 h-4 text-slate-600 flex-shrink-0" />
          <span>કૃપા કરીને પેમેન્ટ કરતાં પહેલાં તમારી વિગતો (નામ અને મોબાઈલ નંબર) ચકાસી લો.</span>
        </span>
        <span className="text-[10px] text-slate-500 font-medium block">
          Please verify your registered couple name and mobile number below before proceeding.
        </span>
      </div>

      {/* Couple Registration Details Card */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 text-xs space-y-3 text-slate-700">
        <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
          <span className="text-slate-500 font-medium">Inquiry / Token ID:</span>
          <span className="font-mono font-bold text-sm text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
            {statusData.inquiryId}
          </span>
        </div>

        {/* Couple Name Highlighted */}
        <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
          <span className="text-slate-500 font-medium flex items-center gap-1.5">
            <UserIcon className="w-3.5 h-3.5 text-slate-400" />
            <span>Couple Name:</span>
          </span>
          <span className="font-bold text-slate-900 text-right">{coupleDisplayName}</span>
        </div>

        {/* Registered Phone Number */}
        {statusData.phoneNumber && (
          <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
            <span className="text-slate-500 font-medium flex items-center gap-1.5">
              <PhoneIcon className="w-3.5 h-3.5 text-slate-400" />
              <span>Mobile Number:</span>
            </span>
            <span className="font-semibold text-slate-900">{statusData.phoneNumber}</span>
          </div>
        )}

        <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
          <span className="text-slate-500 font-medium flex items-center gap-1.5">
            <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
            <span>Seminar Slot:</span>
          </span>
          <span className="font-semibold text-slate-900 text-right max-w-[220px] truncate">
            {statusData.programName}
          </span>
        </div>

        <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
          <span className="text-slate-500 font-medium">Date &amp; Time:</span>
          <span className="font-semibold text-slate-900 text-right">
            {formatIndianDate(statusData.programDate)}
            {statusData.programTime ? ` • ${statusData.programTime}` : ''}
          </span>
        </div>

        {statusData.venue && (
          <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
            <span className="text-slate-500 font-medium flex items-center gap-1.5">
              <MapPinIcon className="w-3.5 h-3.5 text-slate-400" />
              <span>Venue:</span>
            </span>
            <span className="font-semibold text-slate-900 text-right max-w-[220px] truncate">
              {statusData.venue}
            </span>
          </div>
        )}

        <div className="flex justify-between items-center pt-1">
          <span className="text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
            Couple Seminar Fee:
          </span>
          <span className="text-xl font-bold text-slate-900">₹{fee}</span>
        </div>
      </div>

      {/* Non-Refundable Policy */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-1">
        <span className="text-[11px] font-semibold text-slate-800 flex items-center justify-center gap-1.5">
          <AlertTriangleIcon className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
          <span>Non-Refundable &amp; No Event Transfer Policy</span>
        </span>
        <p className="text-[11px] text-slate-600 font-normal leading-relaxed">
          સેમિનાર ફી 100% નોન-રિફંડેબલ છે અને આગામી ઇવેન્ટમાં ટ્રાન્સફર થશે નહીં. ન આવી શકો તો તમારી જાતે અન્ય કપલને પાસ આપી શકો છો.
        </p>
      </div>

      {/* Conditional States */}
      {statusData.isCompleted ? (
        <div className="space-y-4">
          <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl text-left space-y-3 shadow-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-200 border border-slate-300 text-slate-800 font-semibold text-[11px] rounded-lg uppercase tracking-wider">
                <span>EVENT COMPLETED • કાર્યક્રમ પૂર્ણ થયેલ છે</span>
              </span>
              {redirectCountdown !== null && redirectCountdown > 0 && (
                <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-3 py-0.5 rounded-full">
                  Redirecting in {redirectCountdown}s...
                </span>
              )}
            </div>

            <div className="space-y-2 text-xs text-slate-700 leading-relaxed font-medium">
              <p className="font-bold text-slate-900 text-sm">
                આ સેમિનાર પૂર્ણ થઈ ગયેલ છે (Event Already Concluded).
              </p>
              <p>
                <strong>ગુજરાતી:</strong> આ કાર્યક્રમની તારીખ પૂર્ણ થઈ ગઈ હોવાથી હવે પેમેન્ટ સ્વીકારવામાં આવતું નથી. તમે નીચે આપેલ નવા આગામી સેમિનાર માટે સીટ બુક કરાવી શકો છો.
              </p>
              <p className="text-slate-500">
                <strong>English:</strong> This event has already taken place and is now concluded. Online payments are closed. Please register for our next upcoming event below.
              </p>
            </div>
          </div>

          <button
            disabled
            className="w-full py-3.5 bg-slate-100 text-slate-400 font-semibold rounded-xl cursor-not-allowed text-xs uppercase tracking-wider border border-slate-200"
          >
            Event Concluded / Closed (કાર્યક્રમ પૂર્ણ થયેલ છે)
          </button>

          {/* Redirect Card to Next Upcoming Event */}
          {statusData.nextUpcomingEvent ? (
            <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-left">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-slate-600 flex-shrink-0" />
                <span className="text-xs font-semibold uppercase text-slate-800 tracking-wider">
                  Next Upcoming Seminar (આગામી નવો સેમિનાર)
                </span>
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-slate-900 text-sm">
                  {statusData.nextUpcomingEvent.name}
                </h4>
                <p className="text-xs text-slate-600 font-medium">
                  {statusData.nextUpcomingEvent.city} &bull; {formatIndianDate(statusData.nextUpcomingEvent.date)}{' '}
                  {statusData.nextUpcomingEvent.time ? `(${statusData.nextUpcomingEvent.time})` : ''}
                </p>
              </div>
              <Link
                href={`/event/${statusData.nextUpcomingEvent.slug}`}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 text-xs uppercase tracking-wider cursor-pointer"
              >
                <span>Register for Upcoming Seminar Now →</span>
              </Link>
            </div>
          ) : (
            <Link
              href="/"
              className="inline-block w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl transition-colors text-center text-xs cursor-pointer"
            >
              ← Browse All Upcoming Seminars (બધા સેમિનાર જુઓ)
            </Link>
          )}
        </div>
      ) : statusData.isPaymentEnabled === false || statusData.earlyRegistrationMode ? (
        <div className="space-y-3">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-left text-xs space-y-2 text-slate-800">
            <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
              <ShieldCheckIcon className="w-4 h-4 text-slate-700 flex-shrink-0" />
              <span>Online Payment Opening Soon &bull; ઓનલાઇન પેમેન્ટ ટૂંક સમયમાં શરૂ થશે</span>
            </div>
            <p className="text-slate-600 leading-relaxed">
              <strong>English:</strong> Registration is accepted. Online payment for this event will be enabled shortly. You will receive a direct payment link on your registered WhatsApp number once payment opens. Your seat will be confirmed after successful payment.
            </p>
            <p className="text-slate-600 leading-relaxed">
              <strong>ગુજરાતી:</strong> તમારી નોંધણી સ્વીકારાઈ ગઈ છે. આ કાર્યક્રમ માટે ઓનલાઈન પેમેન્ટની સુવિધા ટૂંક સમયમાં શરૂ કરવામાં આવશે. પેમેન્ટ શરૂ થયા પછી તમારા WhatsApp પર લિંક મોકલવામાં આવશે.
            </p>
          </div>

          <button
            disabled
            className="w-full py-3.5 bg-slate-100 text-slate-400 font-semibold rounded-xl cursor-not-allowed text-xs uppercase tracking-wider border border-slate-200"
          >
            Online Payment Opening Soon (ઓનલાઈન પેમેન્ટ ટૂંક સમયમાં શરૂ થશે)
          </button>
        </div>
      ) : statusData.isHousefull || statusData.isClosed ? (
        <div className="space-y-3">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-left text-xs space-y-2 text-slate-800">
            <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
              <AlertTriangleIcon className="w-4 h-4 text-slate-700 flex-shrink-0" />
              <span>
                {statusData.isClosed
                  ? 'REGISTRATION CLOSED • નોંધણી બંધ છે'
                  : 'HOUSEFULL • તમામ બેઠકો પૂર્ણ થયેલ છે'}
              </span>
            </div>
            <p className="text-slate-600 leading-relaxed font-normal">
              <strong>ગુજરાતી:</strong>{' '}
              {statusData.isClosed
                ? 'આ કાર્યક્રમ માટે રજીસ્ટ્રેશન બંધ કરવામાં આવેલ છે.'
                : 'આ કાર્યક્રમ માટે તમામ નિર્ધારિત બેઠકો પૂર્ણ (Housefull) થઈ ગઈ છે. તેથી હવે પેમેન્ટ સ્વીકારવામાં આવતું નથી.'}
            </p>
            <p className="text-slate-600 leading-relaxed font-normal">
              <strong>English:</strong>{' '}
              {statusData.isClosed
                ? 'Registrations for this seminar are currently closed.'
                : 'This seminar is completely Housefull. Full capacity has been reached, so online payment is now closed.'}
            </p>
          </div>

          <button
            disabled
            className="w-full py-3.5 bg-slate-100 text-slate-400 font-semibold rounded-xl cursor-not-allowed text-xs uppercase tracking-wider border border-slate-200"
          >
            {statusData.isClosed
              ? 'Registration Closed (નોંધણી બંધ છે)'
              : 'Housefull / Sold Out (બેઠકો પૂર્ણ થયેલ છે)'}
          </button>

          <Link
            href="/"
            className="inline-block w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl transition-colors text-center text-xs cursor-pointer"
          >
            ← View Other Upcoming Events (અન્ય સેમિનાર જુઓ)
          </Link>
        </div>
      ) : (
        <button
          onClick={handlePayNow}
          disabled={paying}
          className="w-full py-3.5 sm:py-4 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer shadow-sm active:scale-[0.99]"
        >
          {paying ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>{isPhonePeEvent ? 'Opening UPI Payment Gateway...' : 'Opening Razorpay Gateway...'}</span>
            </>
          ) : (
            <>
              <TicketIcon className="w-4 h-4 text-slate-300" />
              <span>{isPhonePeEvent ? `Pay ₹${fee} via Instant UPI / QR (GPay, PhonePe, Paytm)` : `Pay ₹${fee} via Razorpay`}</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
