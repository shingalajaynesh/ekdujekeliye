'use client';

import Script from 'next/script';

const ADSENSE_CLIENT_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || 'ca-pub-6303291083449043';

interface GoogleAdSenseProps {
  clientId?: string;
}

/**
 * Google AdSense official script component for Next.js App Router.
 * Injects pagead2 script asynchronously with 'afterInteractive' strategy
 * to ensure zero hydration blocking and preserve fast mobile/tablet LCP.
 */
export function GoogleAdSense({ clientId = ADSENSE_CLIENT_ID }: GoogleAdSenseProps) {
  if (!clientId) return null;

  return (
    <Script
      id="google-adsense"
      async
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${clientId}`}
      crossOrigin="anonymous"
      strategy="afterInteractive"
    />
  );
}

