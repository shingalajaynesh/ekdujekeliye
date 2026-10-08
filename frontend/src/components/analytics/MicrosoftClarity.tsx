'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';

const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID || 'yumoxtl97i';

/**
 * Microsoft Clarity analytics component.
 * Excludes internal admin/scanner routes to avoid capturing staff/management activity.
 */
export function MicrosoftClarity() {
  const pathname = usePathname() || '';

  // Avoid initializing Clarity on internal admin/scanner pages per privacy guidelines
  const isInternalRoute =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/super-admin') ||
    pathname.startsWith('/staff');

  if (!CLARITY_ID || isInternalRoute) {
    return null;
  }

  return (
    <Script
      id="microsoft-clarity"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `
          (function(c,l,a,r,i,t,y){
            c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
            t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
            y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "${CLARITY_ID}");
        `,
      }}
    />
  );
}
