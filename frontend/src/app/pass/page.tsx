'use client';

import { useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';

function PassRedirectContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const rawId = (
      searchParams.get('id') ||
      searchParams.get('inquiryId') ||
      searchParams.get('passId') ||
      ''
    ).trim();
    if (rawId) {
      const sp = new URLSearchParams(searchParams.toString());
      sp.delete('id');
      sp.delete('inquiryId');
      sp.delete('passId');
      const qs = sp.toString();
      const target = `/pass/${encodeURIComponent(rawId)}${qs ? `?${qs}` : ''}`;
      router.replace(target);
    } else {
      router.replace('/login?redirect=/dashboard');
    }
  }, [searchParams, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 text-stone-600 text-sm font-bold">
      Loading pass...
    </div>
  );
}

export default function PassQueryRedirectPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-stone-50">Loading pass...</div>}>
      <PassRedirectContent />
    </Suspense>
  );
}
