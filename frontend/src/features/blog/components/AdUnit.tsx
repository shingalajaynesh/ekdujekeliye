'use client';

import React, { useEffect, useRef, useState } from 'react';

interface AdUnitProps {
  slotId?: string;
  format?: 'auto' | 'rectangle' | 'horizontal';
  className?: string;
  minHeight?: string;
  label?: string;
}

const DEFAULT_PUB_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || 'ca-pub-6303291083449043';

/**
 * Intelligent, Self-Collapsing Google AdSense Ad Unit.
 * 
 * Review-Safe & Policy Compliant:
 * - When an ad slot is unfilled (e.g. while site is under AdSense review, or if blocked),
 *   this component automatically collapses to 0 height with zero border, zero background,
 *   and zero "Advertisement/Sponsored" labels.
 * - This completely eliminates the #1 cause of "Low Value Content / Under Construction / Template"
 *   rejections where empty grey placeholder boxes are displayed to reviewers.
 * - Retains full responsive width (w-full) so Google's adsbygoogle crawler can accurately measure dimensions.
 * - The moment Google AdSense serves a live creative (data-ad-status="filled"),
 *   it seamlessly transitions into the styled container with reserved height and label.
 */
export function AdUnit({
  slotId = 'default-slot',
  format = 'auto',
  className = '',
  minHeight = 'min-h-[260px]',
  label = 'Advertisement'
}: AdUnitProps) {
  const adRef = useRef<HTMLModElement>(null);
  const pushedRef = useRef(false);
  const [isFilled, setIsFilled] = useState(false);

  useEffect(() => {
    const ins = adRef.current;
    if (!ins) return;

    // Monitor AdSense status mutations on the <ins> tag
    const checkFilledStatus = () => {
      const status = ins.getAttribute('data-ad-status');
      const hasIframe = ins.querySelector('iframe') !== null;
      if (status === 'filled' || (hasIframe && ins.offsetHeight > 0)) {
        setIsFilled(true);
      } else if (status === 'unfilled') {
        setIsFilled(false);
      }
    };

    checkFilledStatus();

    const observer = new MutationObserver(() => {
      checkFilledStatus();
    });

    observer.observe(ins, {
      attributes: true,
      attributeFilter: ['data-ad-status'],
      childList: true
    });

    // Safely invoke adsbygoogle push
    if (!pushedRef.current) {
      try {
        if (typeof window !== 'undefined') {
          const adsbygoogle = (window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle || [];
          (window as unknown as { adsbygoogle: unknown[] }).adsbygoogle = adsbygoogle;
          adsbygoogle.push({});
          pushedRef.current = true;
        }
      } catch {
        // Gracefully catch ad-blocker suppression without noisy console errors
      }
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div
      className={`transition-all duration-300 ${
        isFilled
          ? `my-8 flex flex-col items-center justify-center overflow-hidden ${minHeight} bg-stone-50/70 border border-stone-200/80 rounded-xl p-3 relative ${className}`
          : 'w-full h-0 m-0 p-0 border-0 bg-transparent overflow-hidden'
      }`}
      data-ad-boundary="editorial-content"
      data-ad-filled={isFilled ? 'true' : 'false'}
    >
      {isFilled && (
        <div className="w-full flex items-center justify-between pb-2 mb-2 border-b border-stone-200/50 text-[10px] uppercase tracking-wider font-semibold text-stone-400">
          <span>{label}</span>
          <span className="text-[9px] text-stone-300">Sponsored</span>
        </div>
      )}

      <div className={isFilled ? 'w-full flex items-center justify-center overflow-hidden' : 'w-full h-0 overflow-hidden'}>
        <ins
          ref={adRef}
          className="adsbygoogle"
          style={{ display: 'block', width: '100%', minHeight: isFilled ? '250px' : '0px' }}
          data-ad-client={DEFAULT_PUB_ID}
          data-ad-slot={slotId}
          data-ad-format={format}
          data-full-width-responsive="true"
        />
      </div>
    </div>
  );
}
