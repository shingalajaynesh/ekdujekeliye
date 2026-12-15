'use client';

import React from 'react';
import { StarIcon } from '../../../components/Icons';
import { STAR_LABELS } from '../constants';

interface StarRatingPickerProps {
  value: number;
  onChange: (v: number) => void;
  title: string;
  gujTitle: string;
}

export function StarRatingPicker({
  value,
  onChange,
  title,
  gujTitle
}: StarRatingPickerProps) {
  const activeLabel = STAR_LABELS[value] || { eng: 'Tap a star to rate', guj: 'સ્ટાર પસંદ કરો' };

  return (
    <div className="p-4 rounded-2xl bg-stone-50/80 border border-stone-200/90 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-stone-900 tracking-tight">{title}</h4>
          <p className="text-[11px] text-stone-500 font-medium">{gujTitle}</p>
        </div>
        <span className="text-xs font-black text-rose-900 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg">
          {value || '–'} / 5
        </span>
      </div>

      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-1 sm:gap-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer border ${
                star <= value
                  ? 'bg-amber-400 border-amber-500 text-stone-950 shadow-xs scale-105'
                  : 'bg-white border-stone-200 text-stone-300 hover:border-amber-300 hover:text-amber-400'
              }`}
            >
              <StarIcon className={`w-5 h-5 ${star <= value ? 'fill-stone-950' : 'fill-none'}`} />
            </button>
          ))}
        </div>

        <div className="text-right hidden sm:block">
          <span className="text-xs font-bold text-stone-800 block">{activeLabel.eng}</span>
          <span className="text-[10px] text-stone-500">{activeLabel.guj}</span>
        </div>
      </div>

      <div className="sm:hidden text-left pt-1 border-t border-stone-200/60 flex items-center justify-between text-[11px]">
        <span className="font-bold text-stone-800">{activeLabel.eng}</span>
        <span className="text-stone-500">{activeLabel.guj}</span>
      </div>
    </div>
  );
}
