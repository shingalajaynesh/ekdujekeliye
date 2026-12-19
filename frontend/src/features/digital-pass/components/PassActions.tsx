'use client';

import React from 'react';
import { DownloadIcon, CheckCircleIcon, SparklesIcon } from '../../../components/Icons';

interface PassActionsProps {
  downloading: boolean;
  downloadSuccess: boolean;
  onDownloadPass: () => void;
  onDownloadInvitation: () => void;
}

export function PassActions({
  downloading,
  downloadSuccess,
  onDownloadPass,
  onDownloadInvitation
}: PassActionsProps) {
  return (
    <div className="w-full max-w-md mt-3 flex flex-col gap-2.5 print:hidden">
      <button
        type="button"
        onClick={onDownloadPass}
        disabled={downloading}
        className="w-full min-h-[48px] px-4 bg-gradient-to-r from-[#090D16] via-[#151D36] to-[#090D16] hover:from-[#121A31] hover:to-[#0F172A] text-[#FFF3C4] font-bold rounded-full text-sm flex items-center justify-center gap-2 shadow-[0_12px_28px_-10px_rgba(9,13,22,0.55)] border border-[#D4A853]/70 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-70"
      >
        {downloading ? (
          <>
            <span className="w-4 h-4 border-2 border-[#FDE68A] border-t-transparent rounded-full animate-spin motion-reduce:animate-none" />
            <span>Rendering Collector Pass...</span>
          </>
        ) : (
          <>
            <DownloadIcon className="w-4 h-4 text-[#F6C453]" />
            <span>Save Official Pass to Phone</span>
          </>
        )}
      </button>

      {downloadSuccess && (
        <p
          role="status"
          className="flex items-center justify-center gap-1.5 text-xs text-emerald-900 font-bold bg-emerald-50 border border-emerald-200 rounded-full py-2 px-3"
        >
          <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Saved to your device. Check Photos or Downloads.</span>
        </p>
      )}

      <button
        type="button"
        onClick={onDownloadInvitation}
        className="w-full min-h-[46px] px-4 bg-[#FFFEFA] hover:bg-[#FFF8E6] border border-[#D4A853]/65 text-stone-900 font-bold rounded-full text-xs flex items-center justify-center gap-2 shadow-2xs transition-colors cursor-pointer"
      >
        <SparklesIcon className="w-4 h-4 text-[#B45309] shrink-0" />
        <span>Personalized Couple Photo Invitation</span>
        <DownloadIcon className="w-3.5 h-3.5 text-stone-600 shrink-0" />
      </button>
    </div>
  );
}
