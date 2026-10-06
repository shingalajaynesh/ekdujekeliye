/* eslint-disable @next/next/no-img-element */
import React, { useState, useMemo } from 'react';
import { PhotoItem } from '../types';

interface GalleryThumbnailsProps {
  photos: PhotoItem[];
  activePhotoId: string | null;
  onSelectPhoto: (index: number) => void;
  onRemovePhoto: (id: string) => void;
}

export function GalleryThumbnails({
  photos,
  activePhotoId,
  onSelectPhoto,
  onRemovePhoto
}: GalleryThumbnailsProps) {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredPhotos = useMemo(() => {
    if (!searchTerm.trim()) return photos;
    const term = searchTerm.toLowerCase().trim();
    return photos.filter((p) => p.name.toLowerCase().includes(term));
  }, [photos, searchTerm]);

  if (photos.length === 0) return null;

  return (
    <div className="w-full bg-white rounded-2xl border border-stone-200/90 shadow-xs p-4 sm:p-5">
      {/* Header with Search and count */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 mb-3.5">
        <div>
          <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
            <span>ફોટો ગેલેરી બેચ (Photo Gallery Strip)</span>
            <span className="text-[11px] font-semibold bg-stone-100 text-stone-700 px-2 py-0.5 rounded-full border border-stone-200">
              {photos.length} ફોટા
            </span>
          </h3>
          <p className="text-xs text-stone-500">
            કોઈપણ ફોટા પર ક્લિક કરી સીધો પ્રીવ્યુ અને એડજસ્ટમેન્ટ કરો
          </p>
        </div>

        {/* Search filter for fast search among 500 photos */}
        <div className="relative w-full sm:w-64">
          <input
            type="text"
            placeholder="Search by name (e.g. IMG_01)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:bg-white focus:outline-rose-700 transition-colors"
          />
          <svg className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 text-xs font-bold"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Thumbnails grid */}
      <div className="max-h-56 overflow-y-auto p-1 grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2.5 rounded-xl border border-stone-100 bg-stone-50/50">
        {filteredPhotos.map((photo) => {
          const originalIndex = photos.findIndex((p) => p.id === photo.id);
          const isActive = photo.id === activePhotoId;

          return (
            <div
              key={photo.id}
              onClick={() => onSelectPhoto(originalIndex)}
              className={`group relative rounded-xl border-2 overflow-hidden cursor-pointer aspect-square bg-stone-200/60 transition-all ${
                isActive
                  ? 'border-rose-700 shadow-sm ring-2 ring-rose-700/20 scale-[1.02]'
                  : 'border-transparent hover:border-stone-300'
              }`}
            >
              <img
                src={photo.previewUrl}
                alt={photo.name}
                className="w-full h-full object-cover"
                loading="lazy"
              />

              {/* Index badge */}
              <div className="absolute top-1 left-1 bg-stone-900/80 backdrop-blur-2xs text-white text-[9px] font-extrabold px-1.5 py-0.2 rounded shadow-2xs">
                #{originalIndex + 1}
              </div>

              {/* Remove button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemovePhoto(photo.id);
                }}
                className="absolute top-1 right-1 w-5 h-5 bg-stone-900/80 hover:bg-rose-700 text-white rounded-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                title="આ ફોટો હટાવો (Delete Photo)"
              >
                ✕
              </button>

              {/* Filename hover overlay */}
              <div className="absolute bottom-0 inset-x-0 bg-stone-900/85 backdrop-blur-2xs text-white p-1 text-[9px] truncate font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                {photo.name}
              </div>
            </div>
          );
        })}
      </div>

      {filteredPhotos.length === 0 && (
        <div className="text-center py-6 text-xs text-stone-400">
          કોઈ મેળ ખાતા ફોટા મળ્યા નથી (No matching photos found)
        </div>
      )}
    </div>
  );
}
