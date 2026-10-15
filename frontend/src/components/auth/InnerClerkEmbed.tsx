'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface InnerClerkEmbedProps {
  redirectTarget: string;
}

export function InnerClerkEmbed({ redirectTarget }: InnerClerkEmbedProps) {
  const router = useRouter();

  useEffect(() => {
    router.replace(`/login?redirect=${encodeURIComponent(redirectTarget)}`);
  }, [router, redirectTarget]);

  return (
    <div className="py-8 flex flex-col items-center justify-center gap-2 text-stone-500 text-xs">
      <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
      <span>Redirecting to secure login...</span>
    </div>
  );
}

