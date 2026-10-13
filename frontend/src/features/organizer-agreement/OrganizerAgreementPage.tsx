'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  OrganizerAgreement,
  organizerAgreementApi
} from '../../services/admin/organizerAgreementApi';
import {
  POLICY_TRANSLATIONS,
  PolicyLanguagePack,
  PolicySection
} from './policyContent';
import { SignaturePad } from './SignaturePad';
import { ShieldCheckIcon, FileTextIcon } from '../../components/Icons';
import {
  FirstPartyExecutionCard,
  ManasLifeCoachRubberStamp,
  ManishVaghasiyaSignature
} from './components/OfficialAuthoritySeal';
import toast from 'react-hot-toast';

type PolicyCategory = 'ALL' | 'FINANCIAL' | 'VENUE' | 'MEDIA' | 'LEGAL' | 'SCOPE';

const CATEGORIES = [
  { id: 'ALL' as PolicyCategory, label: 'All 17 Articles', count: 17 },
  { id: 'FINANCIAL' as PolicyCategory, label: 'Payment & Commercial', count: 4 },
  { id: 'VENUE' as PolicyCategory, label: 'Venue & Schedule', count: 4 },
  { id: 'MEDIA' as PolicyCategory, label: 'Audio, Visual & Media', count: 3 },
  { id: 'LEGAL' as PolicyCategory, label: 'Legal & Intellectual Property', count: 5 },
  { id: 'SCOPE' as PolicyCategory, label: '16 Scope Responsibilities', count: 1 },
];

const getCategoryTheme = (sectionNumber: string) => {
  const num = parseInt(sectionNumber, 10);
  if ([1, 9, 10, 17].includes(num)) {
    return {
      category: 'Financial & Commercial',
      headerBg: 'bg-rose-50/50',
      headerBorder: 'border-rose-100',
      badge: 'bg-rose-800 text-white',
      clauseBadge: 'bg-rose-50 text-rose-800 border-rose-200/90',
      bullet: 'bg-rose-700',
      cardBorder: 'border-rose-200/80 hover:border-rose-300'
    };
  }
  if ([2, 3, 4, 5].includes(num)) {
    return {
      category: 'Venue, Capacity & Discipline',
      headerBg: 'bg-stone-50',
      headerBorder: 'border-stone-200',
      badge: 'bg-stone-800 text-white',
      clauseBadge: 'bg-stone-100 text-stone-800 border-stone-200',
      bullet: 'bg-rose-700',
      cardBorder: 'border-stone-200 hover:border-stone-300'
    };
  }
  if ([6, 7, 8].includes(num)) {
    return {
      category: 'Sound, Visual & Media Rights',
      headerBg: 'bg-stone-50',
      headerBorder: 'border-stone-200',
      badge: 'bg-rose-900 text-white',
      clauseBadge: 'bg-stone-100 text-stone-900 border-stone-200',
      bullet: 'bg-rose-700',
      cardBorder: 'border-stone-200 hover:border-stone-300'
    };
  }
  if ([11, 12, 13, 14, 15].includes(num)) {
    return {
      category: 'Legal, Compliance & IP',
      headerBg: 'bg-stone-50',
      headerBorder: 'border-stone-200',
      badge: 'bg-stone-800 text-white',
      clauseBadge: 'bg-stone-100 text-stone-800 border-stone-200',
      bullet: 'bg-stone-700',
      cardBorder: 'border-stone-200 hover:border-stone-300'
    };
  }
  return {
    category: '16 Scope Arrangements',
    headerBg: 'bg-stone-50',
    headerBorder: 'border-stone-200',
    badge: 'bg-stone-900 text-white',
    clauseBadge: 'bg-stone-100 text-stone-900 border-stone-200',
    bullet: 'bg-rose-700',
    cardBorder: 'border-stone-200 hover:border-stone-300'
  };
};

/* -------------------------------------------------------------------------- */
/* MEMOIZED PARTICULARS SCHEDULE SECTION (Performance Optimized)             */
/* -------------------------------------------------------------------------- */
interface ScheduleParticularsProps {
  agreement: OrganizerAgreement;
}

