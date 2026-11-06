'use client';

import React, { useState } from 'react';
import Image from 'next/image';

interface Book3DViewerProps {
  className?: string;
  frontCoverUrl?: string;
  backCoverUrl?: string;
}

export const Book3DViewer: React.FC<Book3DViewerProps> = ({
  className = '',
  frontCoverUrl = '/images/book/front-cover.jpg',
  backCoverUrl = '/images/book/back-cover.jpg'
}) => {
  const [viewMode, setViewMode] = useState<'3d' | 'front' | 'back'>('3d');

  return (
    <div className={`flex flex-col items-center justify-center select-none ${className}`}>
      {/* 3D Scene Container */}
      <div
        className="w-full max-w-[320px] sm:max-w-[360px] h-[450px] sm:h-[500px] flex items-center justify-center"
        style={{ perspective: '1200px' }}
      >
        <div
          className="relative transition-transform duration-700 ease-out"
          style={{
            transformStyle: 'preserve-3d',
            transform:
              viewMode === '3d'
                ? 'rotateY(-24deg) rotateX(6deg) scale(0.96)'
                : viewMode === 'back'
                ? 'rotateY(180deg) scale(1)'
                : 'rotateY(0deg) scale(1)'
          }}
        >
          {/* Surface Shadow */}
          <div
            className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-[85%] h-8 bg-stone-900/25 blur-xl rounded-full pointer-events-none transition-opacity duration-500"
            style={{
              transform: viewMode === '3d' ? 'translateZ(-50px) rotateX(90deg)' : 'translateZ(-20px)'
            }}
          />

          {/* Book Wrapper */}
          <div
            className="relative w-[260px] sm:w-[290px] h-[390px] sm:h-[435px] rounded-r-md rounded-l-xs shadow-2xl transition-all duration-500"
            style={{
              transformStyle: 'preserve-3d'
            }}
          >
            {/* Front Cover Face */}
            <div
              className="absolute inset-0 w-full h-full rounded-r-md rounded-l-xs overflow-hidden bg-stone-900 border border-stone-200/40 shadow-xl"
              style={{
                backfaceVisibility: 'hidden',
                transform: 'translateZ(14px)'
              }}
            >
              <Image
                src={frontCoverUrl}
                alt="એક દૂજે કે લિયે - પુસ્તક મુખપૃષ્ઠ"
                fill
                priority
                sizes="(max-width: 640px) 290px, 320px"
                className="object-cover object-center"
              />
              {/* Subtle Luxury Gloss Reflection Line */}
              <div
                className="absolute inset-0 pointer-events-none opacity-30 mix-blend-overlay"
                style={{
                  background: 'linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.7) 48%, transparent 54%)'
                }}
              />
              {/* Book Spine Crease Shadow (Left edge) */}
              <div className="absolute top-0 bottom-0 left-0 w-4 bg-gradient-to-r from-black/40 via-black/10 to-transparent pointer-events-none" />
            </div>

            {/* Back Cover Face */}
            <div
              className="absolute inset-0 w-full h-full rounded-l-md rounded-r-xs overflow-hidden bg-stone-900 border border-stone-200/40 shadow-xl"
              style={{
                backfaceVisibility: 'hidden',
                transform: 'rotateY(180deg) translateZ(14px)'
              }}
            >
              <Image
                src={backCoverUrl}
                alt="એક દૂજે કે લિયે - પુસ્તક પાછળનું પૃષ્ઠ"
                fill
                sizes="(max-width: 640px) 290px, 320px"
                className="object-cover object-center"
              />
              {/* Book Spine Crease Shadow (Right edge in back view) */}
              <div className="absolute top-0 bottom-0 right-0 w-4 bg-gradient-to-l from-black/40 via-black/10 to-transparent pointer-events-none" />
            </div>

            {/* Book Spine (Left Face) */}
            <div
              className="absolute top-0 bottom-0 left-0 w-[28px] -translate-x-[14px] bg-[#1d4c78] border-y border-stone-400 flex items-center justify-center text-white text-[10px] font-bold tracking-widest shadow-inner overflow-hidden"
              style={{
                transform: 'rotateY(-90deg) translateZ(0px)',
                backfaceVisibility: 'hidden'
              }}
            >
              <span
                className="rotate-90 whitespace-nowrap text-white font-extrabold text-[11px] tracking-wide"
                style={{ writingMode: 'vertical-rl' }}
              >
                એક દૂજે કે લિયે
              </span>
            </div>

            {/* Book Page Edges (Right Face) */}
            <div
              className="absolute top-1 bottom-1 right-0 w-[24px] translate-x-[12px] bg-[#f7f5ed] border-y border-stone-300 shadow-inner flex flex-col justify-around py-1"
              style={{
                transform: 'rotateY(90deg) translateZ(0px)',
                backgroundImage: 'repeating-linear-gradient(to bottom, #eae6db 0px, #eae6db 1px, #fbf9f4 1px, #fbf9f4 3px)'
              }}
            />
          </div>
        </div>
      </div>

      {/* Interactive Angle Switcher Controls */}
      <div className="flex items-center gap-1.5 p-1 bg-white border border-stone-200/90 rounded-full shadow-xs mt-2">
        <button
          type="button"
          onClick={() => setViewMode('3d')}
          className={`px-3 py-1 text-xs font-semibold rounded-full transition-all cursor-pointer ${
            viewMode === '3d'
              ? 'bg-rose-700 text-white shadow-xs'
              : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
          }`}
        >
          3D દ્રશ્ય
        </button>
        <button
          type="button"
          onClick={() => setViewMode('front')}
          className={`px-3 py-1 text-xs font-semibold rounded-full transition-all cursor-pointer ${
            viewMode === 'front'
              ? 'bg-rose-700 text-white shadow-xs'
              : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
          }`}
        >
          મુખપૃષ્ઠ (Front)
        </button>
        <button
          type="button"
          onClick={() => setViewMode('back')}
          className={`px-3 py-1 text-xs font-semibold rounded-full transition-all cursor-pointer ${
            viewMode === 'back'
              ? 'bg-rose-700 text-white shadow-xs'
              : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
          }`}
        >
          પાછળનું પૃષ્ઠ (Blurb)
        </button>
      </div>
    </div>
  );
};

