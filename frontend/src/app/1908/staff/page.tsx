'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LegacyStaffRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/staff');
  }, [router]);

  return (
    <div className="min-h-screen bg-stone-950 text-white flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-4 border-rose-600/30 border-t-rose-600 rounded-full animate-spin" />
        <p className="text-sm font-semibold text-stone-300">Redirecting to Staff Portal...</p>
      </div>
    </div>
  );
}
