'use client';

import React from 'react';
import {
  CameraIcon,
  KeyIcon,
  CheckIcon,
  ExternalLinkIcon,
  Share2Icon
} from '@/components/Icons';

interface GalleryAccessCardProps {
  targetUrl: string | null;
  groupCode: string | null;
  copied: boolean;
  handleCopyCode: () => void;
  handleShareAlbum: () => void;
}

export function GalleryAccessCard({
  targetUrl,
  groupCode,
  copied,
  handleCopyCode,
  handleShareAlbum
}: GalleryAccessCardProps) {
  if (!targetUrl) {
    return (
      <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-3">
        <div className="w-12 h-12 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mx-auto">
          <CameraIcon className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-black text-amber-950">
          ફોટા તૈયાર થઈ રહ્યા છે (Photos Processing)
        </h3>
        <p className="text-xs text-stone-600 leading-relaxed max-w-md mx-auto">
          સેમિનારના હાઇ-રિઝોલ્યુશન ફોટોગ્રાફ્સનું એડિટિંગ અને અપલોડિંગ ચાલી રહ્યું છે. ટૂંક સમયમાં જ અહીં આલ્બમ લિંક ઉપલબ્ધ થઈ જશે.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Ucode Card if group code is present */}
      {groupCode && (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/60 border-2 border-amber-300/90 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-amber-900">
              <KeyIcon className="w-4 h-4 text-amber-600" />
              <span className="text-xs font-black uppercase tracking-wider">
                Album Access Code (Ucode)
              </span>
            </div>
            <span className="text-[10px] font-extrabold text-amber-800 bg-amber-200/70 border border-amber-300 px-2 py-0.5 rounded-md">
              BlinkPic Code
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-amber-200 shadow-xs">
            <div className="space-y-0.5">
              <span className="text-[10px] font-semibold text-stone-400 block uppercase tracking-wider">
                Your Secret Access Code
              </span>
              <span className="font-mono text-xl sm:text-2xl font-black text-amber-950 tracking-wider">
                {groupCode}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-rose-600/20"
            >
              {copied ? (
                <>
                  <CheckIcon className="w-4 h-4 text-emerald-300" />
                  <span>Copied!</span>
                </>
              ) : (
                <span>Copy Code</span>
              )}
            </button>
          </div>

          <p className="text-[11px] text-stone-600 leading-relaxed">
            ફોટા જોવા માટે નીચેના બટન પર ક્લિક કરો. જો સાઇટ પર Ucode માંગે તો આ કોડ પેસ્ટ કરો.
          </p>
        </div>
      )}

      {/* Primary Photo Album Open CTA */}
      <a
        href={targetUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full py-4 px-6 bg-gradient-to-r from-rose-600 via-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 active:scale-[0.98] text-white font-black rounded-2xl shadow-xl shadow-rose-600/30 flex items-center justify-center gap-2.5 text-sm sm:text-base transition-all cursor-pointer"
      >
        <CameraIcon className="w-5 h-5 flex-shrink-0" />
        <span>Open Event Photo Album (Full Access)</span>
        <ExternalLinkIcon className="w-4 h-4" />
      </a>

      {/* WhatsApp Share Button */}
      <button
        type="button"
        onClick={handleShareAlbum}
        className="w-full py-3 px-4 bg-stone-100 hover:bg-stone-200 active:scale-[0.99] text-stone-800 font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer border border-stone-200"
      >
        <Share2Icon className="w-4 h-4 text-emerald-600" />
        <span>Share Album Link on WhatsApp</span>
      </button>
    </div>
  );
}
