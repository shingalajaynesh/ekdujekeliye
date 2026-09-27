'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AttendeeDashboardData, DashboardSection } from '../types';
import { activityApi, ActivityItem } from '@/services/activityApi';
import { Portrait } from './PortalShared';
import { usePortalLanguage } from '../i18n/LanguageContext';
import {
  TicketIcon,
  HeartHandshakeIcon,
  ActivityIcon,
  ImageIcon,
  CheckSquareIcon,
  DollarSignIcon
} from '@/components/Icons';

// Persistent memory cache for Home section spotlight activity (prevents layout shift and re-fetch jank)
const homeActivityCache = new Map<string, ActivityItem | null>();

export function HomeSection({
  data,
  onNavigate
}: {
  data: AttendeeDashboardData;
  onNavigate: (section: DashboardSection) => void;
}) {
  const { t, language, resolveBadge } = usePortalLanguage();
  const next = data.activePasses[0];
  const portrait = [...data.activePasses, ...data.pastEvents].find(ticket => ticket.couplePhoto);
  const inquiryId = next?.inquiryId || data.pastEvents[0]?.inquiryId;
  const showActivities = !data.portal.hiddenSections.includes('activities');
  const showMemories = !data.portal.hiddenSections.includes('memories');
  const showHistory = !data.portal.hiddenSections.includes('history');

  const [activity, setActivity] = useState<ActivityItem | null>(() => {
    return inquiryId ? homeActivityCache.get(inquiryId) || null : null;
  });

  useEffect(() => {
    let current = true;
    if (inquiryId && showActivities && !homeActivityCache.has(inquiryId)) {
      activityApi
        .getActivities(inquiryId)
        .then(res => {
          const act = res.activities.find(a => !a.isCompleted) || res.activities[0] || null;
          homeActivityCache.set(inquiryId, act);
          if (current) setActivity(act);
        })
        .catch(() => {});
    }
    return () => {
      current = false;
    };
  }, [inquiryId, showActivities]);

  const heroTitle =
    data.portal.homeTitle && data.portal.homeTitle !== 'A little closer, every day.'
      ? data.portal.homeTitle
      : language === 'gu'
      ? 'દરરોજ એકબીજાની થોડા વધુ નજીક.'
      : language === 'hi'
      ? 'हर दिन एक-दूसरे के थोड़ा और करीब।'
      : 'A little closer, every day.';

  const displayName =
    portrait?.coupleName ||
    (data.user.name.startsWith('Attendee')
      ? language === 'gu'
        ? 'સ્વાગત છે'
        : language === 'hi'
        ? 'स्वागत है'
        : 'Welcome'
      : data.user.name);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* 1. Welcome Hero Card (Matching Website Hero Design) */}
      <section className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-10 shadow-xl shadow-stone-900/5 relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-rose-100/40 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-amber-100/40 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold uppercase tracking-wider shadow-xs">
              <HeartHandshakeIcon className="w-3.5 h-3.5 text-rose-600" />
              <span>{t.common.madeForTwo}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-stone-900 tracking-tight leading-tight">
              {heroTitle}
              <br />
              <span className="text-gradient-royal">
                {displayName}
              </span>
            </h1>

            <p className="text-stone-600 text-sm sm:text-base leading-relaxed max-w-xl font-normal">
              {data.portal.homeIntro || t.common.welcomeSubtitle}
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate(next || !showActivities ? 'passes' : 'activities')}
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-2xl transition-all shadow-xl shadow-rose-600/25 text-xs sm:text-sm uppercase tracking-wider transform hover:scale-105 active:scale-95 cursor-pointer touch-manipulation"
              >
                <TicketIcon className="w-4 h-4" />
                <span>{next || !showActivities ? t.common.viewPasses : t.common.exploreActivities}</span>
              </button>

              {next && showActivities && (
                <button
                  type="button"
                  onClick={() => onNavigate('activities')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 bg-white hover:bg-stone-50 text-stone-700 font-bold border border-stone-200 rounded-2xl text-xs sm:text-sm uppercase tracking-wider transition-all cursor-pointer touch-manipulation active:scale-95"
                >
                  <ActivityIcon className="w-4 h-4 text-rose-600" />
                  <span>{t.sections.activities}</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center">
            <div className="w-full max-w-[280px]">
              <Portrait
                src={portrait?.couplePhoto}
                name={portrait?.coupleName || (data.user.name.startsWith('Attendee') ? 'Ek Duje Ke Liye' : data.user.name)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Next Experience / Active Pass Card */}
      <section className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 space-y-5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold uppercase tracking-wider shadow-xs">
            <span>{next ? t.common.nextExperience : (language === 'gu' ? 'નવી શરૂઆત' : language === 'hi' ? 'नई शुरुआत' : 'A New Chapter')}</span>
          </div>
          {next && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold tracking-wide">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>{resolveBadge(next.status, next.attendanceStatus)}</span>
            </span>
          )}
        </div>

        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            {next?.programName || (language === 'gu' ? 'તમારો આગામી કાર્યક્રમ' : language === 'hi' ? 'आपका आगामी कार्यक्रम' : 'Your Next Event')}
          </h2>
          <p className="text-stone-600 text-sm sm:text-base mt-1">
            {next
              ? [next.programDateFormatted, next.programTime, next.venue, next.city].filter(Boolean).join(' • ')
              : (language === 'gu'
                  ? 'હજુ સુધી કોઈ આગામી કાર્યક્રમ બુક કરેલ નથી. નવા કાર્યક્રમો જુઓ અને તમારી બેઠક બુક કરો.'
                  : language === 'hi'
                  ? 'अभी तक कोई आगामी कार्यक्रम बुक नहीं है। नए कार्यक्रम देखें और अपनी सीट बुक करें।'
                  : 'No upcoming event booked yet. Explore upcoming programs and reserve your couple pass.')}
          </p>
        </div>

        {next && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-stone-50/80 border border-stone-200/80 rounded-2xl">
            <div>
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                {t.common.gate}
              </span>
              <strong className="text-sm sm:text-base font-extrabold text-stone-900 block mt-0.5">
                {next.gate || 'Gate Entry'}
              </strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                {t.common.zone}
              </span>
              <strong className="text-sm sm:text-base font-extrabold text-rose-700 block mt-0.5">
                {next.zoneName || 'Seating'}
              </strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                Booking Reference
              </span>
              <strong className="text-xs sm:text-sm font-bold font-mono text-stone-900 block mt-0.5">
                {next.inquiryId}
              </strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                Status
              </span>
              <strong className="text-xs sm:text-sm font-bold text-stone-900 block mt-0.5">
                {resolveBadge(next.status, next.attendanceStatus)}
              </strong>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {next ? (
            <button
              type="button"
              onClick={() => onNavigate('passes')}
              className="inline-flex items-center gap-2 px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-2xl transition-all shadow-md shadow-rose-600/20 text-xs sm:text-sm uppercase tracking-wider cursor-pointer"
            >
              <TicketIcon className="w-4 h-4" />
              <span>{t.common.downloadPass}</span>
            </button>
          ) : (
            <Link
              href="/#events"
              className="inline-flex items-center gap-2 px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-2xl transition-all shadow-md shadow-rose-600/20 text-xs sm:text-sm uppercase tracking-wider"
            >
              <span>{t.common.exploreEvents}</span>
            </Link>
          )}

          {next?.mapsUrl && (
            <a
              href={next.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs sm:text-sm font-bold text-rose-700 hover:text-rose-900 underline underline-offset-4"
            >
              {t.common.getVenueDirections} ↗
            </a>
          )}
        </div>
      </section>

      {/* 3. Two Grid Cards: Activities & Memories */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {showActivities && (
          <section className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold uppercase tracking-wider">
                <ActivityIcon className="w-3.5 h-3.5 text-amber-600" />
                <span>{t.common.timeTogether}</span>
              </div>
              <h2 className="text-xl font-bold text-stone-900 tracking-tight">
                {activity?.title || t.common.coupleSanctuaryTitle}
              </h2>
              <p className="text-stone-600 text-sm leading-relaxed font-normal">
                {activity?.description || t.common.coupleSanctuarySubtitle}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-stone-100">
              <button
                type="button"
                onClick={() => onNavigate('activities')}
                className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-900 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
              >
                {activity ? (activity.userResponse ? t.common.continueActivity : t.common.startActivity) : t.common.exploreActivities} →
              </button>
              {activity && (
                <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                  {activity.estimatedMinutes} mins
                </span>
              )}
            </div>
          </section>
        )}

        {showMemories && (
          <section className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold uppercase tracking-wider">
                <ImageIcon className="w-3.5 h-3.5 text-rose-600" />
                <span>{t.common.yourStory}</span>
              </div>
              <h2 className="text-xl font-bold text-stone-900 tracking-tight">
                {t.common.keepMomentsClose}
              </h2>
              <p className="text-stone-600 text-sm leading-relaxed font-normal">
                {t.common.keepMomentsDesc}
              </p>
            </div>

            <div className="pt-3 border-t border-stone-100">
              <button
                type="button"
                onClick={() => onNavigate('memories')}
                className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-900 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
              >
                {t.common.openMemories} →
              </button>
            </div>
          </section>
        )}
      </div>

      {/* 4. Quick Access Ledger Links */}
      <section className="bg-white border border-stone-200/80 rounded-3xl p-4 sm:p-6 shadow-xl shadow-stone-900/5 divide-y divide-stone-100">
        {showHistory && (
          <div className="flex items-center justify-between gap-3 py-3 px-2">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-stone-100 text-stone-600 flex items-center justify-center">
                <CheckSquareIcon className="w-4 h-4" />
              </div>
              <span className="text-sm font-bold text-stone-800">{t.common.pastRecords}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-bold text-rose-700 hover:text-rose-900 uppercase tracking-wider"
            >
              {t.common.viewHistory} →
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 py-3 px-2">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-stone-100 text-stone-600 flex items-center justify-center">
              <DollarSignIcon className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold text-stone-800">{t.common.paymentsAndBookings}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('payments')}
            className="text-xs font-bold text-rose-700 hover:text-rose-900 uppercase tracking-wider"
          >
            {t.common.viewPayments} →
          </button>
        </div>
      </section>
    </div>
  );
}
