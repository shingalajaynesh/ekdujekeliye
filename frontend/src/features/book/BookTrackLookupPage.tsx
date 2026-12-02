'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SearchIcon, TruckIcon, ShieldCheckIcon } from '../../components/Icons';
import { OFFICIAL_HELPLINE } from '@/constants/helpline';

export const BookTrackLookupPage: React.FC = () => {
  const router = useRouter();
  const [orderIdInput, setOrderIdInput] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = orderIdInput.trim().toUpperCase();
    if (!cleaned) {
      setError('કૃપા કરીને તમારો Order ID (દા.ત. EDK-BK-10021) દાખલ કરો.');
      return;
    }
    setError('');
    router.push(`/book/track/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans pb-16">
      <header className="bg-white border-b border-stone-200/90 px-4 sm:px-6 py-3.5 shadow-2xs">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo.png" alt="Ek Duje Ke Liye" className="h-8 w-auto object-contain" />
            <span className="text-sm font-black tracking-tight text-stone-900 uppercase">
              Ek Duje Ke Liye
            </span>
          </Link>
          <Link
            href="/book"
            className="text-xs font-bold text-rose-700 hover:text-rose-800 whitespace-nowrap"
          >
            &larr; પુસ્તક પેજ
          </Link>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 py-10 sm:py-16">
        <div className="p-6 sm:p-8 bg-white rounded-3xl border border-stone-200/90 shadow-sm space-y-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center mx-auto">
            <TruckIcon className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-black text-stone-900">
              તમારો પુસ્તક ઓર્ડર ટ્રેક કરો
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 font-medium">
              પેમેન્ટ કન્ફર્મેશન, Nandan Courier કુરિયર AWB નંબર અને લાઈવ ડિલિવરી સ્ટેટસ જોવા Order ID નાખો.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 text-left">
            <label className="block text-xs font-bold text-stone-700">
              Order ID (WhatsApp અથવા Razorpay રસીદ પરથી):
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={orderIdInput}
                onChange={(e) => setOrderIdInput(e.target.value)}
                placeholder="દા.ત. EDK-BK-10021"
                className="flex-1 min-h-[46px] px-4 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-mono font-bold uppercase focus:outline-none focus:border-rose-600 focus:bg-white"
              />
              <button
                type="submit"
                className="min-h-[46px] px-5 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-bold text-sm rounded-xl shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <SearchIcon className="w-4 h-4" />
                <span>સ્ટેટસ જુઓ</span>
              </button>
            </div>
            {error && <p className="text-xs text-rose-700 font-semibold">{error}</p>}
          </form>

          <div className="pt-3 border-t border-stone-100 flex items-center justify-center gap-2 text-[11px] text-stone-500 font-medium">
            <ShieldCheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Nandan Courier Tracking &bull; Helpline: {OFFICIAL_HELPLINE.display}</span>
          </div>
        </div>
      </main>
    </div>
  );
};
