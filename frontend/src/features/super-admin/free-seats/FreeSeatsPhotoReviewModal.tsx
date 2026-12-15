import React from 'react';
import { getOptimizedPhotoUrl } from '@/utils/mediaPresets';
import { ExternalLinkIcon } from '../../../components/Icons';

export interface FreeSeatsPhotoReviewModalProps {
  reviewPhoto: { url: string; coupleName: string; inquiryId: string; } | null;
  setReviewPhoto: React.Dispatch<React.SetStateAction<{ url: string; coupleName: string; inquiryId: string; } | null>>;
}

export function FreeSeatsPhotoReviewModal({ reviewPhoto, setReviewPhoto }: FreeSeatsPhotoReviewModalProps) {
  return (
    <>
      {/* Couple Photo Review Modal */}
      {reviewPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
          <div className="relative max-w-lg w-full bg-stone-900 border border-stone-700 rounded-3xl overflow-hidden shadow-2xl p-5 text-white space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black tracking-tight">{reviewPhoto.coupleName}</h3>
                <span className="text-xs font-mono text-amber-400 font-extrabold">{reviewPhoto.inquiryId}</span>
              </div>
              <button
                type="button"
                onClick={() => setReviewPhoto(null)}
                className="w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 flex items-center justify-center text-stone-300 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="relative aspect-4/3 w-full rounded-2xl overflow-hidden bg-stone-950 border border-stone-800 flex items-center justify-center">
              <img
                src={getOptimizedPhotoUrl(reviewPhoto.url, 'large')}
                alt={reviewPhoto.coupleName}
                className="w-full h-full object-contain"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (reviewPhoto.url && !target.src.includes('preset=normal')) {
                    target.src = getOptimizedPhotoUrl(reviewPhoto.url, 'normal');
                  }
                }}
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <a
                href={`/pass/${encodeURIComponent(reviewPhoto.inquiryId)}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-xs font-black flex items-center gap-2 shadow-md cursor-pointer"
              >
                <span>ડિજિટલ પાસ જુઓ (View Pass)</span>
                <ExternalLinkIcon className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setReviewPhoto(null)}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold cursor-pointer"
              >
                બંધ કરો (Close)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
