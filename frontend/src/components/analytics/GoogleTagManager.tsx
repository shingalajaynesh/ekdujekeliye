'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { isInternalOrScannerRoute } from './routeGuards';

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || 'GTM-MDC64H5J';

interface GoogleTagManagerProps {
  gtmId?: string;
}

/**
 * Google Tag Manager component for Next.js App Router.
 * Injects the GTM container script and noscript fallback without blocking page hydration.
 */
export function GoogleTagManager({ gtmId = GTM_ID }: GoogleTagManagerProps) {
  const pathname = usePathname();
  if (!gtmId || isInternalOrScannerRoute(pathname)) return null;

  return (
    <>
      <Script
        id="google-tag-manager"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
            new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
            j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
            'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
            })(window,document,'script','dataLayer','${gtmId}');
          `,
        }}
      />
      <noscript>
        <iframe
          src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
          height="0"
          width="0"
          style={{ display: 'none', visibility: 'hidden' }}
        />
      </noscript>
    </>
  );
}
