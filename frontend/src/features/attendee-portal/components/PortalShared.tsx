'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { defaultSectionLabels } from '../i18n/translations';
import { SparklesIcon } from '@/components/Icons';

export const sectionLabels = defaultSectionLabels;

export function Portrait({
  src,
  name,
  className = 'w-full aspect-4/3 object-cover rounded-2xl border border-stone-200 shadow-sm'
}: {
  src?: string;
  name: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const cleanTokens = name
    ? name
        .replace(/\(\+?\d+[\d\s-]*\)/g, '')
        .replace(/[^a-zA-Z\u0A80-\u0AFF\u0900-\u097F\s&]/g, '')
        .trim()
        .split(/\s+|&/)
        .map(t => t.trim())
        .filter(t => t && t.toLowerCase() !== 'attendee')
    : [];

  const initials =
    cleanTokens.length >= 2
      ? `${cleanTokens[0][0].toUpperCase()} & ${cleanTokens[1][0].toUpperCase()}`
      : cleanTokens.length === 1
      ? cleanTokens[0][0].toUpperCase()
      : 'EDKL';

  if (src && !failed) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-stone-200 shadow-sm bg-stone-100">
        <Image
          unoptimized
          loading="lazy"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px)"
          width={640}
          height={480}
          src={src}
          alt={name}
          className={className}
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  return (
    <div className="w-full aspect-4/3 rounded-2xl border border-rose-200/60 bg-gradient-to-br from-rose-50 via-white to-amber-50 flex flex-col items-center justify-center p-6 text-center shadow-sm">
      <div className="w-16 h-16 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center font-extrabold text-xl tracking-wider mb-2 shadow-inner">
        {initials}
      </div>
      <span className="text-xs font-bold text-rose-800 uppercase tracking-wider">
        Couple Portrait
      </span>
      <span className="text-[11px] text-stone-500 mt-0.5 font-medium">
        Ek Duje Ke Liye
      </span>
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description
}: {
  eyebrow?: string;
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-1.5 mb-2">
      {eyebrow && (
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold uppercase tracking-wider shadow-xs">
          <span>{eyebrow}</span>
        </div>
      )}
      <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-stone-900 tracking-tight leading-tight">
        {title}
      </h1>
      <p className="text-stone-600 text-sm sm:text-base leading-relaxed max-w-2xl font-normal">
        {description}
      </p>
    </div>
  );
}

export function EmptyState({
  title,
  children
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-stone-200/80 rounded-3xl p-8 sm:p-12 text-center space-y-4 shadow-xl shadow-stone-900/5">
      <div className="w-14 h-14 bg-rose-50 text-rose-600 border border-rose-200 rounded-2xl flex items-center justify-center mx-auto shadow-xs">
        <SparklesIcon className="w-6 h-6" />
      </div>
      <h2 className="text-xl font-bold text-stone-900 tracking-tight">
        {title}
      </h2>
      <div className="text-sm text-stone-600 leading-relaxed max-w-md mx-auto">
        {children}
      </div>
    </div>
  );
}

export function money(amount: number | null, currency = 'INR') {
  if (amount === null) return 'Amount unavailable';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}
