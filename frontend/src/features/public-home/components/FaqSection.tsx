'use client';

import React from 'react';
import { FAQ_ITEMS } from '../constants';

interface FaqSectionProps {
  openFaqIndex: number | null;
  toggleFaq: (idx: number) => void;
}

export function FaqSection({ openFaqIndex, toggleFaq }: FaqSectionProps) {
  return (
    <section id="faq" className="relative z-10 py-20 px-6 lg:px-12 max-w-4xl mx-auto space-y-10">
      <div className="text-center space-y-2">
        <span className="text-xs font-bold text-rose-700 uppercase tracking-widest block">Got Questions?</span>
        <h2 className="text-3xl font-extrabold text-stone-900">વારંવાર પૂછાતા પ્રશ્નો (FAQ)</h2>
      </div>

      <div className="space-y-4">
        {FAQ_ITEMS.map((item, idx) => (
          <div
            key={idx}
            className="bg-white border border-stone-200 rounded-2xl overflow-hidden transition-all shadow-sm"
          >
            <button
              onClick={() => toggleFaq(idx)}
              className="w-full p-5 text-left flex justify-between items-center gap-4 text-sm font-bold text-stone-900 hover:text-rose-700 cursor-pointer"
            >
              <span>{item.question}</span>
              <span className="text-rose-600 text-lg font-extrabold">
                {openFaqIndex === idx ? '−' : '+'}
              </span>
            </button>
            {openFaqIndex === idx && (
              <div className="px-5 pb-5 text-xs text-stone-600 leading-relaxed border-t border-stone-100 pt-3 animate-fade-in font-medium">
                {item.answer}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
