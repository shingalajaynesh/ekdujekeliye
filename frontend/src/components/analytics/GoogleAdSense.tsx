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

  // Protect sensitive payment, pass, staff, utility, login, and navigation-only routes from ad injection
  const isExcludedRoute =
    !pathname ||
    pathname.startsWith('/payment') ||
    pathname.startsWith('/pass') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/super-admin') ||
    pathname.startsWith('/staff') ||
    pathname.startsWith('/0703') ||
    pathname.startsWith('/1177') ||
    pathname.startsWith('/1908') ||
    pathname.startsWith('/2005') ||
    pathname.startsWith('/event-card') ||
    pathname.startsWith('/links') ||
    pathname.startsWith('/bio') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/sign-in') ||
    pathname.startsWith('/sign-up') ||
    pathname.startsWith('/photo') ||
    pathname.startsWith('/upload-photo') ||
    pathname.startsWith('/feedback') ||
    pathname.startsWith('/book/pay') ||
    pathname.startsWith('/book/track') ||
    pathname.startsWith('/book/feedback') ||
    pathname.startsWith('/track') ||
    pathname.startsWith('/organizer-agreement') ||
    pathname.startsWith('/fastigo') ||
    pathname.startsWith('/fastticket') ||
    pathname.startsWith('/tickevent') ||
    pathname.startsWith('/tiers') ||
    pathname.startsWith('/guest2999') ||
    pathname.startsWith('/freeguest') ||
    pathname.startsWith('/free-pass') ||
    pathname.startsWith('/vip-entry') ||
    pathname.startsWith('/vip') ||
    pathname.startsWith('/vvip') ||
    pathname.startsWith('/vidura') ||
    pathname.startsWith('/karna') ||
    pathname.startsWith('/krishna') ||
    pathname.startsWith('/garuda') ||
    pathname.startsWith('/team100');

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

