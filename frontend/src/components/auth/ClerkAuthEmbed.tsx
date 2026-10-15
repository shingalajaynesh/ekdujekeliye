'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';

const InnerClerkEmbed = dynamic(
  () => import('./InnerClerkEmbed').then((m) => m.InnerClerkEmbed),
  {
    ssr: false,
    loading: () => (
      <div className="py-8 flex flex-col items-center justify-center gap-2 text-stone-500 text-xs">
        <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
        <span>Loading Secure Sign-In...</span>
      </div>
    )
  }
);

interface ClerkAuthEmbedProps {
  redirectTarget: string;
}

export function ClerkAuthEmbed({ redirectTarget }: ClerkAuthEmbedProps) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '';
  const [isLocalWithLiveKey, setIsLocalWithLiveKey] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      const isLocal = host === 'localhost' || host === '127.0.0.1';
      if (isLocal && publishableKey.startsWith('pk_live_')) {
        setIsLocalWithLiveKey(true);
      }
    }
    setIsReady(true);
  }, [publishableKey]);

  if (!isReady) {
    return (
      <div className="py-6 flex justify-center">
        <div className="w-5 h-5 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isLocalWithLiveKey) {
    return (
      <div className="p-5 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200/90 rounded-3xl text-stone-800 space-y-3.5 shadow-sm animate-fade-in text-left">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center flex-shrink-0 font-bold text-sm">
            🔒
          </div>
          <div>
            <h4 className="font-extrabold text-sm text-stone-900 tracking-tight">
              Production Clerk Keys Active
            </h4>
            <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">
              Clerk production keys (<code className="px-1.5 py-0.5 bg-amber-100/80 rounded font-mono text-[11px] font-bold text-amber-900">pk_live_...</code>) are strictly restricted by Clerk security to your production domain: <strong className="text-stone-900">ekdujekeliye.in</strong>.
            </p>
          </div>
        </div>

        <div className="bg-white/85 backdrop-blur rounded-2xl p-3 border border-amber-200/60 text-xs space-y-2">
          <div className="flex items-center gap-2 text-emerald-800 font-semibold text-[11px]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
            <span>Live Deployment: Works 100% on <span className="font-mono">https://ekdujekeliye.in</span></span>
          </div>
          <div className="flex items-center gap-2 text-stone-700 font-semibold text-[11px]">
            <span className="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />
            <span>Localhost Testing: Switch to <strong>WhatsApp OTP</strong> (tab above) for instant local login</span>
          </div>
        </div>

        <p className="text-[11px] text-stone-500 leading-normal">
          💡 <em>Tip:</em> To test Clerk locally on localhost, grab your Development Key (<code className="px-1 py-0.5 bg-stone-100 rounded font-mono text-[10px]">pk_test_...</code>) from your Clerk Dashboard by toggling from Production to Development.
        </p>
      </div>
    );
  }

  return <InnerClerkEmbed redirectTarget={redirectTarget} />;
}
