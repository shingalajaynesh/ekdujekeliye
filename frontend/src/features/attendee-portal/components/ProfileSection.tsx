'use client';

import React from 'react';
import Link from 'next/link';
import { AttendeeUser, AttendeeTicket } from '../types';
import { Portrait, SectionHeading, EmptyState } from './PortalShared';
import { usePortalLanguage } from '../i18n/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import { UsersIcon, CheckIcon } from '@/components/Icons';

export function ProfileSection({
  user,
  tickets,
  onLogout
}: {
  user: AttendeeUser;
  tickets: AttendeeTicket[];
  onLogout: () => void;
}) {
  const { t, language } = usePortalLanguage();
  const [first] = tickets;

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Ek Duje Ke Liye"
        title={t.sections.profile}
        description={t.common.welcomeSubtitle}
      />

      {/* Main Profile Card */}
      <section className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-4 flex justify-center">
            <div className="w-full max-w-[260px]">
              <Portrait src={first?.couplePhoto} name={first?.coupleName || user.name} />
            </div>
          </div>

          <div className="md:col-span-8 space-y-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold tracking-wide mb-2">
                <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                <span>{t.common.sessionActive}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
                {first?.coupleName || user.name}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-stone-50/80 border border-stone-200/80 rounded-2xl text-xs">
              <div>
                <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                  {t.common.registeredPhone}
                </span>
                <strong className="text-stone-900 font-bold text-sm block mt-0.5">
                  {user.phone ? `+91 ${user.phone}` : 'Not linked'}
                </strong>
              </div>

              <div>
                <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                  {t.common.registeredEmail}
                </span>
                <strong className="text-stone-900 font-bold text-sm block mt-0.5 truncate">
                  {user.email || 'Not linked'}
                </strong>
              </div>

              <div className="sm:col-span-2 pt-2 border-t border-stone-200/60 flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
                  {t.common.changeLanguage}
                </span>
                <LanguageSwitcher compact={false} />
              </div>
            </div>

            <p className="text-xs text-stone-500 leading-relaxed">
              Changes to a booking identity need verification so your existing passes remain accurate.
            </p>

            <div>
              <Link
                href="/contact"
                className="text-xs font-bold text-rose-700 hover:text-rose-900 uppercase tracking-wider"
              >
                Request a verified correction →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {!tickets.length && (
        <EmptyState title="No event registrations linked">
          Contact support if an older registration is missing from this account.
        </EmptyState>
      )}

      {/* Linked Registrations Ledger */}
      {tickets.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-base font-extrabold text-stone-900 uppercase tracking-wider px-1">
            Linked Registrations
          </h3>

          <div className="space-y-3">
            {tickets.map(tk => (
              <article
                key={tk.inquiryId}
                className="bg-white border border-stone-200/80 rounded-2xl p-5 shadow-xs flex items-center justify-between gap-4 flex-wrap"
              >
                <div>
                  <h4 className="text-base font-extrabold text-stone-900">
                    {tk.programName}
                  </h4>
                  <p className="text-xs font-semibold text-rose-700 mt-0.5">
                    {tk.coupleName}
                  </p>
                  <p className="text-xs text-stone-500 mt-1 font-mono">
                    Ref: {tk.inquiryId}
                    {tk.anniversaryDate ? ` • Anniversary: ${tk.anniversaryDate}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={tk.passUrl}
                    className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs uppercase tracking-wider rounded-xl transition-all"
                  >
                    {t.common.downloadPass}
                  </Link>
                  {tk.photoUploadUrl && (
                    <Link
                      href={tk.photoUploadUrl}
                      className="text-xs font-bold text-rose-700 hover:text-rose-900 uppercase tracking-wider px-2"
                    >
                      Update Portrait →
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Sign Out Button */}
      <div className="pt-2">
        <button
          type="button"
          onClick={onLogout}
          className="px-5 py-2.5 bg-white hover:bg-stone-50 text-stone-700 font-bold border border-stone-200 rounded-xl text-xs uppercase tracking-wider transition-all"
        >
          {t.common.signOut}
        </button>
      </div>
    </div>
  );
}
