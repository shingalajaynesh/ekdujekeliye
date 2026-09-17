'use client';

import React from 'react';
import Link from 'next/link';
import { useCoupleGallery } from './hooks/useCoupleGallery';
import { GalleryHeaderBanner } from './components/GalleryHeaderBanner';
import { GalleryCoupleCard } from './components/GalleryCoupleCard';
import { GalleryAccessCard } from './components/GalleryAccessCard';
import { InstagramCelebrationCard } from './components/InstagramCelebrationCard';
import { FeedbackPromptCard } from './components/FeedbackPromptCard';
import { AlertTriangleIcon } from '@/components/Icons';

export function CoupleGalleryPage() {
  const {
    inquiryId,
    loading,
    error,
    targetUrl,
    eventName,
    eventDate,
    eventVenue,
    coupleName,
    couplePhoto,
    groupCode,
    copied,
    handleCopyCode,
    handleShareAlbum
  } = useCoupleGallery();

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#FFFDF9] via-[#FAF6F0] to-[#F5EFEB] flex flex-col items-center justify-center p-4 text-stone-900">
        <div className="w-10 h-10 border-4 border-rose-600 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-stone-700">Loading your Digital Memories...</p>
      </div>
    );
  }

  if (error && !coupleName && !targetUrl) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#FFFDF9] via-[#FAF6F0] to-[#F5EFEB] flex flex-col items-center justify-center p-4 text-stone-900">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-xl">
          <div className="w-14 h-14 bg-rose-50 text-rose-600 border border-rose-200 rounded-2xl flex items-center justify-center mx-auto">
            <AlertTriangleIcon className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-stone-900 tracking-tight">Memories Not Available</h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            {error || 'The requested digital memories could not be loaded for this registration ID.'}
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-block px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-rose-600/20"
            >
              Return to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFDF9] via-[#FAF6F0] to-[#F5EFEB] text-stone-900 py-8 px-4 sm:px-6 flex flex-col items-center justify-center select-none">
      <div className="w-full max-w-xl bg-white text-stone-900 rounded-3xl shadow-2xl overflow-hidden border border-rose-100/80 flex flex-col transition-all">
        <GalleryHeaderBanner />

        <div className="p-6 sm:p-8 space-y-6">
          <GalleryCoupleCard
            couplePhoto={couplePhoto}
            inquiryId={inquiryId}
            coupleName={coupleName}
            eventName={eventName}
            eventDate={eventDate}
            eventVenue={eventVenue}
          />

          <GalleryAccessCard
            targetUrl={targetUrl}
            groupCode={groupCode}
            copied={copied}
            handleCopyCode={handleCopyCode}
            handleShareAlbum={handleShareAlbum}
          />

          <InstagramCelebrationCard />

          <FeedbackPromptCard inquiryId={inquiryId} />

          {/* Footer Signature */}
          <div className="pt-2 text-center text-[10px] text-stone-400 space-y-1">
            <p>
              Inquiry: <span className="font-mono font-bold text-stone-600">{inquiryId}</span> &bull; Ek Duje Ke Liye
            </p>
            <p className="text-[10px] text-stone-500">
              Couple Relationship Seminar &bull; Counselor Mr. Manish Vaghasiya
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
