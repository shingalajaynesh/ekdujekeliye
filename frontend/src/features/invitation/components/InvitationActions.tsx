'use client';

import { buildPassHref } from '@/utils/passLinkUtils';

import React from 'react';
import Link from 'next/link';
import { DownloadIcon, Share2Icon, QrCodeIcon, CheckCircleIcon } from '../../../components/Icons';

interface InvitationActionsProps {
  downloadingCard: boolean;
  downloadSuccessMessage?: string;
  handleDownloadCard: () => void;
  handleShareWhatsApp: () => void;
  inquiryId: string;
}

export function InvitationActions({
  downloadingCard,
  downloadSuccessMessage,
  handleDownloadCard,
  handleShareWhatsApp,
  inquiryId
}: InvitationActionsProps) {
  return (
    <div className="w-full space-y-2 pt-1 print:hidden">
      <button
        type="button"
        onClick={handleDownloadCard}
        disabled={downloadingCard}
        className="w-full min-h-[46px] py-3.5 px-4 bg-gradient-to-r from-rose-600 via-rose-700 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-extrabold rounded-2xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-rose-600/25 transition-all cursor-pointer disabled:opacity-60"
      >
        <DownloadIcon className="w-4 h-4" />
        <span>{downloadingCard ? 'Preparing Card...' : 'Save / Download Invitation Card'}</span>
      </button>

      {downloadSuccessMessage && (
        <div className="flex items-center justify-center gap-1.5 text-xs text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 py-2 px-3 rounded-xl animate-in fade-in duration-200">
          <CheckCircleIcon className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{downloadSuccessMessage}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleShareWhatsApp}
        className="w-full min-h-[44px] py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
      >
        <Share2Icon className="w-4 h-4" />
        <span>Share Invitation on WhatsApp</span>
      </button>

      <Link
        href={buildPassHref(inquiryId)}
        className="w-full min-h-[44px] py-2.5 px-4 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all"
      >
        <QrCodeIcon className="w-4 h-4 text-stone-600" />
        <span>View Gate Entry QR Pass →</span>
      </Link>
    </div>
  );
}
