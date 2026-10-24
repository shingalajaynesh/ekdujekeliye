'use client';

import React from 'react';
import { XIcon } from '../../../../components/Icons';
import { resolveDisplayImageUrl } from '../../../../utils/mediaPresets';

interface ExpandedPhotoModalProps {
  isOpen: boolean;
  couplePhoto?: string | null;
  coupleName?: string;
  inquiryId?: string;
  passId?: string;
  photoError: boolean;
  onClose: () => void;
}

export const ExpandedPhotoModal: React.FC<ExpandedPhotoModalProps> = ({
  isOpen,
  couplePhoto,
  coupleName,
  inquiryId,
  passId,
  photoError,
  onClose
}) => {
  if (!isOpen || !couplePhoto || photoError) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs animate-in fade-in-50 duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl p-3.5 sm:p-4 max-w-sm w-full max-h-[90dvh] flex flex-col shadow-2xl border border-stone-200 relative space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2 border-b border-stone-100">
          <div className="min-w-0 pr-2">
            <h4 className="font-black text-sm text-stone-900 truncate">
              {coupleName || 'Attendee Photo'}
            </h4>
            <p className="text-[10px] text-stone-500 font-mono truncate">
              {inquiryId || passId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-stone-700 p-2 rounded-full hover:bg-stone-100 cursor-pointer flex-shrink-0"
            aria-label="Close"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>
        <div className="aspect-square w-full rounded-2xl overflow-hidden bg-stone-100 border border-stone-200 shadow-inner flex items-center justify-center">
          <img
            src={resolveDisplayImageUrl(couplePhoto, 'large')}
            alt={coupleName || 'Attendee Photo'}
            className="w-full h-full object-cover"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] py-2.5 bg-stone-900 text-white font-black text-xs uppercase tracking-wider rounded-xl hover:bg-stone-800 transition-colors cursor-pointer"
        >
          Close Inspection
        </button>
      </div>
    </div>
  );
};
