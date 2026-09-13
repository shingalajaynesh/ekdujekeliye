'use client';

import React from 'react';
import { SearchIcon } from '../../../components/Icons';
import { GALLERY_IMAGES } from '../constants';

interface GallerySectionProps {
  selectedGalleryIdx: number | null;
  setSelectedGalleryIdx: (idx: number | null | ((prev: number | null) => number | null)) => void;
  touchStartX: React.MutableRefObject<number | null>;
  touchEndX: React.MutableRefObject<number | null>;
}

export function GallerySection({
  selectedGalleryIdx,
  setSelectedGalleryIdx,
  touchStartX,
  touchEndX
}: GallerySectionProps) {
  return (
    <section id="gallery" className="relative z-10 py-20 px-6 lg:px-12 bg-stone-50 border-y border-stone-200">
      <div className="max-w-7xl mx-auto space-y-12">

        <div className="text-center space-y-3 max-w-xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold uppercase tracking-widest">
            Moments &amp; Atmosphere
          </div>
          <h2 className="text-3xl md:text-4xl font-extrabold text-stone-900 tracking-tight">
            સેમિનારની અમૂલ્ય ક્ષણો
          </h2>
          <p className="text-stone-600 text-sm font-medium">
            Real glimpses from our previous Ek Duje Ke Liye couple seminars by Manish Vaghasiya.
          </p>
        </div>

        {/* 8-Image Grid (4x2 on desktop, 2x4 on mobile) */}
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
          {GALLERY_IMAGES.map((src, idx) => (
            <div
              key={idx}
              onClick={() => setSelectedGalleryIdx(idx)}
              className="aspect-[4/3] rounded-2xl overflow-hidden border border-stone-200 hover:border-rose-500 transition-all duration-300 group bg-stone-100 shadow-sm hover:shadow-xl cursor-pointer relative"
            >
              <img
                src={src}
                alt={`Seminar Moment ${idx + 1}`}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
              />
              <div className="absolute inset-0 bg-stone-900/0 group-hover:bg-stone-900/25 transition-all duration-300 flex items-center justify-center">
                <span className="opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-2 group-hover:translate-y-0 bg-white/95 text-stone-900 text-xs font-bold px-3.5 py-1.5 rounded-xl shadow-lg backdrop-blur-xs flex items-center gap-1.5">
                  <SearchIcon className="w-3.5 h-3.5 text-stone-800" />
                  <span>View Photo</span>
                </span>
              </div>
            </div>
          ))}
        </div>

      </div>

      {/* Fullscreen Lightbox Modal with Touch Swipe & Keyboard Navigation */}
      {selectedGalleryIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-between p-4 md:p-6 select-none animate-fade-in"
          onClick={() => setSelectedGalleryIdx(null)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
            touchEndX.current = null;
          }}
          onTouchMove={(e) => {
            touchEndX.current = e.touches[0].clientX;
          }}
          onTouchEnd={() => {
            if (!touchStartX.current || !touchEndX.current) return;
            const diffX = touchStartX.current - touchEndX.current;
            if (diffX > 40) {
              // Swiped Left -> Next Photo
              setSelectedGalleryIdx((prev) => (prev !== null ? (prev + 1) % GALLERY_IMAGES.length : null));
            } else if (diffX < -40) {
              // Swiped Right -> Prev Photo
              setSelectedGalleryIdx((prev) => (prev !== null ? (prev - 1 + GALLERY_IMAGES.length) % GALLERY_IMAGES.length : null));
            }
            touchStartX.current = null;
            touchEndX.current = null;
          }}
        >
          {/* Top Bar: Counter & Close */}
          <div
            className="w-full max-w-5xl flex items-center justify-between z-20 py-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3.5 py-1.5 rounded-full bg-white/10 text-white text-xs font-bold backdrop-blur-md">
              Photo {selectedGalleryIdx + 1} of {GALLERY_IMAGES.length}
            </div>
            <button
              onClick={() => setSelectedGalleryIdx(null)}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center text-sm font-bold transition-all cursor-pointer shadow-md"
              aria-label="Close Photo Lightbox"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {/* Middle: Prev Arrow, Image, Next Arrow */}
          <div
            className="relative w-full max-w-5xl flex-1 flex items-center justify-center my-2"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Prev Arrow */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSelectedGalleryIdx((selectedGalleryIdx - 1 + GALLERY_IMAGES.length) % GALLERY_IMAGES.length);
              }}
              className="absolute left-2 md:left-4 z-20 w-11 h-11 md:w-14 md:h-14 rounded-full bg-white/15 hover:bg-white/30 active:scale-90 text-white flex items-center justify-center text-2xl md:text-3xl font-bold transition-all cursor-pointer backdrop-blur-sm shadow-xl"
              aria-label="Previous Photo"
            >
              ‹
            </button>

            {/* Main Photo Container */}
            <div className="relative max-w-full max-h-[70vh] md:max-h-[76vh] flex items-center justify-center">
              <img
                key={selectedGalleryIdx}
                src={GALLERY_IMAGES[selectedGalleryIdx]}
                alt={`Ek Duje Ke Liye Seminar Moment ${selectedGalleryIdx + 1}`}
                decoding="async"
                className="max-w-full max-h-[70vh] md:max-h-[76vh] object-contain rounded-2xl shadow-2xl border border-white/10 transition-all duration-200"
              />
            </div>

            {/* Next Arrow */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSelectedGalleryIdx((selectedGalleryIdx + 1) % GALLERY_IMAGES.length);
              }}
              className="absolute right-2 md:right-4 z-20 w-11 h-11 md:w-14 md:h-14 rounded-full bg-white/15 hover:bg-white/30 active:scale-90 text-white flex items-center justify-center text-2xl md:text-3xl font-bold transition-all cursor-pointer backdrop-blur-sm shadow-xl"
              aria-label="Next Photo"
            >
              ›
            </button>
          </div>

          {/* Bottom Bar: Thumbnail Indicators */}
          <div
            className="w-full max-w-2xl flex items-center justify-center gap-2 py-2 overflow-x-auto no-scrollbar z-20"
            onClick={(e) => e.stopPropagation()}
          >
            {GALLERY_IMAGES.map((src, i) => (
              <button
                key={i}
                onClick={() => setSelectedGalleryIdx(i)}
                className={`relative w-10 h-7 md:w-12 md:h-9 rounded-lg overflow-hidden border-2 transition-all cursor-pointer flex-shrink-0 ${
                  selectedGalleryIdx === i
                    ? 'border-rose-500 scale-110 shadow-lg ring-2 ring-rose-400/40'
                    : 'border-white/20 opacity-50 hover:opacity-100'
                }`}
              >
                <img src={src} alt={`Thumbnail ${i + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
