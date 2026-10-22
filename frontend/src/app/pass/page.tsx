'use client';

import { useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';

function PassRedirectContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const id = (searchParams.get('id') || searchParams.get('inquiryId') || '').trim();
    if (id) {
      router.replace(`/pass/${encodeURIComponent(id)}`);
    } else {
      router.replace('/');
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