const ScheduleParticularsSection = React.memo<ScheduleParticularsProps>(({ agreement }) => {
  return (
    <section className="border border-stone-200 rounded-xl sm:rounded-2xl overflow-hidden shadow-2xs bg-white">
      <div className="bg-stone-50 px-3.5 sm:px-6 py-2.5 sm:py-3 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-1">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-rose-700" />
          <span className="text-xs font-bold text-stone-900 uppercase tracking-wider">
            Schedule of Event & Financial Particulars
          </span>
        </div>
        <span className="text-[10px] sm:text-xs font-bold text-stone-700 bg-stone-100 px-2 py-0.5 rounded border border-stone-200 self-start sm:self-auto">
          Official Booking Memorandum
        </span>
      </div>

      <div className="p-3.5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1 sm:gap-y-2 text-xs sm:text-sm">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            Program Name:
          </span>
          <span className="font-bold text-stone-900 sm:text-right break-words">{agreement.programName}</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            Event Date:
          </span>
          <span className="font-extrabold text-rose-800 sm:text-right break-words">
            {(() => {
              if (!agreement.eventDate) return 'TBD';
              const parsed = new Date(agreement.eventDate);
              if (!isNaN(parsed.getTime())) {
                return parsed.toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric'
                });
              }
              return agreement.eventDate;
            })()}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            City / Location:
          </span>
          <span className="font-semibold text-stone-900 sm:text-right break-words">
            {agreement.eventCity || 'Not Specified'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            Venue:
          </span>
          <span className="font-medium text-stone-800 sm:text-right break-words">{agreement.eventVenue || 'TBD'}</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            Organizer / Organization:
          </span>
          <span className="font-bold text-stone-900 sm:text-right break-words">{agreement.organizerName}</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            Representative:
          </span>
          <span className="font-semibold text-stone-800 sm:text-right break-words">
            {agreement.organizerRepresentative} ({agreement.organizerPhone})
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            Manish Vaghasiya Package Fee:
          </span>
          <span className="font-mono font-bold text-rose-900 sm:text-right break-words">
            ₹{Number(agreement.manishVaghasiyaFee || 0).toLocaleString('en-IN')}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            Target Couple Count:
          </span>
          <span className="font-mono font-bold text-stone-900 sm:text-right break-words">
            {agreement.confirmedCouples > 0
              ? `${agreement.confirmedCouples} Couples (All Kits Included in Package)`
              : 'Included in Total Package'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            Advance Received:
          </span>
          <span className="font-mono font-bold text-emerald-800 sm:text-right break-words">
            ₹{Number(agreement.advancePayment || 0).toLocaleString('en-IN')}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            Stage Balance Due:
          </span>
          <span className="font-mono font-extrabold text-rose-800 sm:text-right break-words">
            ₹{Number(agreement.remainingPayment || 0).toLocaleString('en-IN')}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80 md:col-span-2">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            Travel Logistics & Materials:
          </span>
          <span className="font-medium text-stone-900 sm:text-right break-words">
            {agreement.transportationNotes || 'Included in Total Package (ટ્રાવેલિંગ તથા કિટ ખર્ચ સમાવિષ્ટ — હોટેલ અલગ આયોજક સ્કોપ)'}
          </span>
        </div>

        {/* Updated Hotel & Hospitality Row */}
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 py-2 border-b border-stone-100/80 md:col-span-2">
          <span className="text-[11px] sm:text-xs font-semibold text-stone-500 uppercase sm:normal-case tracking-wider sm:tracking-normal">
            Hotel & Hospitality:
          </span>
          <span className="text-xs text-stone-800 font-bold sm:text-right break-words">
            2 Verified Hotel Rooms for 5 Persons & Meals (Organizer Scope — Hotel Not Included in Package)
          </span>
        </div>

        {/* Commercial Inclusions & Special Terms Policy Memorandum */}
        {agreement.specialTerms && (
          <div className="md:col-span-2 mt-2.5 p-3.5 sm:p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2 border-b border-stone-200/80 pb-1.5">
              <span className="text-[11px] font-bold text-stone-700 uppercase tracking-wider">
                Commercial Terms Policy & Inclusions Memorandum
              </span>
              <span className="text-[10px] font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                Official Stipulation
              </span>
            </div>
            <p className="text-xs sm:text-[13px] text-stone-800 font-normal leading-relaxed whitespace-pre-line bg-white p-3 rounded-lg border border-stone-200">
              {agreement.specialTerms}
            </p>
          </div>
        )}
      </div>
    </section>
  );
});
ScheduleParticularsSection.displayName = 'ScheduleParticularsSection';

/* -------------------------------------------------------------------------- */
/* MEMOIZED POLICY ARTICLE CARD (Performance Optimized)                      */
/* -------------------------------------------------------------------------- */
interface PolicyArticleCardProps {
  section: PolicySection;
}

