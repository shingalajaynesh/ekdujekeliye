'use client';

import React from 'react';
import { DownloadIcon, CheckCircleIcon, SparklesIcon } from '../../../components/Icons';

interface PassActionsProps {
  downloading: boolean;
  downloadSuccess: boolean;
  onDownloadPass: () => void;
  onDownloadInvitation: () => void;
  onUpgradeTier?: () => void;
  showUpgradeButton?: boolean;
}

export function PassActions({
  downloading,
  downloadSuccess,
  onDownloadPass,
  onDownloadInvitation,
  onUpgradeTier,
  showUpgradeButton = false
}: PassActionsProps) {
  return (
    <div className="w-full max-w-md bg-stone-50 p-4 border border-stone-200 rounded-3xl mt-3 flex flex-col gap-2.5 print:hidden shadow-md">
      {/* Main Download Pass Button */}
      <button
        type="button"
        onClick={onDownloadPass}
        disabled={downloading}
        className="w-full py-3.5 px-4 bg-gradient-to-r from-rose-600 via-rose-700 to-amber-700 hover:from-rose-700 hover:to-amber-800 text-white font-bold rounded-2xl text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-rose-600/25 active:scale-[0.98] cursor-pointer disabled:opacity-75"
      >
        {downloading ? (
          <>
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>Preparing Pass Image...</span>
          </>
        ) : (
          <>
            <DownloadIcon className="w-4.5 h-4.5 text-amber-200" />
            <span>Download Pass (Save to Gallery)</span>
          </>
        )}
      </button>

      {downloadSuccess && (
        <div className="flex items-center justify-center gap-1.5 text-xs text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 py-2 px-3 rounded-xl animate-in fade-in duration-200">
          <CheckCircleIcon className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>Pass saved! Check your Photos / Downloads.</span>
        </div>
      )}

      {/* Upgrade Ticket Tier Button (Delta Payment) */}
      {showUpgradeButton && onUpgradeTier && (
        <button
          type="button"
          onClick={onUpgradeTier}
          className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 hover:from-amber-600 hover:to-rose-700 text-white font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-sm active:scale-[0.98] cursor-pointer"
        >
          <SparklesIcon className="w-3.5 h-3.5 text-amber-100" />
          <span>Upgrade Ticket Tier (Pay Difference Only)</span>
          <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded uppercase tracking-wider font-black">
            VIP Perks
          </span>
        </button>
      )}

      {/* Personalized Invitation Secondary Button */}
      <button
        type="button"
        onClick={onDownloadInvitation}
        className="w-full py-2.5 px-4 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
      >
        <SparklesIcon className="w-4 h-4 text-rose-600" />
        <span>Personalized Couple Photo Invitation</span>
        <DownloadIcon className="w-3.5 h-3.5 text-rose-500" />
      </button>
    </div>
  );
}
