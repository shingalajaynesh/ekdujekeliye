'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function SignUpRedirectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const redirectTarget = searchParams.get('redirect_url') || searchParams.get('redirect') || searchParams.get('fallback_redirect_url') || '/dashboard';
    router.replace(`/login?redirect=${encodeURIComponent(redirectTarget)}`);
  }, [router, searchParams]);

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-4 text-stone-900">
      <div className="w-10 h-10 border-4 border-rose-600 border-t-transparent rounded-full animate-spin mb-4" />
      <p className="text-sm font-semibold text-stone-700">Redirecting to secure login...</p>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center text-xs text-stone-400 font-bold">
        Loading secure registration...
      </div>
    }>
      <SignUpRedirectContent />
    </Suspense>
  );
}