const PolicyArticleCard = React.memo<PolicyArticleCardProps>(({ section }) => {
  const theme = getCategoryTheme(section.number);

  return (
    <article
      id={`article-${section.number}`}
      className={`rounded-xl sm:rounded-2xl border ${theme.cardBorder} bg-white shadow-2xs overflow-hidden transition-all`}
    >
      {/* Banner Header */}
      <div className={`${theme.headerBg} border-b ${theme.headerBorder} px-3.5 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2.5`}>
        <div className="flex items-center gap-2 min-w-0">
          <span className={`inline-flex items-center justify-center px-2 sm:px-2.5 py-0.5 rounded-full ${theme.badge} font-mono font-black text-[10px] sm:text-xs tracking-wider flex-shrink-0 shadow-2xs`}>
            ARTICLE {section.number.padStart(2, '0')}
          </span>
          <h3 className="text-xs sm:text-base font-black text-stone-900 tracking-tight leading-snug">
            {section.title}
          </h3>
        </div>
        <span className="hidden sm:inline-block text-[10px] font-mono font-bold text-stone-400 bg-white/90 px-2 py-0.5 rounded border border-stone-200/60 flex-shrink-0">
          EDKL-POL-{section.number.padStart(2, '0')}
        </span>
      </div>

      {/* Points Content */}
      <div className="p-3.5 sm:p-6 space-y-3 sm:space-y-4">
        {section.points.map((pt, idx) => {
          const match = pt.label ? pt.label.match(/^(\d+\.\d+)\s*(?:—|-)?\s*(.*)$/) : null;
          const clauseNum = match ? match[1] : null;
          const clauseTitle = match ? match[2] : pt.label;

          return (
            <div key={idx} className="space-y-1.5 py-1.5 sm:py-2 border-b border-stone-100 last:border-b-0">
              {pt.label && (
                <div className="flex items-baseline gap-1.5 sm:gap-2">
                  {clauseNum ? (
                    <>
                      <span className={`font-mono text-[10.5px] sm:text-xs font-bold ${theme.clauseBadge} px-1.5 sm:px-2 py-0.5 rounded-md flex-shrink-0`}>
                        {clauseNum}
                      </span>
                      <h4 className="text-xs sm:text-sm font-extrabold text-stone-900 leading-snug">
                        {clauseTitle}
                      </h4>
                    </>
                  ) : (
                    <h4 className="text-xs sm:text-sm font-extrabold text-stone-900 leading-snug">
                      {pt.label}
                    </h4>
                  )}
                </div>
              )}

              <p className="text-xs sm:text-[13.5px] text-stone-700 leading-relaxed font-normal">
                {pt.content}
              </p>

              {pt.subpoints && pt.subpoints.length > 0 && (
                <div className="pt-0.5 sm:pt-1 space-y-1.5 sm:space-y-2 pl-0.5 sm:pl-2">
                  {pt.subpoints.map((sub, sIdx) => (
                    <div key={sIdx} className="flex items-start gap-2 text-xs sm:text-[13px] text-stone-600 leading-relaxed">
                      <span className={`w-1.5 h-1.5 rounded-full ${theme.bullet} mt-1.5 flex-shrink-0`} />
                      <span className="flex-1">{sub}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {section.importantNote && (
          <div className="mt-2.5 sm:mt-3 p-3 sm:p-4 bg-amber-50/70 border border-amber-200 rounded-xl flex items-start gap-2.5 sm:gap-3 shadow-2xs">
            <span className="w-1.5 self-stretch rounded-full bg-amber-600 flex-shrink-0" />
            <div className="text-xs text-amber-950 font-medium leading-relaxed">
              <span className="font-bold text-amber-900 uppercase tracking-wide mr-1.5">
                Important:
              </span>
              {section.importantNote}
            </div>
          </div>
        )}
      </div>
    </article>
  );
});
PolicyArticleCard.displayName = 'PolicyArticleCard';

/* -------------------------------------------------------------------------- */
/* MEMOIZED TECHNICAL RIDERS SECTION (Performance Optimized)                  */
/* -------------------------------------------------------------------------- */
interface TechnicalRidersSectionProps {
  riders: PolicyLanguagePack['riders'];
  mandatoryAcClause?: boolean;
}

const TechnicalRidersSection = React.memo<TechnicalRidersSectionProps>(({
  riders,
  mandatoryAcClause
}) => {
  return (
    <div id="technical-riders-section" className="pt-6 sm:pt-8 border-t border-rose-100 space-y-5 sm:space-y-6">
      <div className="space-y-1 sm:space-y-1.5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-rose-800 text-[10.5px] sm:text-[11px] font-extrabold uppercase tracking-wider">
          <span className="w-2 h-2 rounded-full bg-rose-700" />
          <span>Technical Engineering Standards</span>
        </div>
        <h2 className="text-lg sm:text-2xl font-black text-stone-900 tracking-tight leading-tight">
          Official Technical Rider Specifications
        </h2>
        <p className="text-xs sm:text-sm text-stone-500 font-medium">
          Mandatory hardware, audio fidelity, and video engineering protocols for all event venues.
        </p>
      </div>

      {/* Sound Rider */}
      <div className="border border-stone-200/90 rounded-xl sm:rounded-2xl p-3.5 sm:p-6 bg-[#FFFDF9] space-y-3.5 sm:space-y-4">
        <div className="border-b border-rose-100/80 pb-2.5 sm:pb-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-stone-900 leading-snug">
              {riders.soundTitle}
            </h3>
            <p className="text-xs text-stone-500 font-medium mt-0.5">
              {riders.soundSubtitle}
            </p>
          </div>
          <span className="text-[10px] sm:text-[11px] font-mono font-bold text-stone-400 self-start sm:self-auto">
            RIDER-AUDIO-01
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-3.5 text-xs sm:text-sm">
          {riders.soundPoints.map((item, idx) => (
            <div key={idx} className="bg-white p-3 sm:p-4 rounded-xl border border-stone-200/90 shadow-2xs space-y-2">
              <div className="font-bold text-stone-900 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 flex-shrink-0" />
                <span>{item.title}</span>
              </div>
              <div className="text-stone-600 text-xs sm:text-[13px] leading-relaxed">{item.desc}</div>
              {item.subitems && item.subitems.length > 0 && (
                <div className="space-y-1.5 pl-1 pt-1">
                  {item.subitems.map((sub, sIdx) => (
                    <div key={sIdx} className="flex items-start gap-2 text-stone-600 text-xs leading-relaxed">
                      <span className="w-1 h-1 rounded-full bg-stone-400 mt-1.5 flex-shrink-0" />
                      <span className="flex-1">{sub}</span>
                    </div>
                  ))}
                </div>
              )}
              {item.vendorNote && (
                <div className="mt-2 text-[11px] font-medium text-stone-800 bg-stone-50 p-2.5 rounded-lg border border-stone-200 leading-relaxed">
                  <strong className="text-stone-900 block mb-0.5">Vendor Note:</strong>
                  {item.vendorNote}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* STRICT HALL AC & VOCAL STRAIN PROTECTION CLAUSE */}
        {mandatoryAcClause !== false && (
          <div className="mt-3.5 sm:mt-4 p-3.5 sm:p-5 bg-rose-50/70 border border-rose-300 rounded-xl space-y-1.5">
            <div className="text-rose-900 font-extrabold text-xs sm:text-sm tracking-wide uppercase flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-700" />
              <span>{riders.acProtectionTitle}</span>
            </div>
            <p className="text-xs sm:text-sm text-rose-950 font-medium leading-relaxed">
              {riders.acProtectionContent}
            </p>
          </div>
        )}
      </div>

      {/* LED Rider */}
      <div className="border border-stone-200/90 rounded-xl sm:rounded-2xl p-3.5 sm:p-6 bg-[#FFFDF9] space-y-3.5 sm:space-y-4">
        <div className="border-b border-rose-100/80 pb-2.5 sm:pb-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-stone-900 leading-snug">
              {riders.ledTitle}
            </h3>
            <p className="text-xs text-stone-500 font-medium mt-0.5">
              {riders.ledSubtitle}
            </p>
          </div>
          <span className="text-[10px] sm:text-[11px] font-mono font-bold text-stone-400 self-start sm:self-auto">
            RIDER-VISUAL-02
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-3.5 text-xs sm:text-sm">
          {riders.ledPoints.map((item, idx) => (
            <div key={idx} className="bg-white p-3 sm:p-4 rounded-xl border border-stone-200/90 shadow-2xs space-y-2">
              <div className="font-bold text-stone-900 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 flex-shrink-0" />
                <span>{item.title}</span>
              </div>
              <div className="text-stone-600 text-xs sm:text-[13px] leading-relaxed">{item.desc}</div>
              {item.subitems && item.subitems.length > 0 && (
                <div className="space-y-1.5 pl-1 pt-1">
                  {item.subitems.map((sub, sIdx) => (
                    <div key={sIdx} className="flex items-start gap-2 text-stone-600 text-xs leading-relaxed">
                      <span className="w-1 h-1 rounded-full bg-stone-400 mt-1.5 flex-shrink-0" />
                      <span className="flex-1">{sub}</span>
                    </div>
                  ))}
                </div>
              )}
              {item.vendorNote && (
                <div className="mt-2 text-[11px] font-medium text-stone-800 bg-stone-50 p-2.5 rounded-lg border border-stone-200 leading-relaxed">
                  <strong className="text-stone-900 block mb-0.5">Vendor Note:</strong>
                  {item.vendorNote}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Video & Photography Rider */}
      <div className="border border-stone-200/90 rounded-xl sm:rounded-2xl p-3.5 sm:p-6 bg-[#FFFDF9] space-y-3.5 sm:space-y-4">
        <div className="border-b border-rose-100/80 pb-2.5 sm:pb-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-stone-900 leading-snug">
              {riders.videoPhotoTitle}
            </h3>
            <p className="text-xs text-stone-500 font-medium mt-0.5">
              {riders.videoPhotoSubtitle}
            </p>
          </div>
          <span className="text-[10px] sm:text-[11px] font-mono font-bold text-stone-400 self-start sm:self-auto">
            RIDER-MEDIA-03
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-3.5 text-xs sm:text-sm">
          {riders.videoPhotoPoints.map((item, idx) => (
            <div key={idx} className="bg-white p-3 sm:p-4 rounded-xl border border-stone-200/90 shadow-2xs space-y-2">
              <div className="font-bold text-stone-900 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 flex-shrink-0" />
                <span>{item.title}</span>
              </div>
              <div className="text-stone-600 text-xs sm:text-[13px] leading-relaxed">{item.desc}</div>
              {item.subitems && item.subitems.length > 0 && (
                <div className="space-y-1.5 pl-1 pt-1">
                  {item.subitems.map((sub, sIdx) => (
                    <div key={sIdx} className="flex items-start gap-2 text-stone-600 text-xs leading-relaxed">
                      <span className="w-1 h-1 rounded-full bg-stone-400 mt-1.5 flex-shrink-0" />
                      <span className="flex-1">{sub}</span>
                    </div>
                  ))}
                </div>
              )}
              {item.vendorNote && (
                <div className="mt-2 text-[11px] font-medium text-stone-800 bg-stone-50 p-2.5 rounded-lg border border-stone-200 leading-relaxed">
                  <strong className="text-stone-900 block mb-0.5">Vendor Note:</strong>
                  {item.vendorNote}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Dedicated Technical Contact Box */}
      <div className="border border-stone-200 rounded-xl sm:rounded-2xl p-3.5 sm:p-5 bg-stone-50 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 sm:gap-4">
        <div className="space-y-1">
          <div className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-rose-800">
            Stage Audio / Visual Approvals & Technical Coordination
          </div>
          <div className="text-sm sm:text-base font-extrabold text-stone-900">
            Jaynesh Shingala — Technical Director & AV Administration
          </div>
          <div className="text-xs text-stone-600">
            Direct line for sound engineers, LED operators, and stage setup verification.
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <a
            href="tel:+918320594829"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <span>Call +91 8320594829</span>
          </a>
          <a
            href="https://wa.me/918320594829?text=Hi%20Jaynesh,%20regarding%20Ek%20Duje%20Ke%20Liye%20Technical%20Riders"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <span>WhatsApp Technical</span>
          </a>
        </div>
      </div>
    </div>
  );
});
TechnicalRidersSection.displayName = 'TechnicalRidersSection';

/* -------------------------------------------------------------------------- */
/* MAIN PAGE COMPONENT                                                        */
/* -------------------------------------------------------------------------- */
interface Props {
  initialAgreement?: OrganizerAgreement | null;
  code: string;
}

export const OrganizerAgreementPage: React.FC<Props> = ({
  initialAgreement,
  code
}) => {
  const [agreement, setAgreement] = useState<OrganizerAgreement | null>(initialAgreement || null);
  const [loading, setLoading] = useState(!initialAgreement);
  const [submitting, setSubmitting] = useState(false);
  const [language, setLanguage] = useState<'gu' | 'hi' | 'en'>('gu');
  const [activeCategory, setActiveCategory] = useState<PolicyCategory>('ALL');

  // Scroll enforcement state (Optimized - zero continuous state re-renders)
  const [hasScrolledToEnd, setHasScrolledToEnd] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const policyContainerRef = useRef<HTMLDivElement | null>(null);

  // Form State
  const [signatoryName, setSignatoryName] = useState('');
  const [signatoryDesignation, setSignatoryDesignation] = useState('');
  const [signatoryPhone, setSignatoryPhone] = useState('');
  const [signatureData, setSignatureData] = useState('');
  const [hasCheckedConsent, setHasCheckedConsent] = useState(false);

  const t: PolicyLanguagePack = useMemo(() => {
    return POLICY_TRANSLATIONS[language] || POLICY_TRANSLATIONS.gu;
  }, [language]);

  const displayedSections: PolicySection[] = useMemo(() => {
    const all = t?.sections || [];
    if (activeCategory === 'ALL') return all;
    if (activeCategory === 'FINANCIAL') return all.filter((s) => [1, 9, 10, 17].includes(parseInt(s.number, 10)));
    if (activeCategory === 'VENUE') return all.filter((s) => [2, 3, 4, 5].includes(parseInt(s.number, 10)));
    if (activeCategory === 'MEDIA') return all.filter((s) => [6, 7, 8].includes(parseInt(s.number, 10)));
    if (activeCategory === 'LEGAL') return all.filter((s) => [11, 12, 13, 14, 15].includes(parseInt(s.number, 10)));
    if (activeCategory === 'SCOPE') return all.filter((s) => [16].includes(parseInt(s.number, 10)));
    return all;
  }, [activeCategory, t?.sections]);

  // Fetch agreement if not loaded
  useEffect(() => {
    if (!initialAgreement && code) {
      setLoading(true);
      organizerAgreementApi
        .getPublicAgreement(code)
        .then((res) => {
          if (res?.agreement) {
            setAgreement(res.agreement);
            if (res.agreement.agreedLanguage) {
              setLanguage(res.agreement.agreedLanguage);
            }
            if (res.agreement.organizerRepresentative) {
              setSignatoryName(res.agreement.organizerRepresentative);
            }
            if (res.agreement.organizerPhone) {
              setSignatoryPhone(res.agreement.organizerPhone);
            }
          }
        })
        .catch((err) => {
          console.error(err);
          toast.error('Failed to load organizer agreement. Please verify link.');
        })
        .finally(() => setLoading(false));
    } else if (initialAgreement) {
      if (initialAgreement.agreedLanguage) {
        setLanguage(initialAgreement.agreedLanguage);
      }
      if (initialAgreement.organizerRepresentative) {
        setSignatoryName(initialAgreement.organizerRepresentative);
      }
      if (initialAgreement.organizerPhone) {
        setSignatoryPhone(initialAgreement.organizerPhone);
      }
    }
  }, [code, initialAgreement]);

  // HIGH-PERFORMANCE REQUEST-ANIMATION-FRAME SCROLL TRACKER
  // Eliminates all jank: directly modifies DOM progress bar with zero React re-renders!
  useEffect(() => {
    if (agreement?.status === 'AGREED') {
      setHasScrolledToEnd(true);
      if (progressBarRef.current) {
        progressBarRef.current.style.width = '100%';
      }
      return;
    }

    let isTicking = false;

    const handleScroll = () => {
      if (isTicking) return;
      isTicking = true;

      window.requestAnimationFrame(() => {
        isTicking = false;
        const container = policyContainerRef.current;
        if (!container) return;

        const rect = container.getBoundingClientRect();
        const windowHeight = window.innerHeight;
        const totalHeight = container.scrollHeight || rect.height;

        const scrolled = windowHeight - rect.top;
        const progress = Math.min(100, Math.max(0, Math.round((scrolled / totalHeight) * 100)));

        if (progressBarRef.current) {
          progressBarRef.current.style.width = `${progress}%`;
        }

        if (progress >= 85 || rect.bottom <= windowHeight + 120) {
          setHasScrolledToEnd(true);
        }
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, [agreement?.status]);

  const scrollToDeclaration = useCallback(() => {
    const el = document.getElementById('declaration-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const handleSubmitAgreement = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!hasScrolledToEnd && agreement?.status !== 'AGREED') {
      toast.error('Please review the complete policy before signing.');
      return;
    }
    if (!signatoryName.trim()) {
      toast.error('Please enter the Authorized Signatory Name.');
      return;
    }
    if (!signatoryDesignation.trim()) {
      toast.error('Please enter the Signatory Designation / Role.');
      return;
    }
    if (!signatureData) {
      toast.error('Please provide your digital signature.');
      return;
    }
    if (!hasCheckedConsent) {
      toast.error('Please check the confirmation box to certify authority.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await organizerAgreementApi.agreeToPolicy(agreement?.agreementCode || code, {
        signatoryName: signatoryName.trim(),
        signatoryDesignation: signatoryDesignation.trim(),
        signatoryPhone: signatoryPhone.trim(),
        signature: signatureData,
        language
      });

      if (res.success && res.agreement) {
        setAgreement(res.agreement);
        toast.success('Agreement successfully signed and verified!');
      }
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'Failed to submit agreement. Please try again.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const handleShareWhatsApp = useCallback(() => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const text = encodeURIComponent(
      `Ek Duje Ke Liye — Official Event Booking Agreement (${agreement?.programName || 'Program'}):\n${url}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  }, [agreement?.programName]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center text-stone-800 px-4">
        <div className="w-10 h-10 border-3 border-rose-700 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-stone-600 font-semibold text-sm">Loading official agreement document...</p>
      </div>
    );
  }

  if (!agreement) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center text-stone-900 px-4 text-center">
        <div className="w-14 h-14 bg-rose-100 text-rose-700 rounded-full flex items-center justify-center mb-4">
          <FileTextIcon className="w-7 h-7" />
        </div>
        <h1 className="text-xl sm:text-2xl font-black mb-2">Agreement Document Not Found</h1>
        <p className="text-stone-600 text-sm max-w-md">
          The link you visited might be incorrect, expired, or invalid. Please contact the official team at +91 8320594829.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex px-4 py-2 bg-stone-900 text-white rounded-xl text-xs font-bold hover:bg-stone-800 transition-colors"
        >
          Return to Home
        </Link>
      </div>
    );
  }

  const isAgreed = agreement.status === 'AGREED';

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex flex-col justify-between font-sans selection:bg-rose-100 selection:text-rose-900 relative overflow-x-hidden">
      {/* Official Sticky Top Header */}
      <header className="sticky top-0 z-50 bg-white/98 border-b border-rose-100/90 shadow-2xs px-3 sm:px-6 md:px-8 py-2.5 sm:py-3.5 print:hidden">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          <Link href="/" className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Image
              src="/logo.png"
              alt="Ek Duje Ke Liye Logo"
              width={36}
              height={36}
              style={{ width: 'auto' }}
              className="h-8 sm:h-9 w-auto object-contain flex-shrink-0"
              priority
            />
            <div className="min-w-0">
              <span className="text-xs sm:text-lg font-extrabold tracking-tight text-stone-900 uppercase block leading-tight truncate">
                {t.header.programTitle}
              </span>
              <span className="text-[9.5px] sm:text-[11px] tracking-wider text-rose-700 font-bold uppercase block truncate">
                {t.header.termsSubtitle}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            {/* Language Switcher */}
            <div className="flex rounded-lg bg-stone-100 p-0.5 border border-stone-200">
              <button
                type="button"
                onClick={() => setLanguage('gu')}
                className={`px-2 xs:px-2.5 py-1 text-[11px] xs:text-xs font-bold rounded-md transition-all ${
                  language === 'gu'
                    ? 'bg-rose-700 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                ગુજરાતી
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`px-2 xs:px-2.5 py-1 text-[11px] xs:text-xs font-bold rounded-md transition-all ${
                  language === 'hi'
                    ? 'bg-rose-700 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                हिन्दी
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 xs:px-2.5 py-1 text-[11px] xs:text-xs font-bold rounded-md transition-all ${
                  language === 'en'
                    ? 'bg-rose-700 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                English
              </button>
            </div>

            {isAgreed ? (
              <button
                type="button"
                onClick={handlePrint}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-800 hover:bg-rose-900 text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
              >
                Print / PDF
              </button>
            ) : (
              <button
                type="button"
                onClick={scrollToDeclaration}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
              >
                Sign Form
              </button>
            )}
          </div>
        </div>

        {/* High-Performance Reading Progress Indicator */}
        {!isAgreed && (
          <div className="w-full bg-stone-100 h-1 mt-2.5 rounded-full overflow-hidden">
            <div
              ref={progressBarRef}
              className={`h-full transition-all duration-75 ${hasScrolledToEnd ? 'bg-emerald-600' : 'bg-rose-600'}`}
              style={{ width: '0%' }}
            />
          </div>
        )}
      </header>

      {/* Main Document Content */}
      <main className="relative z-10 flex-grow max-w-4xl mx-auto px-3 sm:px-6 md:px-8 py-4 sm:py-10 w-full space-y-5 sm:space-y-8">
        {/* Verification Status Banner if Officially Executed */}
        {isAgreed && (
          <div className="bg-emerald-50 border border-emerald-300 rounded-xl sm:rounded-2xl p-3.5 sm:p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 sm:gap-4">
            <div className="flex items-start sm:items-center gap-3 text-left w-full sm:w-auto">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center flex-shrink-0 border border-emerald-200 mt-0.5 sm:mt-0">
                <ShieldCheckIcon className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider mb-0.5">
                  {t.declaration.certifiedBadge}
                </span>
                <h2 className="text-sm sm:text-lg font-bold text-stone-900 leading-snug">
                  Officially Accepted & Executed Agreement
                </h2>
                <p className="text-xs text-stone-600 mt-0.5 leading-relaxed break-words">
                  {t.declaration.signedOn}: {agreement.agreedAt ? new Date(agreement.agreedAt).toLocaleString('en-IN') : 'N/A'} • Signatory: {agreement.agreedSignatoryName} ({agreement.agreedSignatoryDesignation})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 print:hidden w-full sm:w-auto pt-1 sm:pt-0">
              <button
                type="button"
                onClick={handlePrint}
                className="flex-1 sm:flex-initial px-3.5 py-2.5 bg-rose-800 hover:bg-rose-900 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5"
              >
                {t.declaration.printAgreement}
              </button>
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="flex-1 sm:flex-initial px-3.5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5"
              >
                {t.declaration.shareWhatsApp}
              </button>
            </div>
          </div>
        )}

        {/* Document Body (Clean Official Legal Paper) */}
        <div className="bg-white border border-stone-200/90 rounded-2xl md:rounded-3xl p-3.5 sm:p-8 md:p-12 shadow-[0_4px_25px_-5px_rgba(0,0,0,0.05)] space-y-5 sm:space-y-8">
          {/* Header Title Section with Official Stamp Watermark */}
          <div className="space-y-3.5 pb-5 sm:pb-6 border-b border-stone-200 relative">
            {/* Top Bar: Policy Badge & REF Code */}
            <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-rose-800 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wide self-start">
                <ShieldCheckIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                <span className="truncate max-w-[260px] xs:max-w-none">{t.header.officialPolicyBadge}</span>
              </div>
              <span className="font-mono text-[10px] sm:text-xs text-stone-600 font-bold bg-stone-100 px-2.5 py-1 rounded-md border border-stone-200 self-start xs:self-auto">
                REF: {agreement.agreementCode}
              </span>
            </div>

            {/* Main Title, Subtitle, Coach & Scaled Rubber Stamp */}
            <div className="flex items-start justify-between gap-2.5 sm:gap-4">
              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-xl sm:text-3xl md:text-4xl font-black text-stone-900 tracking-tight leading-tight">
                  <span className="text-gradient-royal">{t.header.programTitle}</span>
                </h1>
                <p className="text-xs sm:text-base md:text-lg font-bold text-stone-700 uppercase tracking-wide leading-snug">
                  {t.header.termsSubtitle}
                </p>
                <div className="text-[11px] sm:text-sm font-extrabold text-rose-800 tracking-wider uppercase">
                  {t.header.coachName}
                </div>
              </div>

              {/* Official Stamp Badge - Compact on Mobile, Full on Desktop */}
              <div className="flex-shrink-0 opacity-95 hover:opacity-100 transition-opacity self-center sm:self-start">
                <ManasLifeCoachRubberStamp className="w-18 h-18 xs:w-20 xs:h-20 sm:w-28 sm:h-28" />
              </div>
            </div>

            {/* Legal Preamble Callout */}
            <div className="bg-stone-50 border-l-3 border-rose-700 p-3 sm:p-4 rounded-r-xl text-xs sm:text-[13px] text-stone-700 leading-relaxed font-normal">
              {t.header.preamble}
            </div>

            {/* Mandatory Scroll & Review Notice */}
            {!isAgreed && (
              <div className="bg-amber-50/90 border border-amber-200 text-amber-950 text-xs sm:text-[13px] rounded-xl p-3 sm:p-3.5 font-medium flex items-start gap-2.5 shadow-xs">
                <FileTextIcon className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                <span className="leading-relaxed">{t.header.readMandatoryNote}</span>
              </div>
            )}
          </div>

          {/* Schedule of Particulars & Commercial Terms */}
          <ScheduleParticularsSection agreement={agreement} />

          {/* Quick Category Filter Navigation */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-rose-100">
              <div>
                <h2 className="text-base sm:text-xl font-black text-stone-900">
                  Terms, Conditions & Legal Regulations
                </h2>
                <p className="text-xs text-stone-500 font-medium">
                  17 Comprehensive Statutory Articles & Technical Riders
                </p>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto pt-1 sm:pt-0">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('technical-riders-section');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="flex-1 sm:flex-initial text-center px-3 py-1.5 text-xs font-bold rounded-lg bg-stone-100 text-stone-800 border border-stone-200 hover:bg-stone-200 transition-colors"
                >
                  Technical Riders ↓
                </button>
                <button
                  type="button"
                  onClick={scrollToDeclaration}
                  className="flex-1 sm:flex-initial text-center px-3 py-1.5 text-xs font-bold rounded-lg bg-rose-50 text-rose-900 border border-rose-200 hover:bg-rose-100 transition-colors"
                >
                  Sign Form ↓
                </button>
              </div>
            </div>

            {/* Filter Pills with Horizontal Scroll on Mobile */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-3.5 px-3.5 sm:mx-0 sm:px-0">
              {CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 flex-shrink-0 ${
                      isActive
                        ? 'bg-rose-800 text-white shadow-xs'
                        : 'bg-white hover:bg-rose-50/50 text-stone-700 border border-stone-200/90'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Numbered Policy Articles (Memoized for silky-smooth performance) */}
          <div ref={policyContainerRef} className="space-y-4 sm:space-y-6">
            {(displayedSections || t?.sections || []).map((section) => (
              <PolicyArticleCard key={section.id} section={section} />
            ))}
          </div>

          {/* TECHNICAL RIDERS SPECIFICATIONS */}
          <TechnicalRidersSection
            riders={t.riders}
            mandatoryAcClause={agreement.mandatoryAcClause}
          />

          {/* BILATERAL EXECUTION & ACCEPTANCE DECLARATION SECTION */}
          <section
            id="declaration-section"
            className={`border rounded-xl sm:rounded-2xl p-3.5 sm:p-8 transition-all ${isAgreed
                ? 'bg-emerald-50/40 border-emerald-300'
                : hasScrolledToEnd
                  ? 'bg-white border-stone-300 shadow-sm'
                  : 'bg-stone-50/60 border-stone-200'
              }`}
          >
            {/* Scroll Unlock Notice */}
            {!isAgreed && (
              <div className="mb-4 sm:mb-6">
                {hasScrolledToEnd ? (
                  <div className="p-3 sm:p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs sm:text-sm font-medium flex items-center justify-between gap-2">
                    <span>{t.declaration.formLabels.scrollUnlockedNotice}</span>
                    <span className="font-bold text-emerald-700 text-xs flex-shrink-0">Reviewed</span>
                  </div>
                ) : (
                  <div className="p-3 sm:p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs sm:text-sm font-medium flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                    <span className="leading-snug">{t.declaration.formLabels.scrollRequirementNotice}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setHasScrolledToEnd(true);
                        if (progressBarRef.current) {
                          progressBarRef.current.style.width = '100%';
                        }
                      }}
                      className="w-full sm:w-auto px-4 py-2 mt-1 sm:mt-0 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold transition-colors whitespace-nowrap text-center self-stretch sm:self-auto"
                    >
                      I Have Reviewed All
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5 mb-4 sm:mb-6">
              <span className="text-[10.5px] sm:text-[11px] uppercase font-extrabold tracking-wider text-rose-700">
                Official Bilateral Execution Clause
              </span>
              <h2 className="text-base sm:text-2xl font-black text-stone-900 leading-tight">
                {t.declaration.title}
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed font-medium">
                {t.declaration.statement}
              </p>
            </div>

            {/* BILATERAL EXECUTION GRID (First Party + Second Party) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 pt-1 sm:pt-2">
              {/* PARTY 1: MANAS LIFE COACH (Official Stamp + Signature) */}
              <FirstPartyExecutionCard />

              {/* PARTY 2: ORGANIZER EXECUTION */}
              <div className="border border-stone-200/90 rounded-xl sm:rounded-2xl p-3.5 sm:p-5 bg-white shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-stone-200 pb-2.5 gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-stone-500 block truncate">
                      Second Party (પક્ષકાર ૨) • Execution
                    </span>
                    <h4 className="text-sm sm:text-base font-black text-stone-900 truncate">
                      {agreement.organizerName || 'EVENT ORGANIZER'}
                    </h4>
                  </div>
                  {isAgreed ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wide flex-shrink-0">
                      Executed & Signed
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold uppercase tracking-wide flex-shrink-0">
                      Pending Signature
                    </span>
                  )}
                </div>

                {isAgreed ? (
                  /* EXECUTED SIGNED CONTRACT SUMMARY */
                  <div className="space-y-3.5 text-xs sm:text-sm">
                    <div>
                      <div className="text-stone-500 font-medium text-[11px]">Authorized Signatory Name:</div>
                      <div className="text-sm sm:text-base font-bold text-stone-900 break-words">{agreement.agreedSignatoryName}</div>
                      <div className="text-xs text-stone-600 font-semibold break-words">{agreement.agreedSignatoryDesignation}</div>
                      {agreement.agreedSignatoryPhone && (
                        <div className="text-xs text-stone-500 font-mono mt-0.5">Contact: {agreement.agreedSignatoryPhone}</div>
                      )}
                    </div>

                    <div>
                      <div className="text-stone-500 font-medium text-[11px]">Execution Timestamp & Audit:</div>
                      <div className="text-xs sm:text-sm font-bold text-stone-900">
                        {agreement.agreedAt ? new Date(agreement.agreedAt).toLocaleString('en-IN') : 'N/A'}
                      </div>
                      {agreement.agreedIpAddress && (
                        <div className="text-[11px] text-stone-400 font-mono mt-0.5">Audit IP: {agreement.agreedIpAddress}</div>
                      )}
                    </div>

                    {agreement.agreedSignatorySignature && (
                      <div className="border-t border-stone-200 pt-3">
                        <div className="text-[11px] text-stone-500 font-medium mb-1.5">Executed Digital Signature:</div>
                        <div className="p-2.5 bg-stone-50 border border-stone-200 rounded-xl inline-block max-w-full overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={agreement.agreedSignatorySignature}
                            alt="Digital Signature"
                            className="max-h-20 w-auto object-contain block mx-auto"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* SIGNATURE FORM */
                  <form onSubmit={handleSubmitAgreement} className="space-y-3.5">
                    <fieldset disabled={!hasScrolledToEnd} className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-800 mb-1">
                          {t.declaration.formLabels.signatoryName} <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={signatoryName}
                          onChange={(e) => setSignatoryName(e.target.value)}
                          placeholder="Authorized Signatory Full Name"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 text-base sm:text-sm focus:border-rose-600 focus:outline-hidden"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-stone-800 mb-1">
                            {t.declaration.formLabels.signatoryDesignation} <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={signatoryDesignation}
                            onChange={(e) => setSignatoryDesignation(e.target.value)}
                            placeholder="President / Director / Trustee"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 text-base sm:text-sm focus:border-rose-600 focus:outline-hidden"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-stone-800 mb-1">
                            {t.declaration.formLabels.contactNumber}
                          </label>
                          <input
                            type="tel"
                            value={signatoryPhone}
                            onChange={(e) => setSignatoryPhone(e.target.value)}
                            placeholder="Mobile Number"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 text-base sm:text-sm focus:border-rose-600 focus:outline-hidden"
                          />
                        </div>
                      </div>

                      {/* Canvas Signature Pad */}
                      <div>
                        <label className="block text-xs font-bold text-stone-800 mb-1">
                          {t.declaration.formLabels.digitalSignature} <span className="text-rose-600">*</span>
                        </label>
                        <SignaturePad
                          onSignatureChange={setSignatureData}
                          clearLabel={t.declaration.formLabels.clearSignature}
                        />
                      </div>

                      {/* Declaration Authority Checkbox */}
                      <div className="pt-1">
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            required
                            checked={hasCheckedConsent}
                            onChange={(e) => setHasCheckedConsent(e.target.checked)}
                            className="mt-0.5 w-4.5 h-4.5 sm:w-4 sm:h-4 rounded text-rose-700 border-stone-300 focus:ring-rose-600 flex-shrink-0"
                          />
                          <span className="text-xs text-stone-700 leading-snug font-medium select-none">
                            {t.declaration.formLabels.agreeCheckbox}
                          </span>
                        </label>
                      </div>

                      {/* Submit CTA Button */}
                      <div className="pt-1.5">
                        <button
                          type="submit"
                          disabled={submitting || !hasScrolledToEnd}
                          className="w-full py-3.5 sm:py-4 px-4 rounded-xl bg-rose-800 hover:bg-rose-900 text-white font-bold text-sm sm:text-base shadow-xs transition-colors active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                          {submitting ? (
                            <>
                              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              <span>{t.declaration.formLabels.submittingBtn}</span>
                            </>
                          ) : (
                            <span>{t.declaration.formLabels.submitBtn}</span>
                          )}
                        </button>
                      </div>
                    </fieldset>
                  </form>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Official Website Footer */}
      <footer className="border-t border-stone-200 bg-white py-6 sm:py-8 px-4 sm:px-6 text-center text-xs text-stone-500 space-y-1.5 sm:space-y-2 print:hidden">
        <div className="flex items-center justify-center gap-2 mb-1">
          <Image src="/logo.png" alt="Ek Duje Ke Liye" width={24} height={24} style={{ width: 'auto' }} className="h-6 w-auto object-contain" />
          <span className="font-extrabold text-stone-900 tracking-wide text-xs sm:text-sm">
            EK DUJE KE LIYE • MANAS LIFE COACH
          </span>
        </div>
        <p className="font-medium text-stone-600">
          Technical Coordination & Audio-Visual Administration: Jaynesh Shingala (+91 8320594829)
        </p>
        <p>© {new Date().getFullYear()} Ek Duje Ke Liye. All Rights Reserved. Official Event Policy Memorandum.</p>
      </footer>
    </div>
  );
};
