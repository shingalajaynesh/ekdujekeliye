'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { isInternalOrScannerRoute } from './routeGuards';

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-797320FH2N';

interface GoogleAnalyticsProps {
  gaId?: string;
}

/**
 * Direct Google Tag (gtag.js) component for Next.js App Router.
 * Injects Google Analytics 4 (GA4) script directly without blocking hydration.
 */
export function GoogleAnalytics({ gaId = GA_MEASUREMENT_ID }: GoogleAnalyticsProps) {
  const pathname = usePathname();
  if (!gaId || isInternalOrScannerRoute(pathname)) return null;

  return (
    <>
      <Script
        id="google-tag-src"
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      />
      <Script
        id="google-tag-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${gaId}');
          `,
        }}
      />
    </>
  );
}
