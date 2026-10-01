'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { eventCardPublicApi } from '@/services/eventCardPublicApi';

export default function EventCardIndexRedirect() {
  const router = useRouter();

  useEffect(() => {
    let isMounted = true;

    const resolveAndRedirect = async () => {
      try {
        const defaultCard = await eventCardPublicApi.fetchDefaultCard();
        if (isMounted) {
          const targetSlug = defaultCard?.slug || '3oct';
          router.replace(`/event-card/${targetSlug}`);
        }
      } catch {
        if (isMounted) {
          router.replace('/event-card/3oct');
        }
      }
    };

    resolveAndRedirect();

    return () => {
      isMounted = false;
    };
  }, [router]);

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center">
      <div className="w-10 h-10 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mb-4" />
      <p className="text-sm font-bold text-stone-700">ઇવેન્ટ કાર્ડ લોડ થઈ રહ્યું છે...</p>
      <p className="text-xs text-stone-400 mt-1">Redirecting to active event card...</p>
    </div>
  );
}
