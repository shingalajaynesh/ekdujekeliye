'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { eventCardPublicApi } from '@/services/eventCardPublicApi';
import { ImageIcon } from '@/components/Icons';

export default function EventCardIndexRedirect() {
  const router = useRouter();
  const [noCardsAvailable, setNoCardsAvailable] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const resolveAndRedirect = async () => {
      try {
        const defaultCard = await eventCardPublicApi.fetchDefaultCard();
        if (isMounted) {
          if (defaultCard && defaultCard.slug) {
            router.replace(`/event-card/${defaultCard.slug}`);
          } else {
            setNoCardsAvailable(true);
          }
        }
      } catch {
        if (isMounted) {
          setNoCardsAvailable(true);
        }
      }
    };

    resolveAndRedirect();

    return () => {
      isMounted = false;
    };
  }, [router]);

  if (noCardsAvailable) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto mb-4">
          <ImageIcon className="w-7 h-7" />
        </div>
        <h1 className="text-lg font-black text-stone-900 mb-1">
          કોઈ સક્રિય ઇવેન્ટ કાર્ડ ઉપલબ્ધ નથી
        </h1>
        <p className="text-xs text-stone-500 max-w-sm mx-auto mb-5 font-medium">
          હાલમાં કોઈ સક્રિય ઇવેન્ટ કાર્ડ અથવા આમંત્રણ ફ્રેમ સેટ કરેલ નથી. કૃપા કરીને થોડા સમય પછી ફરી પ્રયાસ કરો.
        </p>
        <Link
          href="/"
          className="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl shadow-md transition-colors"
        >
          મુખ્ય પેજ પર જાઓ (Return to Home)
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center">
      <div className="w-10 h-10 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mb-4" />
      <p className="text-sm font-bold text-stone-700">ઇવેન્ટ કાર્ડ લોડ થઈ રહ્યું છે...</p>
      <p className="text-xs text-stone-400 mt-1">Finding active event card...</p>
    </div>
  );
}
