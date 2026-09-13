'use client';

import React from 'react';
import { StarIcon, CopyIcon, EyeIcon } from '@/components/Icons';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { FeedbackItem } from '@/types/feedback';
import { TAKEAWAY_LABELS } from '../constants';

interface TestimonialsGridProps {
  feedbacks: FeedbackItem[];
  onCopyQuote: (item: FeedbackItem) => void;
  onSelectFeedback: (item: FeedbackItem) => void;
}

export function TestimonialsGrid({
  feedbacks,
  onCopyQuote,
  onSelectFeedback
}: TestimonialsGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
      {feedbacks.map((item) => (
        <div
          key={item._id}
          className="p-5 rounded-2xl border border-rose-100 bg-[#FFFDF9] shadow-2xs space-y-3 flex flex-col justify-between"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 text-amber-500">
                {[...Array(item.overallRating || 5)].map((_, i) => (
                  <StarIcon key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <span className="px-2 py-0.5 text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full">
                ✓ Website Approved
              </span>
            </div>

            <p className="text-xs text-slate-800 leading-relaxed font-serif italic line-clamp-4">
              "{item.feedbackText || 'Outstanding seminar experience! Highly recommended for all married couples.'}"
            </p>

            {item.keyTakeaways && item.keyTakeaways.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {item.keyTakeaways.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 text-[9px] font-bold bg-rose-50 text-rose-800 rounded-md"
                  >
                    {TAKEAWAY_LABELS[t]?.eng || t}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-rose-100/80 flex items-center justify-between">
            <div>
              <span className="text-xs font-extrabold text-slate-900 block truncate">
                {item.coupleName || `Inquiry #${item.inquiryId}`}
              </span>
              <span className="text-[10px] text-slate-400 font-medium block">
                {formatToDDMMYYYY(item.programDate) || 'Seminar Attendee'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onCopyQuote(item)}
                title="Copy Quote for Social Media"
                className="p-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-slate-600 transition-colors cursor-pointer"
              >
                <CopyIcon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSelectFeedback(item)}
                title="Inspect Full Details"
                className="p-2 bg-rose-800 hover:bg-rose-900 text-white rounded-xl transition-colors cursor-pointer"
              >
                <EyeIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
