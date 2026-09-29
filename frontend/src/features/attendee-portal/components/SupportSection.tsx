'use client';

import React from 'react';
import Link from 'next/link';
import { AttendeeDashboardData, AttendeeTicket } from '../types';
import { SectionHeading } from './PortalShared';
import { usePortalLanguage } from '../i18n/LanguageContext';
import { MessageCircleIcon, PhoneIcon, MessageSquareIcon, MapPinIcon } from '@/components/Icons';

export function SupportSection({
  support,
  tickets
}: {
  support: AttendeeDashboardData['support'];
  tickets: AttendeeTicket[];
}) {
  const { t, sectionLabels } = usePortalLanguage();
  const whatsapp = support.whatsapp.replace(/\D/g, '');
  const phone = support.phone.replace(/[^+\d]/g, '');

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow={t.common.supportEyebrow}
        title={sectionLabels.support}
        description={t.common.supportDesc}
      />

      {/* Main Support Panel */}
      <div className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 space-y-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
            {t.common.contactEventTeam}
          </h2>
          <p className="text-stone-600 text-sm mt-1">
            {t.common.contactEventTeamDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {whatsapp && (
            <a
              href={'https://wa.me/' + whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl transition-all shadow-md shadow-emerald-600/25 text-xs uppercase tracking-wider"
            >
              <MessageCircleIcon className="w-4 h-4" />
              <span>{t.common.whatsappSupport}</span>
            </a>
          )}

          {phone && (
            <a
              href={'tel:' + phone}
              className="px-4 py-3 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-2"
            >
              <PhoneIcon className="w-3.5 h-3.5 text-stone-700" />
              <span>{t.common.callSupport(support.phone)}</span>
            </a>
          )}

          {support.email && (
            <a
              href={'mailto:' + encodeURIComponent(support.email)}
              className="px-4 py-3 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-2"
            >
              <MessageSquareIcon className="w-3.5 h-3.5 text-stone-700" />
              <span>{t.common.emailSupport}</span>
            </a>
          )}

          <Link
            href="/contact"
            className="text-xs font-bold text-rose-700 hover:text-rose-900 uppercase tracking-wider px-2"
          >
            {t.common.contactDetails} →
          </Link>
        </div>
      </div>

      {/* Venue Directions for Active Bookings */}
      <div className="space-y-4">
        {tickets
          .filter(tkt => !tkt.isPast)
          .map(tkt => (
            <article
              key={tkt.inquiryId}
              className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 space-y-3"
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h3 className="text-lg sm:text-xl font-extrabold text-stone-900">
                  {tkt.programName}
                </h3>
                <span className="text-xs font-mono font-bold text-stone-500 bg-stone-100 px-2.5 py-1 rounded-lg">
                  Ref: {tkt.inquiryId}
                </span>
              </div>

              <p className="text-sm font-semibold text-stone-700 flex items-center gap-1.5">
                <MapPinIcon className="w-4 h-4 text-stone-500 flex-shrink-0" />
                <span>{tkt.venue || 'Venue to be announced'}</span>
              </p>

              {tkt.mapsUrl && (
                <div className="pt-2">
                  <a
                    href={tkt.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 hover:text-rose-900 underline underline-offset-4"
                  >
                    <span>{t.common.getVenueDirections} ↗</span>
                  </a>
                </div>
              )}
            </article>
          ))}
      </div>

      {/* Arrival Guidelines */}
      <div className="bg-gradient-to-br from-rose-50 via-white to-amber-50 border border-rose-200/60 rounded-3xl p-6 sm:p-8 space-y-2">
        <h3 className="text-lg font-extrabold text-stone-900">
          {t.common.beforeYouArrive}
        </h3>
        <p className="text-stone-600 text-sm leading-relaxed">
          {t.common.beforeYouArriveDesc}
        </p>
      </div>
    </div>
  );
}
