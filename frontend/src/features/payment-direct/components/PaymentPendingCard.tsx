'use client';

import React, { useState, useEffect } from 'react';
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
  TicketIcon,
  StarIcon,
  CrownIcon,
  LockIcon
} from '../../../components/Icons';
import { formatIndianDate } from '@/utils/dateFormat';

interface PaymentPendingCardProps {
  statusData: PaymentStatusResponse;
  coupleDisplayName: string;
  error: string | null;
  paying: boolean;
  redirectCountdown: number | null;
  handlePayNow: (zoneIdOverride?: string) => void;
  isPhonePeEvent?: boolean;
  selectedZoneId?: string;
  setSelectedZoneId?: (id: string) => void;
}

function isPaymentZoneFull(zone: { capacity?: number; bookedCouples?: number; isHousefull?: boolean; isSoldOut?: boolean; status?: string } | null | undefined): boolean {
  if (!zone) return false;
  if (zone.isHousefull === true || zone.isSoldOut === true || zone.status === 'housefull') {
    return true;
  }
  const cap = Number(zone.capacity || 0);
  const booked = Number(zone.bookedCouples || 0);
  return cap > 0 && booked >= cap;
}

export function PaymentPendingCard({
  statusData,
  coupleDisplayName,
  error,
  paying,
  redirectCountdown,
  handlePayNow,
  isPhonePeEvent = false,
  selectedZoneId,
  setSelectedZoneId
}: PaymentPendingCardProps) {
  const zonesList = statusData.zones || [];
  const availableZones = zonesList.filter(z => !isPaymentZoneFull(z));
  const selectedZoneFromState = selectedZoneId ? zonesList.find(z => z.id === selectedZoneId) : null;
  const registeredZoneObj = statusData.zoneId ? zonesList.find(z => z.id === statusData.zoneId) : null;
  const isOriginalZoneNowFull = Boolean(registeredZoneObj && isPaymentZoneFull(registeredZoneObj));
  const allZonesFull = zonesList.length > 0 && availableZones.length === 0;

  const currentActiveZone = zonesList.length > 0
    ? ((selectedZoneFromState && !isPaymentZoneFull(selectedZoneFromState) ? selectedZoneFromState : null) ||
       (registeredZoneObj && !isPaymentZoneFull(registeredZoneObj) ? registeredZoneObj : null) ||
       availableZones[0] ||
       null)
    : null;
  const fee = currentActiveZone ? currentActiveZone.price : (statusData.price !== undefined ? statusData.price : statusData.amount || 1500);

  return (
    <div className="bg-white border border-amber-300 rounded-3xl p-6 sm:p-8 md:p-10 shadow-2xl space-y-5">
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
          <ClockIcon className="w-7 h-7 text-amber-600" />
        </div>
        <span className="text-xs font-bold text-amber-800 uppercase tracking-widest block">
          Complete Your Booking
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900">Payment Pending</h1>
        <p className="text-xs text-stone-600 font-medium">
          Please complete your payment to register and receive your official couple entry pass.
        </p>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl text-center">
          {error}
        </div>
      )}

      {/* Prominent Registration Number Badge */}
      <div className="bg-gradient-to-r from-amber-50 via-rose-50 to-amber-50 border border-amber-300 rounded-2xl p-4 text-center space-y-1 shadow-inner">
        <span className="text-[11px] font-bold text-amber-900 uppercase tracking-widest block">
          રજીસ્ટ્રેશન નંબર (Registration Pass ID)
        </span>
        <span className="text-2xl sm:text-3xl font-extrabold text-amber-700 tracking-tight block select-all">
          {statusData.inquiryId}
        </span>
        <span className="text-[10px] text-stone-600 block font-medium">
          Save this ID for reference &amp; venue check-in
        </span>
      </div>

      {/* Verification Notice Badge */}
      <div className="p-3 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-center space-y-1">
        <span className="text-[11px] font-bold text-amber-900 inline-flex items-center justify-center gap-1.5 flex-wrap">
          <ShieldCheckIcon className="w-4 h-4 text-amber-700 flex-shrink-0" />
          <span>કૃપા કરીને પેમેન્ટ કરતાં પહેલાં તમારી વિગતો (નામ અને મોબાઈલ નંબર) ચકાસી લો.</span>
        </span>
        <span className="text-[10px] text-amber-800 font-medium block">
          Please verify your registered couple name and mobile number below before proceeding.
        </span>
      </div>

      {/* Couple Registration Details Card */}
      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 sm:p-5 text-xs space-y-3 text-stone-700">
        <div className="flex justify-between items-center border-b border-stone-200/60 pb-2">
          <span className="text-stone-500 font-medium">Inquiry / Token ID:</span>
          <span className="font-extrabold text-sm text-rose-700">{statusData.inquiryId}</span>
        </div>

        {/* Couple Name Highlighted */}
        <div className="flex justify-between items-center border-b border-stone-200/60 pb-2">
          <span className="text-stone-500 font-medium flex items-center gap-1.5">
            <UserIcon className="w-3.5 h-3.5 text-stone-400" />
            <span>Couple Name:</span>
          </span>
          <span className="font-extrabold text-stone-900 text-right">{coupleDisplayName}</span>
        </div>

        {/* Registered Phone Number */}
        {statusData.phoneNumber && (
          <div className="flex justify-between items-center border-b border-stone-200/60 pb-2">
            <span className="text-stone-500 font-medium flex items-center gap-1.5">
              <PhoneIcon className="w-3.5 h-3.5 text-stone-400" />
              <span>Mobile Number:</span>
            </span>
            <span className="font-extrabold text-stone-900">{statusData.phoneNumber}</span>
          </div>
        )}

        <div className="flex justify-between items-center border-b border-stone-200/60 pb-2">
          <span className="text-stone-500 font-medium flex items-center gap-1.5">
            <CalendarIcon className="w-3.5 h-3.5 text-stone-400" />
            <span>Seminar Slot:</span>
          </span>
          <span className="font-semibold text-stone-900 text-right max-w-[220px] truncate">
            {statusData.programName}
          </span>
        </div>

        <div className="flex justify-between items-center border-b border-stone-200/60 pb-2">
          <span className="text-stone-500 font-medium">Date &amp; Time:</span>
          <span className="font-semibold text-stone-900 text-right">
            {formatIndianDate(statusData.programDate)}
            {statusData.programTime ? ` • ${statusData.programTime}` : ''}
          </span>
        </div>

        {statusData.venue && (
          <div className="flex justify-between items-center border-b border-stone-200/60 pb-2">
            <span className="text-stone-500 font-medium flex items-center gap-1.5">
              <MapPinIcon className="w-3.5 h-3.5 text-stone-400" />
              <span>Venue:</span>
            </span>
            <span className="font-semibold text-stone-900 text-right max-w-[220px] truncate">
              {statusData.venue}
            </span>
          </div>
        )}

        {/* Current Tier & Ticket Info */}
        {(statusData.zoneName || currentActiveZone) && (
          <div className="flex justify-between items-center border-b border-stone-200/60 pb-2">
            <span className="text-stone-500 font-medium flex items-center gap-1.5">
              <TicketIcon className="w-3.5 h-3.5 text-stone-400" />
              <span>Selected Seating Category:</span>
            </span>
            <span className="font-extrabold text-stone-900 text-right">
              {currentActiveZone?.name || (isOriginalZoneNowFull ? `${registeredZoneObj?.name} (Housefull)` : statusData.zoneName)}
            </span>
          </div>
        )}

        <div className="flex justify-between items-center pt-1">
          <div>
            <span className="text-stone-500 font-bold uppercase tracking-wider block">Couple Seminar Fee:</span>
            <span className="text-[10px] text-stone-400 font-medium">Admit 1 Couple (2 Entries)</span>
          </div>
          <span className="text-lg font-extrabold text-stone-900">₹{fee.toLocaleString('en-IN')}</span>
        </div>

      </div>

      {/* Seating Category Selector for Multi-tier Events */}
      {statusData.hasZones && statusData.zones && statusData.zones.length > 0 && (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
              <TicketIcon className="w-4 h-4 text-rose-600" />
              <span>Choose Category / બેઠક શ્રેણી પસંદ કરો</span>
            </span>
            <span className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
              1 Couple (2 Entries)
            </span>
          </div>

          {isOriginalZoneNowFull && availableZones.length > 0 && (
            <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-xs font-bold text-rose-900 flex items-start gap-2">
              <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                તમારી અગાઉ પસંદ કરેલી શ્રેણી <strong>{registeredZoneObj?.name}</strong> હાલ <strong>Housefull</strong> (તમામ સીટો પૂર્ણ) થઈ ગઈ છે. કૃપા કરીને નીચે ઉપલબ્ધ શ્રેણી પસંદ કરીને પેમેન્ટ પૂર્ણ કરો.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {statusData.zones.map((zone) => {
              const isZoneFull = isPaymentZoneFull(zone);
              const isSelected = !isZoneFull && currentActiveZone?.id === zone.id;
              const isPureLove = zone.id === 'zone-pure-love' || zone.name.toLowerCase().includes('pure') || zone.price === 3000;

              return (
                <div
                  key={zone.id}
                  onClick={() => {
                    if (isZoneFull) return;
                    setSelectedZoneId?.(zone.id);
                  }}
                  aria-disabled={isZoneFull}
                  className={`p-4 rounded-2xl border-2 transition-all relative flex flex-col justify-between ${isZoneFull
                      ? 'border-stone-200 bg-stone-100 opacity-65 cursor-not-allowed select-none'
                      : isSelected
                        ? isPureLove
                          ? 'border-amber-500 bg-gradient-to-br from-amber-500/10 via-amber-50 to-rose-50/50 shadow-md ring-2 ring-amber-400/30 cursor-pointer'
                          : 'border-rose-600 bg-rose-50/60 shadow-md ring-2 ring-rose-500/20 cursor-pointer'
                        : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/50 cursor-pointer'
                    }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${isZoneFull
                          ? 'bg-stone-200 text-stone-600 border border-stone-300'
                          : isPureLove
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-rose-100 text-rose-800 border border-rose-200'
                        }`}>
                        {isZoneFull ? <LockIcon className="w-3 h-3" /> : isPureLove ? <CrownIcon className="w-3 h-3" /> : <SparklesIcon className="w-3 h-3" />}
                        <span>{isPureLove ? 'Premium Couple Pass' : 'Classic Couple Pass'}</span>
                      </span>
                      {isZoneFull ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 border border-rose-300">
                          <LockIcon className="w-3 h-3 shrink-0" />
                          <span>HOUSEFULL</span>
                        </span>
                      ) : (
                        <div className={`w-4 h-4 rounded-full border flex items-center justify-center text-[10px] font-black ${isSelected ? 'bg-rose-600 border-rose-600 text-white' : 'border-stone-300 text-transparent'
                          }`}>
                          ✓
                        </div>
                      )}
                    </div>

                    <h4 className="text-base font-black text-stone-900 flex items-center gap-1.5">
                      <span>{zone.name}</span>
                      <span className="text-xs font-bold text-stone-500">
                        ({isPureLove ? 'પ્યોર લવ' : 'વૉર્મ હગ'})
                      </span>
                    </h4>
                    {isZoneFull && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-extrabold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                        <LockIcon className="w-3 h-3 shrink-0" />
                        <span>Housefull / Sold Out (તમામ સીટો પૂર્ણ)</span>
                      </div>
                    )}

                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="text-xl font-black text-rose-600">₹{zone.price.toLocaleString('en-IN')}</span>
                      <span className="text-[10px] text-stone-500 font-semibold">/ couple</span>
                    </div>

                    {/* Inclusions list */}
                    <ul className="mt-2.5 space-y-1.5 text-[11px] text-stone-700 font-medium">
                      {isPureLove ? (
                        <>
                          <li className="flex items-start gap-1.5 font-bold text-amber-900">
                            <StarIcon className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                            <span>Near-Stage Priority Seating (સ્ટેજની નજીક બેઠક)</span>
                          </li>
                          <li className="text-[10px] text-amber-800/90 bg-amber-100/60 p-1.5 rounded-lg font-medium leading-tight border border-amber-200/80">
                            *નાની નોંધ: બેઠક વ્યવસ્થા ૩જી હરોળથી શરૂ થશે (૧લી અને ૨જી રો માનવંતા અતિથિઓ/VVIPs માટે આરક્ષિત છે)*
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600">✓</span>
                            <span>એક દૂજે કે લિયે પુસ્તક (Ek Duje Ke Liye Book)</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600">✓</span>
                            <span>સંપૂર્ણ ગિફ્ટ કિટ (ગોલ્ડન રોઝ, વર્કબુક, પેન, બેગ, કાર્ડ્સ)</span>
                          </li>
                        </>
                      ) : (
                        <>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600">✓</span>
                            <span>જનરલ કપલ બેઠક વ્યવસ્થા (General Couple Seating)</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600">✓</span>
                            <span>ગોલ્ડન રોઝ + રિલેશનશિપ વર્કબુક + હનુમાન ચાલીસા</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600">✓</span>
                            <span>કપલ પેન + કપલ બેગ + પ્રોમિસ &amp; થેંક યુ કાર્ડ્સ</span>
                          </li>
                        </>
                      )}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Non-Refundable Policy */}
      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-center space-y-1">
        <span className="text-[11px] font-bold text-amber-900 flex items-center justify-center gap-1.5">
          <AlertTriangleIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
          <span>Non-Refundable &amp; No Event Transfer Policy</span>
        </span>
        <p className="text-[10px] text-amber-800 font-medium leading-relaxed">
          સેમિનાર ફી 100% નોન-રિફંડેબલ છે અને આગામી ઇવેન્ટમાં ટ્રાન્સફર થશે નહીં. ન આવી શકો તો તમારી જાતે અન્ય કપલને પાસ આપી શકો છો (પર્સનલાઇઝ્ડ ગિફ્ટ/ફોટો બદલાશે નહીં).
        </p>
      </div>

      {/* Conditional States */}
      {statusData.isCompleted ? (
        <div className="space-y-4">
          <div className="p-5 bg-stone-50 border border-stone-200/90 rounded-3xl text-left space-y-3 shadow-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-stone-200 border border-stone-300 text-stone-800 font-extrabold text-[11px] rounded-lg uppercase tracking-wider">
                <span>EVENT COMPLETED • કાર્યક્રમ પૂર્ણ થયેલ છે</span>
              </span>
              {redirectCountdown !== null && redirectCountdown > 0 && (
                <span className="text-[11px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-0.5 rounded-full animate-pulse">
                  Redirecting in {redirectCountdown}s...
                </span>
              )}
            </div>

            <div className="space-y-2 text-xs text-stone-700 leading-relaxed font-medium">
              <p className="font-extrabold text-stone-900 text-sm">
                આ સેમિનાર પૂર્ણ થઈ ગયેલ છે (Event Already Concluded).
              </p>
              <p>
                <strong>ગુજરાતી:</strong> આ કાર્યક્રમની તારીખ પૂર્ણ થઈ ગઈ હોવાથી હવે પેમેન્ટ સ્વીકારવામાં આવતું નથી. તમે નીચે આપેલ નવા આગામી સેમિનાર માટે સીટ બુક કરાવી શકો છો.
              </p>
              <p className="text-stone-500">
                <strong>English:</strong> This event has already taken place and is now concluded. Online payments are closed. Please register for our next upcoming event below.
              </p>
            </div>
          </div>

          <button
            disabled
            className="w-full py-4 bg-stone-200 text-stone-400 font-bold rounded-2xl cursor-not-allowed text-xs uppercase tracking-wider"
          >
            Event Concluded / Closed (કાર્યક્રમ પૂર્ણ થયેલ છે)
          </button>

          {/* Redirect Card to Next Upcoming Event */}
          {statusData.nextUpcomingEvent ? (
            <div className="p-5 bg-gradient-to-br from-rose-50 via-amber-50 to-rose-50 border-2 border-rose-300 rounded-3xl space-y-3 text-left shadow-md">
              <div className="flex items-center gap-2">
                <SparklesIcon className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span className="text-xs font-black uppercase text-rose-900 tracking-wider">
                  Next Upcoming Seminar (આગામી નવો સેમિનાર)
                </span>
              </div>
              <div className="space-y-1">
                <h4 className="font-extrabold text-stone-900 text-base">
                  {statusData.nextUpcomingEvent.name}
                </h4>
                <p className="text-xs text-stone-600 font-medium flex items-center gap-1 flex-wrap">
                  <MapPinIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                  <span>{statusData.nextUpcomingEvent.city} &bull; {formatIndianDate(statusData.nextUpcomingEvent.date)}{' '}
                    {statusData.nextUpcomingEvent.time ? `(${statusData.nextUpcomingEvent.time})` : ''}</span>
                </p>
              </div>
              <Link
                href={`/event/${statusData.nextUpcomingEvent.slug}`}
                className="w-full py-3.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-extrabold rounded-2xl transition-all shadow-lg shadow-rose-600/25 flex items-center justify-center gap-2 text-xs uppercase tracking-wider cursor-pointer active:scale-[0.99]"
              >
                <span>Register for Upcoming Seminar Now →</span>
              </Link>
            </div>
          ) : (
            <Link
              href="/"
              className="inline-block w-full py-3.5 bg-stone-900 hover:bg-stone-800 text-white font-extrabold rounded-2xl transition-all text-center text-xs shadow-md cursor-pointer"
            >
              ← Browse All Upcoming Seminars (બધા સેમિનાર જુઓ)
            </Link>
          )}
        </div>
      ) : statusData.isPaymentEnabled === false || statusData.earlyRegistrationMode ? (
        <div className="space-y-3">
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-left text-xs space-y-2 text-stone-800">
            <div className="font-extrabold text-rose-900 text-xs flex items-center gap-1.5">
              <ShieldCheckIcon className="w-4 h-4 text-rose-700 flex-shrink-0" />
              <span>Online Payment Opening Soon &bull; ઓનલાઇન પેમેન્ટ ટૂંક સમયમાં શરૂ થશે</span>
            </div>
            <p className="text-stone-700 leading-relaxed">
              <strong>English:</strong> Registration is accepted. Online payment for this event will be enabled shortly. You will receive a direct payment link on your registered WhatsApp number once payment opens. Your seat will be confirmed after successful payment.
            </p>
            <p className="text-stone-700 leading-relaxed">
              <strong>ગુજરાતી:</strong> તમારી નોંધણી સ્વીકારાઈ ગઈ છે. આ કાર્યક્રમ માટે ઓનલાઈન પેમેન્ટની સુવિધા ટૂંક સમયમાં શરૂ કરવામાં આવશે. પેમેન્ટ શરૂ થયા પછી તમારા WhatsApp પર લિંક મોકલવામાં આવશે.
            </p>
          </div>

          <button
            disabled
            className="w-full py-4 bg-stone-200 text-stone-500 font-bold rounded-2xl cursor-not-allowed text-xs uppercase tracking-wider"
          >
            Online Payment Opening Soon (ઓનલાઈન પેમેન્ટ ટૂંક સમયમાં શરૂ થશે)
          </button>
        </div>
      ) : statusData.isHousefull || statusData.isClosed || allZonesFull ? (
        <div className="space-y-3">
          <div className="p-4 bg-rose-50 border border-rose-300 rounded-2xl text-left text-xs space-y-2 text-stone-800">
            <div className="font-extrabold text-rose-900 text-sm flex items-center gap-1.5">
              <AlertTriangleIcon className="w-5 h-5 text-rose-600 flex-shrink-0" />
              <span>
                {statusData.isClosed
                  ? 'REGISTRATION CLOSED • નોંધણી બંધ છે'
                  : 'HOUSEFULL • તમામ બેઠકો પૂર્ણ થયેલ છે'}
              </span>
            </div>
            <p className="text-stone-700 leading-relaxed font-medium">
              <strong>ગુજરાતી:</strong>{' '}
              {statusData.isClosed
                ? 'આ કાર્યક્રમ માટે રજીસ્ટ્રેશન બંધ કરવામાં આવેલ છે.'
                : 'આ કાર્યક્રમ માટે તમામ નિર્ધારિત બેઠકો પૂર્ણ (Housefull) થઈ ગઈ છે. તેથી હવે પેમેન્ટ સ્વીકારવામાં આવતું નથી.'}
            </p>
            <p className="text-stone-700 leading-relaxed font-medium">
              <strong>English:</strong>{' '}
              {statusData.isClosed
                ? 'Registrations for this seminar are currently closed.'
                : 'This seminar is completely Housefull. Full capacity has been reached, so online payment is now closed.'}
            </p>
          </div>

          <button
            disabled
            className="w-full py-4 bg-stone-200 text-stone-500 font-bold rounded-2xl cursor-not-allowed text-xs uppercase tracking-wider"
          >
            {statusData.isClosed
              ? 'Registration Closed (નોંધણી બંધ છે)'
              : 'Housefull / Sold Out (બેઠકો પૂર્ણ થયેલ છે)'}
          </button>

          <Link
            href="/"
            className="inline-block w-full py-3.5 bg-stone-900 hover:bg-stone-800 text-white font-bold rounded-2xl transition-all text-center text-xs shadow-md cursor-pointer"
          >
            ← View Other Upcoming Events (અન્ય સેમિનાર જુઓ)
          </Link>
        </div>
      ) : (
        <button
          onClick={() => handlePayNow(currentActiveZone?.id || selectedZoneId)}
          disabled={paying || (zonesList.length > 0 && (!currentActiveZone || isPaymentZoneFull(currentActiveZone)))}
          className="w-full py-4 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold rounded-2xl transition-all shadow-xl shadow-rose-600/25 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
        >
          {paying ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Opening Razorpay Gateway...</span>
            </>
          ) : (
            <>
              <TicketIcon className="w-4 h-4" />
              <span>Pay ₹{fee.toLocaleString('en-IN')} via Razorpay</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
