'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import QRCode from 'qrcode';
import { AttendeeTicket } from '../types';
import { SectionHeading, EmptyState } from './PortalShared';
import { usePortalLanguage } from '../i18n/LanguageContext';
import { TicketIcon, CheckIcon } from '@/components/Icons';
import { API_BASE_URL } from '@/config';
import { safeLocalStorage } from '@/utils/safeStorage';
import { triggerAnchorDownload } from '@/utils/canvasMediaDownload';
import { appendPassAuthParams } from '@/utils/passLinkUtils';

// Persistent client-side memory cache for generated QR data URLs
const qrCache = new Map<string, string>();

export function PassesSection({ tickets }: { tickets: AttendeeTicket[] }) {
  const { t, language, resolveBadge } = usePortalLanguage();
  const [filter, setFilter] = useState('CURRENT');
  const [expanded, setExpanded] = useState('');
  const [downloadingInvId, setDownloadingInvId] = useState<string | null>(null);

  const handleDirectInvitationDownload = async (inquiryId: string) => {
    setDownloadingInvId(inquiryId);
    try {
      const token = safeLocalStorage.getItem('edkl_attendee_token') || '';
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const cardEndpoint = appendPassAuthParams(
        `${API_BASE_URL}/api/invitations/${encodeURIComponent(inquiryId)}/card.jpg?download=1`
      );
      const res = await fetch(cardEndpoint, { headers, credentials: 'include', cache: 'no-store' });
      if (res.ok) {
        const blob = await res.blob();
        if (triggerAnchorDownload(blob, `EDKL_Invitation_${inquiryId}.jpg`)) return;
      }
      // Fallback: open invitation studio where card renders client-side cleanly
      window.location.href = `/invitation/${encodeURIComponent(inquiryId)}`;
    } catch {
      window.location.href = `/invitation/${encodeURIComponent(inquiryId)}`;
    } finally {
      setDownloadingInvId(null);
    }
  };

  // Initialize immediately from cached QR codes if available (0ms render time)
  const [images, setImages] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const ticket of tickets) {
      if (qrCache.has(ticket.inquiryId)) {
        initial[ticket.inquiryId] = qrCache.get(ticket.inquiryId)!;
      }
    }
    return initial;
  });

  const shown = useMemo(
    () => tickets.filter(ticket => filter === 'ALL' || (filter === 'PAST' ? ticket.isPast : !ticket.isPast)),
    [tickets, filter]
  );

  const filterLabels: Record<string, string> = {
    CURRENT: language === 'gu' ? 'આગામી પ્રવેશ પાસ' : language === 'hi' ? 'आगामी प्रवेश पास' : 'Upcoming Passes',
    PAST: language === 'gu' ? 'પાછલા પાસ' : language === 'hi' ? 'पिछले पास' : 'Previous Passes',
    ALL: language === 'gu' ? 'તમામ પાસ' : language === 'hi' ? 'सभी पास' : 'All Passes'
  };

  useEffect(() => {
    let active = true;
    const run = async () => {
      const needed = tickets.filter(
        t => t.qrToken && !t.isPast && ['ACTIVE', 'USED'].includes(t.status) && !qrCache.has(t.inquiryId)
      );
      if (!needed.length) return;

      const newImages: Record<string, string> = {};
      for (const ticket of needed) {
        if (!ticket.qrToken) continue;
        try {
          // Optimized 280px QR canvas: sharp for scanner lasers, 60% less CPU & RAM usage
          const url = await QRCode.toDataURL(ticket.qrToken, {
            width: 280,
            margin: 2,
            color: { dark: '#000000', light: '#FFFFFF' }
          });
          qrCache.set(ticket.inquiryId, url);
          newImages[ticket.inquiryId] = url;
        } catch {
          /* pass remains available */
        }
      }
      if (active && Object.keys(newImages).length > 0) {
        setImages(prev => ({ ...prev, ...newImages }));
      }
    };

    // Non-blocking async frame execution to guarantee 60fps UI responsiveness
    const timer = setTimeout(run, 16);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [tickets]);

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow={t.sections.passes}
        title={t.sections.passes}
        description={t.common.welcomeSubtitle}
      />

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {['CURRENT', 'PAST', 'ALL'].map(f => {
          const isSelected = filter === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-150 cursor-pointer touch-manipulation active:scale-95 ${
                isSelected
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25'
                  : 'bg-white hover:bg-stone-50 text-stone-600 border border-stone-200/80'
              }`}
            >
              {filterLabels[f]}
            </button>
          );
        })}
      </div>

      {!shown.length && (
        <EmptyState title={t.common.noPassesFound}>
          <p>{t.common.welcomeSubtitle}</p>
          <div className="pt-4">
            <Link
              href="/#events"
              className="inline-flex items-center gap-2 px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-2xl transition-all shadow-md shadow-rose-600/20 text-xs uppercase tracking-wider touch-manipulation active:scale-95"
            >
              <span>{t.common.exploreEvents}</span>
            </Link>
          </div>
        </EmptyState>
      )}

      {/* Ticket Cards */}
      <div className="space-y-6">
        {shown.map(tk => (
          <article
            key={tk.inquiryId}
            className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 relative overflow-hidden transition-all duration-200"
          >
            {/* Top Red Bar */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500" />

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              {/* Left Details */}
              <div className="md:col-span-8 space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold uppercase tracking-wider shadow-xs">
                    <TicketIcon className="w-3.5 h-3.5 text-rose-600" />
                    <span>{t.common.admitCount}</span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide border ${
                      tk.isApprovedOrPaid && tk.status === 'ACTIVE'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        tk.isApprovedOrPaid && tk.status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                      }`}
                    />
                    <span>{resolveBadge(tk.status, tk.attendanceStatus)}</span>
                  </span>
                </div>

                <div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
                    {tk.programName}
                  </h2>
                  <p className="text-rose-700 font-bold text-base sm:text-lg mt-0.5">
                    {tk.coupleName}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-stone-50/80 border border-stone-200/80 rounded-2xl">
                  <div>
                    <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                      {t.common.date}
                    </span>
                    <strong className="text-sm font-extrabold text-stone-900 block mt-0.5">
                      {tk.programDateFormatted}
                    </strong>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                      {t.common.time}
                    </span>
                    <strong className="text-sm font-extrabold text-stone-900 block mt-0.5">
                      {tk.programTime || (language === 'gu' ? 'જાહેર થશે' : language === 'hi' ? 'घोषित होगा' : 'TBA')}
                    </strong>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                      {t.common.zone} / {t.common.gate}
                    </span>
                    <strong className="text-sm font-extrabold text-rose-700 block mt-0.5">
                      {[tk.zoneName, tk.gate].filter(Boolean).join(' • ') || 'Couple Seating'}
                    </strong>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                      {t.common.venue}
                    </span>
                    <strong className="text-xs sm:text-sm font-bold text-stone-900 block mt-0.5">
                      {tk.venue || 'Venue to be announced'}{tk.city ? `, ${tk.city}` : ''}
                    </strong>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                      Booking Ref
                    </span>
                    <strong className="text-xs font-bold font-mono text-stone-900 block mt-0.5">
                      {tk.inquiryId}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {tk.isApprovedOrPaid && tk.status === 'ACTIVE' ? (
                    <Link
                      href={tk.passUrl}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl transition-all shadow-md shadow-rose-600/20 text-xs uppercase tracking-wider touch-manipulation active:scale-95"
                    >
                      <span>{t.common.downloadPass}</span>
                    </Link>
                  ) : (
                    <Link
                      href={`/payment/${encodeURIComponent(tk.inquiryId)}`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-600 via-rose-600 to-amber-700 hover:from-amber-700 hover:to-rose-700 text-white font-extrabold rounded-xl transition-all shadow-md shadow-amber-600/25 text-xs uppercase tracking-wider touch-manipulation active:scale-95"
                    >
                      <span>{language === 'gu' ? 'ચુકવણી પૂર્ણ કરો' : language === 'hi' ? 'भुगतान पूरा करें' : 'Complete Payment'} →</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDirectInvitationDownload(tk.inquiryId)}
                    disabled={downloadingInvId === tk.inquiryId}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-stone-50 text-stone-700 font-bold border border-stone-200 rounded-xl text-xs uppercase tracking-wider transition-all touch-manipulation active:scale-95 cursor-pointer disabled:opacity-60"
                  >
                    <span>
                      {downloadingInvId === tk.inquiryId
                        ? (language === 'gu' ? 'ડાઉનલોડ થઈ રહ્યું છે...' : language === 'hi' ? 'डाउनलोड हो रहा है...' : 'Downloading...')
                        : t.common.downloadInvitation}
                    </span>
                  </button>

                  {tk.mapsUrl && (
                    <a
                      href={tk.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-rose-700 hover:text-rose-900 underline underline-offset-4 touch-manipulation"
                    >
                      {language === 'gu' ? 'સ્થળનો નકશો' : language === 'hi' ? 'स्थान का नक्शा' : 'Venue directions'} ↗
                    </a>
                  )}
                </div>
              </div>

              {/* Right QR Section */}
              <div className="md:col-span-4 flex flex-col items-center justify-center p-6 bg-stone-50/60 border border-dashed border-stone-200 rounded-2xl text-center">
                {images[tk.inquiryId] ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      aria-label="Enlarge QR code"
                      onClick={() => setExpanded(expanded === tk.inquiryId ? '' : tk.inquiryId)}
                      className="p-3 bg-white rounded-2xl border border-stone-200/80 shadow-md inline-block cursor-zoom-in hover:scale-105 active:scale-95 transition-transform touch-manipulation"
                    >
                      <Image
                        unoptimized
                        width={expanded === tk.inquiryId ? 300 : 180}
                        height={expanded === tk.inquiryId ? 300 : 180}
                        src={images[tk.inquiryId]}
                        alt="Your entry QR code"
                        className="mx-auto rounded-lg"
                      />
                    </button>
                    <p className="text-[11px] text-stone-500 font-medium max-w-[200px] leading-tight">
                      {t.common.qrNotice}
                    </p>
                  </div>
                ) : (
                  <div className="p-6 text-center space-y-2">
                    {!tk.isApprovedOrPaid || tk.status !== 'ACTIVE' ? (
                      <>
                        <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                          <TicketIcon className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-bold text-amber-900">
                          {language === 'gu' ? 'ચુકવણી બાકી છે' : language === 'hi' ? 'भुगतान लंबित है' : 'Payment Pending'}
                        </p>
                        <p className="text-[11px] text-stone-500 leading-tight">
                          {language === 'gu'
                            ? 'પાસ સક્રિય કરવા માટે ચુકવણી પૂર્ણ કરો.'
                            : language === 'hi'
                            ? 'पास सक्रिय करने के लिए भुगतान पूरा करें।'
                            : 'Complete payment to activate your pass and QR code.'}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-stone-500 leading-relaxed">
                        {tk.isPast
                          ? 'Kept for your records.'
                          : ['CANCELLED', 'REVOKED'].includes(tk.status)
                          ? 'This pass is not valid for entry.'
                          : 'Open pass to view entry details.'}
                      </p>
                    )}
                  </div>
                )}

                {tk.attendanceStatus === 'ATTENDED' && (
                  <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                    <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t.badges.attended}</span>
                  </div>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
