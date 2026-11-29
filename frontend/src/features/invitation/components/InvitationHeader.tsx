'use client';

import React from 'react';
import Link from 'next/link';
import { QrCodeIcon } from '../../../components/Icons';
import { buildPassHref } from '@/utils/passLinkUtils';

interface InvitationHeaderProps {
  inquiryId: string;
}

export function InvitationHeader({ inquiryId }: InvitationHeaderProps) {
  return (
    <div className="w-full max-w-md lg:max-w-4xl mb-3 flex items-center justify-between gap-2 print:hidden">
      <Link
        href="/"
        className="text-xs font-bold text-stone-600 hover:text-stone-900 inline-flex items-center gap-1 min-h-[38px] px-2 -ml-2 rounded-xl hover:bg-stone-100 transition-colors"
      >
        ← Home
      </Link>
      <Link
        href={buildPassHref(inquiryId)}
        className="text-xs font-bold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 min-h-[38px] rounded-xl inline-flex items-center gap-1.5 transition-all"
      >
        <QrCodeIcon className="w-3.5 h-3.5" />
        <span>View Gate Pass</span>
      </Link>
    </div>
  );
}
