'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function InvitationRedirectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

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
      router.replace(`/invitation/${encodeURIComponent(rawId)}${qs ? `?${qs}` : ''}`);
    } else {
      router.replace('/login?redirect=/dashboard');
    }
  }, [searchParams, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-stone-700 font-sans">
      <div className="text-center space-y-2">
        <div className="w-8 h-8 border-2 border-amber-200 border-t-amber-600 rounded-full animate-spin mx-auto" />
        <p className="text-xs font-bold tracking-wider uppercase text-stone-500">Opening Invitation Card...</p>
      </div>
    </div>
  );
}

export default function InvitationQueryPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF9F6]" />}>
      <InvitationRedirectInner />
    </Suspense>
  );
}
