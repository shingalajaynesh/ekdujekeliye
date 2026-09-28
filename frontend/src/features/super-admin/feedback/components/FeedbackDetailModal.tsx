'use client';

import React from 'react';
import { XIcon, StarIcon, MessageCircleIcon } from '@/components/Icons';
import { getOptimizedPhotoUrl } from '@/utils/mediaPresets';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { FeedbackItem } from '@/types/feedback';
import { TAKEAWAY_LABELS, CONNECTION_LABELS } from '../constants';

interface FeedbackDetailModalProps {
  selectedFeedback: FeedbackItem | null;
  onClose: () => void;
  onToggleTestimonial: (item: FeedbackItem) => void;
  togglingId: string | null;
}

export function FeedbackDetailModal({
  selectedFeedback,
  onClose,
  onToggleTestimonial,
  togglingId
}: FeedbackDetailModalProps) {
  if (!selectedFeedback) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-2xl border border-slate-200 p-4 sm:p-6 space-y-4 sm:space-y-5 animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            {selectedFeedback.couplePhoto ? (
              <img
                src={getOptimizedPhotoUrl(selectedFeedback.couplePhoto, 'normal')}
                alt={selectedFeedback.coupleName}
                className="w-12 h-12 rounded-full object-cover border-2 border-rose-200"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-800 font-extrabold flex items-center justify-center text-sm">
                {selectedFeedback.coupleName ? selectedFeedback.coupleName.charAt(0) : '#'}
              </div>
            )}
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {selectedFeedback.coupleName || 'Respected Couple'}
              </h3>
              <span className="text-xs text-slate-500 font-mono block">
                Inquiry #{selectedFeedback.inquiryId} •{' '}
                {selectedFeedback.programDate
                  ? formatToDDMMYYYY(selectedFeedback.programDate)
                  : selectedFeedback.eventId}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Ratings Breakdown Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-2xl space-y-0.5">
            <span className="text-[10px] font-bold text-amber-950 uppercase tracking-wider block">
              Overall Rating
            </span>
            <div className="flex items-center gap-1 text-amber-600 font-black text-lg">
              {[...Array(selectedFeedback.overallRating || 5)].map((_, i) => (
                <StarIcon key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
              ))}
              <span className="ml-1 text-slate-900 text-sm">
                ({selectedFeedback.overallRating || 5}/5)
              </span>
            </div>
          </div>

          <div className="p-3 bg-rose-50/70 border border-rose-200/80 rounded-2xl space-y-0.5">
            <span className="text-[10px] font-bold text-rose-950 uppercase tracking-wider block">
              Venue &amp; Hospitality
            </span>
            <div className="flex items-center gap-1 text-rose-700 font-black text-lg">
              {[...Array(selectedFeedback.venueRating || 5)].map((_, i) => (
                <StarIcon key={i} className="w-4 h-4 fill-rose-500 text-rose-500" />
              ))}
              <span className="ml-1 text-slate-900 text-sm">
                ({selectedFeedback.venueRating || 5}/5)
              </span>
            </div>
          </div>
        </div>

        {/* Marital Connection */}
        {selectedFeedback.connectionRating && (
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Marital Connection (સંબંધ પર પ્રભાવ)
            </span>
            <span className="text-xs font-extrabold text-slate-900 block">
              {CONNECTION_LABELS[selectedFeedback.connectionRating]?.eng ||
                selectedFeedback.connectionRating}
            </span>
            <span className="text-[11px] text-slate-500 block">
              {CONNECTION_LABELS[selectedFeedback.connectionRating]?.guj || ''}
            </span>
          </div>
        )}

        {/* Key Takeaways */}
        {selectedFeedback.keyTakeaways && selectedFeedback.keyTakeaways.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Selected Takeaways
            </span>
            <div className="flex flex-wrap gap-1.5">
              {selectedFeedback.keyTakeaways.map((t) => (
                <span
                  key={t}
                  className="px-2.5 py-1 text-xs font-bold bg-rose-50 text-rose-900 border border-rose-200 rounded-xl"
                >
                  {TAKEAWAY_LABELS[t]?.eng || t}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Written Quote */}
        <div className="p-4 bg-[#FAF9F5] border border-stone-200 rounded-2xl space-y-1">
          <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
            Couple's Written Thoughts
          </span>
          <p className="text-xs text-stone-800 italic leading-relaxed font-serif">
            "{selectedFeedback.feedbackText || 'No written comment left by couple.'}"
          </p>
        </div>

        {/* Website Consent Toggle */}
        <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
          <div>
            <span className="text-xs font-bold text-slate-800 block">
              Feature on Website Testimonials
            </span>
            <span className="text-[10px] text-slate-500 font-medium">
              {selectedFeedback.isTestimonialAllowed
                ? 'Couple gave explicit consent to display their review.'
                : 'Review is currently kept private.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onToggleTestimonial(selectedFeedback)}
            disabled={togglingId === selectedFeedback._id}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              selectedFeedback.isTestimonialAllowed
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
            }`}
          >
            {selectedFeedback.isTestimonialAllowed ? '✓ Published' : 'Make Public'}
          </button>
        </div>

        {/* Actions Bar */}
        <div className="pt-2 flex items-center justify-between gap-2">
          {selectedFeedback.phoneNumber ? (
            <a
              href={`https://wa.me/${selectedFeedback.phoneNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
                `Jay Shree Krishna ${selectedFeedback.coupleName}, Ek Duje Ke Liye parivaar tarf thi aapno feedback aavva badal dil thi aabhar!`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-colors"
            >
              <MessageCircleIcon className="w-4 h-4" />
              <span>WhatsApp Couple</span>
            </a>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
