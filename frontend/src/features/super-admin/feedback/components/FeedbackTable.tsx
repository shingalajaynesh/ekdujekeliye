'use client';

import React from 'react';
import { CopyIcon, ExternalLinkIcon, TrashIcon } from '@/components/Icons';
import { getOptimizedPhotoUrl } from '@/utils/mediaPresets';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { FeedbackItem } from '@/types/feedback';
import { CONNECTION_LABELS } from '../constants';

interface FeedbackTableProps {
  feedbacks: FeedbackItem[];
  onSelectFeedback: (item: FeedbackItem) => void;
  togglingId: string | null;
  deletingId: string | null;
  onToggleTestimonial: (item: FeedbackItem) => void;
  onDeleteFeedback: (id: string, coupleName: string) => void;
  onCopyFeedbackLink: (token: string, inquiryId: string) => void;
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
}

export function FeedbackTable({
  feedbacks,
  onSelectFeedback,
  togglingId,
  deletingId,
  onToggleTestimonial,
  onDeleteFeedback,
  onCopyFeedbackLink,
  page,
  totalPages,
  onPageChange
}: FeedbackTableProps) {
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto -mx-4 sm:mx-0">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50/80 text-slate-500 font-bold uppercase tracking-wider text-[10px] border-y border-slate-200">
              <th className="py-3 px-3 sm:px-4">Couple &amp; Token</th>
              <th className="py-3 px-3">Event Date</th>
              <th className="py-3 px-3">Ratings</th>
              <th className="py-3 px-3">Marital Impact</th>
              <th className="py-3 px-3">Couple's Thoughts</th>
              <th className="py-3 px-3 text-center">Web Consent</th>
              <th className="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {feedbacks.map((fb) => {
              const conn = CONNECTION_LABELS[fb.connectionRating];
              return (
                <tr
                  key={fb._id}
                  className="hover:bg-slate-50/60 transition-colors group cursor-pointer"
                  onClick={() => onSelectFeedback(fb)}
                >
                  {/* Couple & Token */}
                  <td className="py-3 px-3 sm:px-4">
                    <div className="flex items-center gap-2.5">
                      {fb.couplePhoto ? (
                        <img
                          src={getOptimizedPhotoUrl(fb.couplePhoto, 'thumbnail')}
                          alt={fb.coupleName}
                          className="w-8 h-8 rounded-full object-cover border border-slate-200 flex-shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-800 font-bold text-xs flex items-center justify-center flex-shrink-0">
                          {fb.coupleName ? fb.coupleName.charAt(0) : '#'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="font-extrabold text-slate-900 block truncate">
                          {fb.coupleName || 'Respected Couple'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono block truncate">
                          #{fb.inquiryId}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Event Date */}
                  <td className="py-3 px-3 whitespace-nowrap text-slate-600 font-medium">
                    {fb.programDate ? formatToDDMMYYYY(fb.programDate) : fb.eventId}
                  </td>

                  {/* Ratings */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    {fb.isSubmitted ? (
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1 font-bold text-slate-800">
                          <span className="text-amber-500 font-black">{fb.overallRating || 5}★</span>
                          <span className="text-[10px] text-slate-500 font-normal">Overall</span>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-slate-500">
                          <span className="text-rose-700 font-bold">{fb.venueRating || 5}★</span>
                          <span className="text-[10px] text-slate-400">Venue</span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">Pending response</span>
                    )}
                  </td>

                  {/* Marital Impact */}
                  <td className="py-3 px-3 max-w-[160px]">
                    {fb.isSubmitted && conn ? (
                      <div className="truncate">
                        <span className="font-bold text-slate-800 block truncate">{conn.eng}</span>
                        <span className="text-[10px] text-slate-400 block truncate">{conn.guj}</span>
                      </div>
                    ) : (
                      <span className="text-slate-400 text-[10px]">—</span>
                    )}
                  </td>

                  {/* Written Thoughts */}
                  <td className="py-3 px-3 max-w-[240px]">
                    {fb.feedbackText ? (
                      <p className="text-slate-700 truncate line-clamp-1 italic font-serif">
                        "{fb.feedbackText}"
                      </p>
                    ) : fb.isSubmitted ? (
                      <span className="text-slate-400 text-[10px] italic">No written comment</span>
                    ) : (
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 rounded-full inline-block">
                        Link Dispatched
                      </span>
                    )}
                  </td>

                  {/* Website Consent */}
                  <td
                    className="py-3 px-3 text-center whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTestimonial(fb)}
                      disabled={togglingId === fb._id}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold transition-all cursor-pointer ${
                        fb.isTestimonialAllowed
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {togglingId === fb._id
                        ? '...'
                        : fb.isTestimonialAllowed
                        ? '✓ Allowed'
                        : 'Private'}
                    </button>
                  </td>

                  {/* Actions */}
                  <td
                    className="py-3 px-3 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      {/* Copy Link */}
                      <button
                        type="button"
                        onClick={() => onCopyFeedbackLink(fb.token, fb.inquiryId)}
                        title="Copy Feedback Form Link"
                        className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                      >
                        <CopyIcon className="w-3.5 h-3.5" />
                      </button>

                      {/* Open Form */}
                      <a
                        href={`/feedback/${fb.token || fb.inquiryId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open Feedback Form as Couple"
                        className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-rose-800 transition-colors"
                      >
                        <ExternalLinkIcon className="w-3.5 h-3.5" />
                      </a>

                      {/* Delete */}
                      <button
                        type="button"
                        onClick={() => onDeleteFeedback(fb._id, fb.coupleName)}
                        disabled={deletingId === fb._id}
                        title="Delete Feedback Record"
                        className="p-1.5 hover:bg-rose-50 rounded-lg text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-600">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(Math.max(1, page - 1))}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg font-bold disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(Math.min(totalPages, page + 1))}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg font-bold disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
