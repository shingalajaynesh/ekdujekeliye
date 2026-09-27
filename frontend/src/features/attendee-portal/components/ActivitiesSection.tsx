'use client';

import React, { useEffect, useState } from 'react';
import { activityApi, ActivityItem, ActivityProgress } from '@/services/activityApi';
import { AttendeeTicket } from '../types';
import { EmptyState, SectionHeading } from './PortalShared';
import { ActivityWorkspace } from './ActivityWorkspace';
import { ActivityHistory } from './ActivityHistory';
import { usePortalLanguage } from '../i18n/LanguageContext';
import { ActivityIcon, CheckIcon } from '@/components/Icons';

export function ActivitiesSection({ tickets }: { tickets: AttendeeTicket[] }) {
  const { t, language } = usePortalLanguage();
  const [inquiryId, setInquiryId] = useState(tickets[0]?.inquiryId || '');
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [retry, setRetry] = useState(0);
  const [audience, setAudience] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const ticket = tickets.find(t => t.inquiryId === inquiryId);

  useEffect(() => {
    if (!inquiryId) return;
    let current = true;
    setLoading(true);
    setError('');
    activityApi
      .getActivities(inquiryId, page)
      .then(r => {
        if (!current) return;
        setActivities(r.activities);
        setHasMore(r.hasMore);
      })
      .catch(err => {
        if (current) setError(err instanceof Error ? err.message : 'Unable to load activities.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [inquiryId, page, retry]);

  const saved = (id: string, progress: ActivityProgress) => {
    setActivities(list =>
      list.map(a =>
        a.id === id ? { ...a, userResponse: progress, isCompleted: progress.state === 'COMPLETED' } : a
      )
    );
  };

  const shown = activities.filter(
    a =>
      (audience === 'ALL' || a.targetAudience === audience) &&
      (status === 'ALL' || (status === 'COMPLETED' ? a.isCompleted : !a.isCompleted))
  );

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow={language === 'gu' ? 'એકબીજા માટે ખાસ સમય' : language === 'hi' ? 'एक-दूसरे के लिए विशेष समय' : 'Make time for each other'}
        title={t.sections.activities}
        description={t.common.coupleSanctuarySubtitle}
      />

      {!tickets.length ? (
        <EmptyState title="Choose an experience first">
          Activities are published by the event team for registered couples.
        </EmptyState>
      ) : (
        <>
          {/* Controls Bar */}
          <div className="bg-white border border-stone-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-bold text-stone-700 uppercase tracking-wider block mb-1.5">
                  {language === 'gu' ? 'તમારો કાર્યક્રમ' : language === 'hi' ? 'आपका कार्यक्रम' : 'Your event'}
                </label>
                <select
                  value={inquiryId}
                  onChange={e => {
                    setInquiryId(e.target.value);
                    setPage(1);
                    setActivities([]);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 text-stone-900 text-xs sm:text-sm font-semibold focus:border-rose-500 focus:bg-white focus:outline-none"
                >
                  {tickets.map(tkt => (
                    <option key={tkt.inquiryId} value={tkt.inquiryId}>
                      {tkt.programName} ({tkt.inquiryId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 uppercase tracking-wider block mb-1.5">
                  {language === 'gu' ? 'કોના માટે' : language === 'hi' ? 'किसके लिए' : 'Audience'}
                </label>
                <select
                  value={audience}
                  onChange={e => setAudience(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 text-stone-900 text-xs sm:text-sm font-semibold focus:border-rose-500 focus:bg-white focus:outline-none"
                >
                  <option value="ALL">{language === 'gu' ? 'બધા માટે' : language === 'hi' ? 'सभी के लिए' : 'Everyone'}</option>
                  <option value="COUPLE">{language === 'gu' ? 'સાથે (દંપતી)' : language === 'hi' ? 'साथ (दंपति)' : 'Together'}</option>
                  <option value="HUSBAND">{language === 'gu' ? 'પતિ' : language === 'hi' ? 'पति' : 'Husband'}</option>
                  <option value="WIFE">{language === 'gu' ? 'પત્ની' : language === 'hi' ? 'पत्नी' : 'Wife'}</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 uppercase tracking-wider block mb-1.5">
                  {language === 'gu' ? 'પ્રગતિ સ્થિતિ' : language === 'hi' ? 'प्रगति स्थिति' : 'Progress'}
                </label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 text-stone-900 text-xs sm:text-sm font-semibold focus:border-rose-500 focus:bg-white focus:outline-none"
                >
                  <option value="ALL">{language === 'gu' ? 'તમામ પ્રવૃત્તિઓ' : language === 'hi' ? 'सभी गतिविधियाँ' : 'All activities'}</option>
                  <option value="OPEN">{language === 'gu' ? 'બાકી પ્રવૃત્તિઓ' : language === 'hi' ? 'शेष गतिविधियाँ' : 'To explore'}</option>
                  <option value="COMPLETED">{language === 'gu' ? 'પૂર્ણ થયેલ' : language === 'hi' ? 'पूर्ण' : 'Completed'}</option>
                </select>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-sm flex items-center justify-between">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setRetry(n => n + 1)}
                className="font-bold underline uppercase text-xs"
              >
                {t.common.retry}
              </button>
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-stone-200/80 rounded-3xl p-12 text-center shadow-xl shadow-stone-900/5">
              <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm font-bold text-stone-600">{t.common.loading}</p>
            </div>
          ) : !error && (
            <>
              {!shown.length && (
                <EmptyState title="Nothing here just yet">
                  Try a different filter. New activities appear when the event team publishes them.
                </EmptyState>
              )}

              <div className="space-y-4">
                {shown.map(a => (
                  <details
                    key={inquiryId + a.id}
                    className="group bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 transition-all"
                  >
                    <summary className="flex items-center justify-between gap-4 cursor-pointer list-none">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-md border border-amber-200 uppercase tracking-wider">
                            {a.type.toLowerCase().replaceAll('_', ' ')} &bull; {a.estimatedMinutes} mins
                          </span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight pt-1">
                          {((a as any).translations?.[language]?.title) || a.title}
                        </h2>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 ${
                            a.isCompleted
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {a.isCompleted && <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />}
                          <span>{a.isCompleted ? t.common.completedBadge : (a.userResponse?.state.replaceAll('_', ' ') || t.common.startActivity)}</span>
                        </span>
                        <span className="text-stone-400 group-open:rotate-180 transition-transform text-lg">
                          ▼
                        </span>
                      </div>
                    </summary>

                    <div className="pt-6 mt-6 border-t border-stone-100">
                      <ActivityWorkspace activity={a} ticket={ticket} onSaved={p => saved(a.id, p)} />
                    </div>
                  </details>
                ))}
              </div>
            </>
          )}

          {/* Pagination */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={page === 1 || loading}
              onClick={() => setPage(p => p - 1)}
              className="px-4 py-2 bg-white hover:bg-stone-50 disabled:opacity-50 text-stone-700 font-bold border border-stone-200 rounded-xl text-xs uppercase tracking-wider"
            >
              ← Previous
            </button>
            <span className="text-xs font-bold text-stone-500">Page {page}</span>
            <button
              type="button"
              disabled={!hasMore || loading}
              onClick={() => setPage(p => p + 1)}
              className="px-4 py-2 bg-white hover:bg-stone-50 disabled:opacity-50 text-stone-700 font-bold border border-stone-200 rounded-xl text-xs uppercase tracking-wider"
            >
              Next →
            </button>
          </div>

          <ActivityHistory key={inquiryId + activities.filter(a => a.isCompleted).length} inquiryId={inquiryId} />
        </>
      )}
    </div>
  );
}
