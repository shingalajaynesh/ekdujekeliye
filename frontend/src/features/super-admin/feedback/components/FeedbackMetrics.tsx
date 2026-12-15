'use client';

import React from 'react';
import {
  CheckCircleIcon,
  StarIcon,
  AwardIcon,
  EyeIcon,
  HeartIcon
} from '@/components/Icons';
import { FeedbackStats } from '@/types/feedback';

interface FeedbackMetricsProps {
  stats: FeedbackStats | null;
}

export function FeedbackMetrics({ stats }: FeedbackMetricsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
      {/* Total Submitted & Rate */}
      <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">Submissions</span>
          <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {stats?.totalSubmitted ?? 0}
          </span>
          <span className="text-xs text-slate-400 font-medium">/ {stats?.messagesDelivered ?? stats?.totalGenerated ?? 0} received</span>
        </div>
        <div className="flex items-center justify-between text-[11px] pt-1">
          <span className="text-slate-500 font-medium">Response Rate</span>
          <span className="font-extrabold text-emerald-600">{stats?.responseRate ?? stats?.submissionRate ?? 0}%</span>
        </div>
        <div className="text-[10px] text-slate-400 font-medium truncate">
          {stats?.totalGenerated ?? 0} opened the form link
        </div>
      </div>

      {/* Overall Satisfaction */}
      <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">Overall Rating</span>
          <StarIcon className="w-4 h-4 text-amber-500 fill-amber-400" />
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {stats?.averageOverallRating != null ? stats.averageOverallRating.toFixed(1) : '—'}
          </span>
          <span className="inline-flex items-center gap-0.5 text-xs text-amber-500 font-black">
            <StarIcon className="w-3.5 h-3.5 fill-amber-400" />
            <span>/ 5.0</span>
          </span>
        </div>
        <div className="text-[11px] text-slate-500 font-medium pt-1">
          {stats?.ratingDistribution[5] ?? 0} Five-Star reviews
        </div>
        <div className={`text-[11px] font-bold ${(stats?.lowRatingCount ?? 0) > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
          {stats?.lowRatingCount ?? 0} need follow-up (3★ or less)
        </div>
      </div>

      {/* Venue & Hospitality Rating */}
      <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">Venue Ambience</span>
          <AwardIcon className="w-4 h-4 text-rose-600" />
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {stats?.averageVenueRating != null ? stats.averageVenueRating.toFixed(1) : '—'}
          </span>
          <span className="inline-flex items-center gap-0.5 text-xs text-rose-600 font-black">
            <StarIcon className="w-3.5 h-3.5 fill-rose-500 text-rose-600" />
            <span>/ 5.0</span>
          </span>
        </div>
        <div className="text-[11px] text-slate-500 font-medium pt-1 truncate">
          Hall, seating &amp; hospitality
        </div>
      </div>

      {/* Website Testimonial Consent */}
      <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">Website Ready</span>
          <EyeIcon className="w-4 h-4 text-purple-600" />
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold text-purple-700">
            {stats?.testimonialCount ?? 0}
          </span>
          <span className="text-xs text-slate-400 font-medium">couples</span>
        </div>
        <div className="flex items-center justify-between text-[11px] pt-1">
          <span className="text-slate-500 font-medium">Consent Given</span>
          <span className="font-extrabold text-purple-700">{stats?.testimonialRate ?? 0}%</span>
        </div>
      </div>

      {/* NPS & Recommendation Rate */}
      <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">Would Recommend</span>
          <HeartIcon className="w-4 h-4 text-rose-600 fill-rose-100" />
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold text-emerald-600">
            {stats?.recommendationRate != null ? `${stats.recommendationRate}%` : '—'}
          </span>
        </div>
        <div className="text-[11px] text-slate-500 font-medium pt-1 truncate">
          {stats?.withCommentsCount ?? 0} written thoughts
        </div>
      </div>
    </div>
  );
}
