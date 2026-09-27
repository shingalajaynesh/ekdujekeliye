'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AttendeeTransaction } from '../types';
import { EmptyState, SectionHeading, money } from './PortalShared';
import { usePortalLanguage } from '../i18n/LanguageContext';
import { DollarSignIcon } from '@/components/Icons';

export function PaymentsSection({
  transactions,
  brandName,
  truncated
}: {
  transactions: AttendeeTransaction[];
  brandName: string;
  truncated: boolean;
}) {
  const { t, language } = usePortalLanguage();
  const [filter, setFilter] = useState('all');
  const [receipt, setReceipt] = useState('');
  const [copyStatus, setCopyStatus] = useState('');

  useEffect(() => {
    setReceipt(new URLSearchParams(window.location.search).get('receipt') || '');
  }, []);

  const shown = transactions.filter(tr => filter === 'all' || tr.status === filter);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus(
        language === 'gu' ? 'સંદર્ભ કોપી થઈ ગયો છે.' : language === 'hi' ? 'संदर्भ कॉपी हो गया।' : 'Reference copied.'
      );
      setTimeout(() => setCopyStatus(''), 3000);
    } catch {
      setCopyStatus('Unable to copy.');
    }
  };

  const totals = transactions
    .filter(tr => tr.isPaid && tr.amount !== null)
    .reduce<Record<string, number>>((s, tr) => {
      s[tr.currency] = (s[tr.currency] || 0) + (tr.amount || 0);
      return s;
    }, {});

  const filterNames: Record<string, string> = {
    all: language === 'gu' ? 'તમામ સ્થિતિ' : language === 'hi' ? 'सभी स्थितियाँ' : 'All statuses',
    captured: language === 'gu' ? 'ચૂકવેલ (સફળ)' : language === 'hi' ? 'सफल भुगतान' : 'Captured',
    pending: language === 'gu' ? 'બાકી' : language === 'hi' ? 'लंबित' : 'Pending',
    refunded: language === 'gu' ? 'રીફંડ થયેલ' : language === 'hi' ? 'वापस किया गया' : 'Refunded'
  };

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow={brandName}
        title={t.sections.payments}
        description={t.common.welcomeSubtitle}
      />

      {/* Total Paid Card */}
      <div className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 space-y-2">
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-stone-500 block">
          {language === 'gu' ? 'કુલ માન્ય ચુકવણી' : language === 'hi' ? 'कुल मान्य भुगतान' : 'Captured payments in loaded records'}
        </span>
        <div className="text-3xl sm:text-4xl font-extrabold text-stone-900 tracking-tight">
          <span className="text-gradient-royal">
            {Object.entries(totals)
              .map(([currency, amount]) => money(amount, currency))
              .join(' • ') || 'No payments recorded'}
          </span>
        </div>
        <p className="text-xs text-stone-500">
          Official payment acknowledgement. Stored idempotently.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {['all', 'captured', 'pending', 'refunded'].map(v => {
          const isSelected = filter === v;
          return (
            <button
              key={v}
              type="button"
              onClick={() => setFilter(v)}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                isSelected
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25'
                  : 'bg-white hover:bg-stone-50 text-stone-600 border border-stone-200/80'
              }`}
            >
              {filterNames[v]}
            </button>
          );
        })}
      </div>

      {copyStatus && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl">
          ✓ {copyStatus}
        </div>
      )}

      {truncated && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold rounded-xl">
          Contact support for complete transaction statement.
        </div>
      )}

      {!shown.length && (
        <EmptyState title={t.common.noTransactionsFound}>
          Try another filter or check back later.
        </EmptyState>
      )}

      {/* Transaction Records */}
      <div className="space-y-4">
        {shown.map(tr => (
          <article
            key={tr.id}
            className="bg-white border border-stone-200/80 rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 space-y-4"
          >
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                    tr.status === 'captured'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {tr.status.toUpperCase()}
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight mt-1.5">
                  {tr.programName}
                </h2>
                <p className="text-stone-500 text-xs mt-0.5">
                  {tr.dateFormatted || 'N/A'} &bull; <span className="font-mono">{tr.inquiryId}</span>
                </p>
              </div>

              <div className="text-right">
                <span className="text-2xl font-extrabold text-stone-900 tracking-tight block">
                  {money(tr.amount, tr.currency)}
                </span>
              </div>
            </div>

            <details open={receipt === tr.id} className="pt-2">
              <summary className="text-xs font-bold text-rose-700 hover:text-rose-900 cursor-pointer uppercase tracking-wider">
                {language === 'gu' ? 'ચુકવણી વિગતો અને બેંક સંદર્ભ' : 'Payment details & bank reference'}
              </summary>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-stone-50/80 border border-stone-200/80 rounded-2xl mt-3 text-xs">
                <div>
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                    Method
                  </span>
                  <strong className="text-stone-800 font-semibold block mt-0.5">
                    {[tr.paymentMethod, tr.provider].filter(Boolean).join(' • ') || 'UPI / Online'}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                    Payment ID
                  </span>
                  <strong className="text-stone-800 font-mono block mt-0.5 truncate">
                    {tr.paymentId || 'N/A'}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                    {t.common.utrNumber}
                  </span>
                  <strong className="text-stone-800 font-mono block mt-0.5 truncate">
                    {tr.utr || 'N/A'}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                    Receipt ID
                  </span>
                  <strong className="text-stone-800 font-mono block mt-0.5 truncate">
                    {tr.id}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3">
                {tr.utr && (
                  <button
                    type="button"
                    onClick={() => copy(tr.utr || '')}
                    className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs uppercase tracking-wider rounded-lg"
                  >
                    Copy UTR
                  </button>
                )}
                {tr.paymentId && (
                  <button
                    type="button"
                    onClick={() => copy(tr.paymentId || '')}
                    className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs uppercase tracking-wider rounded-lg"
                  >
                    Copy Payment ID
                  </button>
                )}
                <Link
                  href="/dashboard?section=passes"
                  className="text-xs font-bold text-rose-700 hover:text-rose-900 uppercase tracking-wider ml-auto"
                >
                  {t.common.viewPasses} →
                </Link>
              </div>
            </details>
          </article>
        ))}
      </div>
    </div>
  );
}
