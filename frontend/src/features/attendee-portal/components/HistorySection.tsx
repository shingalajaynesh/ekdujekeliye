'use client';

import React from 'react';
import Link from 'next/link';
import { AttendeeTicket } from '../types';
import { SectionHeading, EmptyState } from './PortalShared';
import { usePortalLanguage } from '../i18n/LanguageContext';
import { CheckSquareIcon, StarIcon } from '@/components/Icons';

export function HistorySection({ tickets }: { tickets: AttendeeTicket[] }) {
  const { t, sectionLabels, resolveBadge } = usePortalLanguage();

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow={t.common.historyEyebrow}
        title={sectionLabels.history}
        description={t.common.historyDesc}
      />

      {!tickets.length && (
        <EmptyState title={t.common.historyEmptyTitle}>
          {t.common.historyEmptyBody}
        </EmptyState>
      )}

      <div className="space-y-4">
        {tickets.map(tkt => (
          <article
            key={tkt.inquiryId}
            className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
                {tkt.programDateFormatted}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-100 text-stone-700 text-xs font-bold border border-stone-200">
                {resolveBadge(tkt.status, tkt.attendanceStatus)}
              </span>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
                {tkt.programName}
              </h2>
              <p className="text-stone-500 text-xs sm:text-sm mt-1">
                {[tkt.venue, tkt.city, `Ref: ${tkt.inquiryId}`].filter(Boolean).join(' • ')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-stone-100">
              <Link
                href={tkt.passUrl}
                className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs uppercase tracking-wider rounded-xl transition-all"
              >
                {t.common.previousPass}
              </Link>
              <Link
                href={tkt.galleryUrl || '/dashboard?section=memories'}
                className="text-xs font-bold text-rose-700 hover:text-rose-900 uppercase tracking-wider"
              >
                {sectionLabels.memories} →
              </Link>
              <Link
                href="/dashboard?section=payments"
                className="text-xs font-bold text-rose-700 hover:text-rose-900 uppercase tracking-wider"
              >
                {sectionLabels.payments} →
              </Link>
              {tkt.feedbackUrl && (
                <Link
                  href={tkt.feedbackUrl}
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-900 uppercase tracking-wider ml-auto"
                >
                  <StarIcon className="w-3.5 h-3.5" />
                  <span>{t.common.shareFeedback}</span>
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
