'use client';

import React from 'react';
import Link from 'next/link';
import { MessageCircleIcon } from '@/components/Icons';

interface FeedbackPromptCardProps {
  inquiryId: string;
}

export function FeedbackPromptCard({ inquiryId }: FeedbackPromptCardProps) {
  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-stone-50 border border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
      <div className="space-y-0.5">
        <div className="flex items-center justify-center sm:justify-start gap-1.5 text-rose-600 font-bold text-xs">
          <MessageCircleIcon className="w-4 h-4" />
          <span>તમારો અનુભવ કેવો રહ્યો?</span>
        </div>
        <p className="text-[11px] text-stone-600">
          કૃપા કરીને 2 મિનિટ ફાળવીને તમારો કિંમતી પ્રતિભાવ આપશો.
        </p>
      </div>

      <Link
        href={`/feedback/${encodeURIComponent(inquiryId)}`}
        className="py-2.5 px-4 bg-stone-900 hover:bg-stone-800 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all flex-shrink-0 active:scale-95"
      >
        <span>⭐ Give Feedback</span>
      </Link>
    </div>
  );
}
