'use client';

import React from 'react';
import Link from 'next/link';
import { AttendeeTicket } from '../types';
import { SectionHeading, EmptyState, Portrait } from './PortalShared';
import { usePortalLanguage } from '../i18n/LanguageContext';
import { ImageIcon } from '@/components/Icons';

export function MemoriesSection({ tickets }: { tickets: AttendeeTicket[] }) {
  const { t, sectionLabels } = usePortalLanguage();

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow={t.common.memoriesEyebrow}
        title={sectionLabels.memories}
        description={t.common.memoriesDesc}
      />

      {!tickets.length && (
        <EmptyState title={t.common.memoriesEmptyTitle}>
          {t.common.memoriesEmptyBody}
        </EmptyState>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {tickets.map(tkt => (
          <article
            key={tkt.inquiryId}
            className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 space-y-4 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <Portrait src={tkt.couplePhoto} name={tkt.coupleName} />

              <div>
                <span className="text-[10px] font-extrabold text-stone-500 uppercase tracking-wider block">
                  {tkt.programDateFormatted}
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight mt-0.5">
                  {tkt.programName}
                </h2>
                <p className="text-rose-700 font-bold text-sm">
                  {tkt.coupleName}
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-stone-100">
              <div className="flex flex-wrap items-center gap-2">
                {tkt.couplePhoto && (
                  <a
                    href={tkt.couplePhoto}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-white hover:bg-stone-50 text-stone-700 font-bold border border-stone-200 rounded-xl text-xs uppercase tracking-wider transition-all"
                  >
                    {t.common.openPortrait} ↗
                  </a>
                )}
                <Link
                  href={tkt.galleryUrl || '/contact'}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all shadow-md shadow-rose-600/20"
                >
                  {t.common.openGallery}
                </Link>
              </div>

              {tkt.eventPhotoLink ? (
                <a
                  href={tkt.eventPhotoLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 hover:text-rose-900 underline underline-offset-4"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{t.common.viewPublishedAlbum} →</span>
                </a>
              ) : (
                <p className="text-xs text-stone-500 italic">
                  {t.common.albumNotPublished}
                </p>
              )}

              {!tkt.couplePhoto && tkt.photoUploadUrl && (
                <Link
                  href={tkt.photoUploadUrl}
                  className="block text-xs font-bold text-amber-700 hover:text-amber-900"
                >
                  + {t.common.addCouplePortrait}
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
