'use client';

import React from 'react';
import Link from 'next/link';
import { QrCodeIcon } from '../../../components/Icons';

interface InvitationHeaderProps {
  inquiryId: string;
}

export function InvitationHeader({ inquiryId }: InvitationHeaderProps) {
  return (
    <div className="w-full max-w-sm mb-3 flex items-center justify-between print:hidden">
      <Link
        href="/"
        className="text-xs font-bold text-stone-600 hover:text-stone-900 flex items-center gap-1"
      >
        ← Home
      </Link>
      <Link
        href={`/pass/${inquiryId}`}
        className="text-xs font-bold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all"
      >
        <QrCodeIcon className="w-3.5 h-3.5" />
        <span>View Gate Pass</span>
      </Link>
    </div>
  );
}
