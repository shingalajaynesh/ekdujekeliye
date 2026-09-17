'use client';

import React from 'react';
import Link from 'next/link';

export function PaymentFooter() {
  return (
    <footer className="py-6 px-8 border-t border-stone-200 bg-white text-center text-xs text-stone-500 space-y-2">
      <div>
        &copy; {new Date().getFullYear()} Ek Duje Ke Liye &bull; A Program for Couples by Mr. Manish Vaghasiya. All rights reserved.
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 text-[11px]">
        <Link href="/privacy-policy" className="text-stone-600 hover:text-rose-600 hover:underline">
          Privacy Policy
        </Link>
        <span>&bull;</span>
        <Link href="/terms" className="text-stone-600 hover:text-rose-600 hover:underline">
          Terms &amp; Conditions
        </Link>
        <span>&bull;</span>
        <Link href="/cancellation-refund-policy" className="text-stone-600 hover:text-rose-600 hover:underline">
          Refund Policy
        </Link>
        <span>&bull;</span>
        <Link href="/shipping-delivery-policy" className="text-stone-600 hover:text-rose-600 hover:underline">
          Delivery Policy
        </Link>
        <span>&bull;</span>
        <Link href="/contact" className="text-stone-600 hover:text-rose-600 hover:underline">
          Contact Us
        </Link>
      </div>
    </footer>
  );
}
