'use client';

import React from 'react';
import Link from 'next/link';
import { SparklesIcon } from '@/components/Icons';
import { OFFICIAL_HELPLINE } from '@/constants/helpline';

export function VipRequiredCard() {
  return (
    <div className="max-w-2xl mx-auto bg-white border border-stone-200 rounded-3xl p-6 sm:p-10 md:p-12 shadow-2xl text-center space-y-6 animate-fade-in relative overflow-hidden">
      <div className="w-20 h-20 rounded-3xl bg-amber-50 border-2 border-amber-200 flex items-center justify-center mx-auto shadow-inner text-amber-700">
        <SparklesIcon className="w-10 h-10 text-amber-600" />
      </div>

      <div className="space-y-3">
        <span className="inline-block px-3.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 text-xs font-black rounded-full uppercase tracking-wider">
          VIP Invitation Only &bull; ખાસ આમંત્રિત મહેમાનો માટે
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-stone-900">
          વિશેષ VIP આમંત્રણ લિંક જરૂરી છે
        </h1>
        <p className="text-xs sm:text-sm text-stone-600 max-w-md mx-auto font-medium leading-relaxed">
          આ પેજ ફક્ત સ્પોન્સર્સ અને ખાસ આમંત્રિત મહેમાનો માટે છે. કૃપા કરીને આયોજકો અથવા સ્પોન્સર
          તરફથી આપેલ પર્સનલ VIP લિંકનો ઉપયોગ કરો.
        </p>
      </div>

      <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
        <Link
          href="/"
          className="py-3.5 px-6 bg-stone-900 hover:bg-stone-800 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-md"
        >
          મુખ્ય વેબસાઇટ પર જાઓ (Home)
        </Link>
        <a
          href={OFFICIAL_HELPLINE.tel}
          className="py-3.5 px-6 border border-stone-300 hover:bg-stone-100 text-stone-700 font-bold rounded-2xl text-xs sm:text-sm transition-all"
        >
          આયોજક ટીમનો સંપર્ક ({OFFICIAL_HELPLINE.display})
        </a>
      </div>
    </div>
  );
}
