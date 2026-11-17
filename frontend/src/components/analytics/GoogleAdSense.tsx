'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';

const ADSENSE_CLIENT_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || 'ca-pub-6303291083449043';

interface GoogleAdSenseProps {
  clientId?: string;
}

/**
 * Google AdSense official script component for Next.js App Router (Option 1: Auto Ads).
 * Injects pagead2 script asynchronously with 'afterInteractive' strategy
 * to ensure zero hydration blocking and preserve fast mobile/tablet LCP.
 * 
 * Non-Negotiable Invariants:
 * - Never serve ads on transactional, checkout, or entry pass screens (/payment, /pass).
 * - Never serve ads on staff scanner desks or admin operations (/admin, /super-admin, /0703).
 */
export function GoogleAdSense({ clientId = ADSENSE_CLIENT_ID }: GoogleAdSenseProps) {
  const pathname = usePathname();

  if (!clientId) return null;

  // Protect sensitive payment, pass, and staff operational routes from ad injection
  const isExcludedRoute =
    pathname?.startsWith('/payment') ||
    pathname?.startsWith('/pass') ||
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/super-admin') ||
    pathname?.startsWith('/staff') ||
    pathname?.startsWith('/0703');

  if (isExcludedRoute) {
    return null;
  }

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

