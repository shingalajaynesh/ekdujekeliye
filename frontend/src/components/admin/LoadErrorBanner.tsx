'use client';

import React from 'react';

/**
 * Shown when an admin screen could not load its data, so a failed load is never mistaken
 * for "nothing here" or zero. English + Gujarati title, the reason, and a Retry button.
 */
export const LoadErrorBanner: React.FC<{
  title: string;
  gujaratiTitle: string;
  message: string;
  /** True when older figures are still on screen (they may be out of date). */
  hasStaleData?: boolean;
  onRetry: () => void;
  retrying?: boolean;
}> = ({ title, gujaratiTitle, message, hasStaleData = false, onRetry, retrying = false }) => (
  <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
    <div className="min-w-0">
      <p className="text-sm font-bold text-amber-900">
        {title} · {gujaratiTitle}
      </p>
      <p className="text-xs text-amber-800 mt-0.5">
        {hasStaleData ? 'What you see below may be out of date.' : 'This does not mean there is nothing here.'}{' '}
        <span className="text-amber-700">({message})</span>
      </p>
    </div>
    <button
      type="button"
      onClick={onRetry}
      disabled={retrying}
      className="shrink-0 min-h-[40px] px-4 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
    >
      {retrying ? 'Retrying…' : 'Retry'}
    </button>
  </div>
);
