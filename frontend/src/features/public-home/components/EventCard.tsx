'use client';

import React from 'react';
import Link from 'next/link';
import {
  MapPinIcon,
  CalendarIcon,
  ClockIcon,
  AlertTriangleIcon,
  TicketIcon
} from '../../../components/Icons';
import { formatIndianDate } from '../../../utils/dateFormat';
import { Program } from '../types';
import { WorldRecordSealIcon } from '../../../components/WorldRecordSealIcon';
import { safeSessionStorage } from '../../../utils/safeStorage';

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

  const displayZones = React.useMemo(() => {
    if (!prog.zones || prog.zones.length === 0) return [];
    if (!prog.isMegaEvent) return prog.zones;

    const items: typeof prog.zones = [];
    const seen = new Set<string>();

    for (const z of prog.zones) {
      const id = z.id.startsWith('zone-heartbeat') ? 'zone-heartbeat' : z.id;
      if (!seen.has(id)) {
        seen.add(id);
        items.push({
          ...z,
          id,
          name: z.name.split('—')[0].split('-')[0].trim()
        });
      }
    }
    return items;
  }, [prog.zones, prog.isMegaEvent]);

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
    <div className="bg-white border border-stone-200/90 hover:border-rose-400/70 rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 transition-all duration-300 shadow-md shadow-stone-200/50 hover:shadow-2xl hover:shadow-rose-950/10 flex flex-col justify-between space-y-4 sm:space-y-6 group">
      <div className="space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 sm:px-3 sm:py-1 bg-rose-50 border border-rose-200 text-rose-800 font-bold text-[11px] sm:text-xs rounded-lg uppercase tracking-wider">
              <MapPinIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-rose-600" />
              <span>{prog.city || 'Surat'}</span>
            </span>
            <span className="hidden sm:inline-block px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-900 font-bold text-[10px] rounded-lg uppercase tracking-wider">
              Couple Program
            </span>
          </div>
          <span className={`px-2.5 py-0.5 sm:px-3 sm:py-1 font-bold text-[10px] sm:text-[11px] rounded-lg border uppercase tracking-wider ${statusClass}`}>
            {statusLabel}
          </span>
        </div>

        <h3 className="text-xl sm:text-2xl font-extrabold text-stone-900 group-hover:text-rose-700 transition-colors leading-snug">
          {prog.name}
        </h3>

        <div className="space-y-2 sm:space-y-2.5 text-xs sm:text-sm text-stone-600">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <CalendarIcon className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span className="font-semibold text-stone-800">{formatIndianDate(prog.date)}</span>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <ClockIcon className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span className="font-medium text-stone-700">{prog.time}</span>
          </div>
          <div className="flex items-start gap-2.5 sm:gap-3">
            <MapPinIcon className="w-4 h-4 text-stone-500 flex-shrink-0 mt-0.5" />
            <span className="text-xs text-stone-600 leading-tight">
              {prog.venue || 'Venue to be announced'}
            </span>
          </div>
        </div>

        {(prog.isRecordAttempt || prog.isGuinnessAttempt) && (
          <div className="p-2.5 sm:p-3 bg-amber-50/80 border border-amber-300/80 rounded-xl sm:rounded-2xl flex items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <WorldRecordSealIcon className="w-4 h-4 flex-shrink-0" size={16} />
              <span className="text-[11px] sm:text-xs font-extrabold text-amber-950 uppercase tracking-wide truncate">
                {prog.recordTitle || 'World Record Attempt'}
              </span>
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-amber-900 bg-amber-100/90 px-2 py-0.5 rounded-lg border border-amber-300 flex-shrink-0">
              Couples Only
            </span>
          </div>
        )}

        {prog.hasZones && displayZones && displayZones.length > 0 && (
          <div className="space-y-1 sm:space-y-1.5 pt-0.5 sm:pt-1">
            <span className="text-[10px] uppercase font-extrabold text-stone-500 tracking-wider block">
              {displayZones.length} Seating Zones:
            </span>
            <div className="flex flex-wrap gap-1 sm:gap-1.5">
              {displayZones.map((z) => {
                const isClosedPublic = z.id === 'zone-heartbeat' || z.id.includes('heartbeat') || z.price === 999 ||
                                       z.id === 'zone-warm-hug' || z.id.includes('warm-hug') || z.price === 1499;
                return (
                  <span
                    key={z.id}
                    className={`px-2 py-0.5 sm:px-2 sm:py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold border ${
                      isClosedPublic
                        ? 'bg-stone-100 text-stone-500 border-stone-200'
                        : 'bg-stone-50 border-stone-200 text-stone-800'
                    }`}
                  >
                    <span className={isClosedPublic ? 'line-through opacity-70' : ''}>{z.name}</span>{' '}
                    <span className={isClosedPublic ? 'line-through text-stone-400' : 'font-bold text-rose-700'}>
                      ₹{z.price}
                    </span>
                    {isClosedPublic && (
                      <span className="ml-1 text-[9px] font-extrabold text-rose-700 bg-rose-50 px-1 py-0.2 rounded border border-rose-200">
                        Housefull
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {isEarlyReg && (
          <div className="p-2.5 sm:p-3 bg-rose-50/70 border border-rose-200/90 rounded-xl sm:rounded-2xl text-[10px] sm:text-[11px] text-rose-900 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <ClockIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
              <span>Early Registration Open (વહેલી નોંધણી શરૂ)</span>
            </div>
            <p className="text-stone-600 leading-relaxed font-medium">
              Register now without immediate payment. Online payment link will be sent on your WhatsApp shortly.
            </p>
          </div>
        )}
      </div>

      <div className="space-y-2.5 sm:space-y-3 pt-2.5 sm:pt-3 border-t border-stone-200">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] text-stone-500 font-semibold bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1 sm:px-3 sm:py-1.5">
          <span className="text-amber-800 flex items-center gap-1 sm:gap-1.5 font-bold">
            <AlertTriangleIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
            <span>Non-Refundable &amp; No Event Transfer</span>
          </span>
          <span className="text-stone-500 font-medium text-[9px] sm:text-[10px] hidden xs:inline sm:inline">(ફી રિફંડ કે ટ્રાન્સફર થશે નહીં)</span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4 pt-1">
          <div className="flex items-baseline justify-between sm:block">
            <span className="text-[10px] sm:text-[11px] text-stone-500 block uppercase font-bold tracking-wider">
              {prog.hasZones && prog.zones && prog.zones.length > 0 ? 'Couple Passes From' : 'Couple Pass'}
            </span>
            <span className="text-xl sm:text-2xl font-extrabold text-stone-900">
              ₹{prog.hasZones && prog.zones && prog.zones.length > 0
                ? Math.min(
                    ...(prog.zones.filter(z => !z.id.includes('heartbeat') && z.price !== 999 && !z.id.includes('warm-hug') && z.price !== 1499).map(z => z.price).length > 0
                      ? prog.zones.filter(z => !z.id.includes('heartbeat') && z.price !== 999 && !z.id.includes('warm-hug') && z.price !== 1499).map(z => z.price)
                      : prog.zones.map(z => z.price))
                  )
                : eventPrice}
            </span>
          </div>

          {isCompleted || isHousefull || isClosed ? (
            <button
              disabled
              className="w-full sm:w-auto px-5 sm:px-6 py-3 sm:py-2.5 bg-stone-200 text-stone-500 font-bold text-xs uppercase tracking-wider rounded-xl cursor-not-allowed min-h-[44px] text-center"
            >
              {isCompleted ? 'Completed' : isHousefull ? 'Housefull' : 'Closed'}
            </button>
          ) : isExternal ? (
            <a
              href={prog.externalRegistrationUrl || 'https://linktr.ee/ekdujekeliye'}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 sm:py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md text-center min-h-[44px]"
            >
              <span>Register on Portal</span>
            </a>
          ) : (
            <Link
              href={`/event/${prog.slug || prog.id}`}
              prefetch={true}
              onMouseEnter={() => {
                if (typeof window === 'undefined' || !prog) return;
                const key = (prog.slug || prog.id || '').toLowerCase();
                if (key) {
                  safeSessionStorage.setItem(`edkl_event_${key}`, JSON.stringify(prog));
                }
              }}
              onTouchStart={() => {
                if (typeof window === 'undefined' || !prog) return;
                const key = (prog.slug || prog.id || '').toLowerCase();
                if (key) {
                  safeSessionStorage.setItem(`edkl_event_${key}`, JSON.stringify(prog));
                }
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 sm:py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs sm:text-sm uppercase tracking-wider rounded-xl transition-all shadow-md hover:shadow-lg text-center transform active:scale-95 min-h-[44px]"
            >
              <TicketIcon className="w-4 h-4 flex-shrink-0" />
              <span>{prog.isMegaEvent ? 'Select Tier & Register' : (isEarlyReg ? 'Register Now' : 'Register for Seminar')}</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
