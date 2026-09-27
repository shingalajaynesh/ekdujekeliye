'use client';

import React, { useEffect, useState } from 'react';
import { activityApi, ActivityHistoryItem } from '@/services/activityApi';
import { usePortalLanguage } from '../i18n/LanguageContext';
import { EmptyState } from './PortalShared';
import { CheckIcon } from '@/components/Icons';

export function ActivityHistory({ inquiryId }: { inquiryId: string }) {
  const { t, language } = usePortalLanguage();
  const [rows, setRows] = useState<ActivityHistoryItem[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    activityApi
      .getHistory(inquiryId, page)
      .then(r => {
        if (current) {
          setRows(r.data);
          setMore(r.hasMore);
        }
      })
      .catch(() => {
        if (current) setError('Unable to load saved activity history.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [inquiryId, page, retry]);

  return (
    <section className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 space-y-5">
      <div>
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-700 block mb-1">
          {language === 'gu' ? 'સાચવેલી યાદો અને પ્રવૃત્તિઓ' : language === 'hi' ? 'सहेजी गई गतिविधियाँ' : 'Preserved Memories'}
        </span>
        <h3 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
          {language === 'gu' ? 'સાચવેલ પ્રવૃત્તિ ઇતિહાસ' : language === 'hi' ? 'सहेजी गई गतिविधि इतिहास' : 'Saved Activity History'}
        </h3>
        <p className="text-stone-600 text-xs sm:text-sm mt-1 leading-relaxed">
          {language === 'gu'
            ? 'તમારી સાચવેલી નોંધો હંમેશા સુરક્ષિત છે. જૂના રેકોર્ડ્સ ચકાસાયેલ છે.'
            : language === 'hi'
            ? 'आपके सहेजे गए नोट्स हमेशा सुरक्षित हैं।'
            : 'Your saved notes remain available after an activity is completed.'}
        </p>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs font-bold flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setRetry(n => n + 1)}
            className="underline uppercase tracking-wider"
          >
            {t.common.retry}
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-8 text-center">
          <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs text-stone-500">{t.common.loading}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {!rows.length && (
            <div className="p-6 text-center bg-stone-50/50 rounded-2xl border border-dashed border-stone-200">
              <p className="text-xs text-stone-500 font-medium">
                {language === 'gu' ? 'આ નોંધણી માટે કોઈ સાચવેલ પ્રવૃત્તિ નથી.' : 'No saved activities for this registration yet.'}
              </p>
            </div>
          )}

          {rows.map(r => (
            <details
              key={r.id}
              className="group bg-stone-50/60 border border-stone-200/80 rounded-2xl p-4 transition-all"
            >
              <summary className="flex items-center justify-between gap-3 cursor-pointer list-none">
                <div>
                  <h4 className="text-sm font-bold text-stone-900">{r.title}</h4>
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-rose-700">
                    {r.state.replaceAll('_', ' ')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {r.completedAt && (
                    <span className="text-[10px] text-stone-500 font-medium hidden sm:inline">
                      {new Date(r.completedAt).toLocaleDateString('en-IN')}
                    </span>
                  )}
                  <span className="text-stone-400 group-open:rotate-180 transition-transform text-xs">
                    ▼
                  </span>
                </div>
              </summary>

              <div className="pt-4 mt-3 border-t border-stone-200/60 space-y-2 text-xs text-stone-700">
                {r.legacy && (
                  <p className="text-[10px] text-amber-700 italic">
                    Preserved from previous activity format.
                  </p>
                )}
                {r.responses.filter(Boolean).map((text, i) => (
                  <p
                    key={i}
                    className="p-3 bg-white rounded-xl border border-stone-200 text-stone-800 leading-relaxed whitespace-pre-wrap break-words"
                  >
                    {text}
                  </p>
                ))}
              </div>
            </details>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          type="button"
          disabled={page === 1 || loading}
          onClick={() => setPage(p => p - 1)}
          className="px-4 py-2 bg-stone-100 hover:bg-stone-200 disabled:opacity-50 text-stone-800 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
        >
          ← {language === 'gu' ? 'પાછલા રેકોર્ડ્સ' : 'Previous'}
        </button>
        <button
          type="button"
          disabled={!more || loading}
          onClick={() => setPage(p => p + 1)}
          className="px-4 py-2 bg-stone-100 hover:bg-stone-200 disabled:opacity-50 text-stone-800 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
        >
          {language === 'gu' ? 'વધુ રેકોર્ડ્સ' : 'More'} →
        </button>
      </div>
    </section>
  );
}
