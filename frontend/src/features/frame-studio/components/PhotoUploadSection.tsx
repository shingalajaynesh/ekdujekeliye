import React, { useRef, useState, useCallback } from 'react';
import { PhotoItem } from '../types';
import { DEFAULT_ADJUSTMENTS, formatBytes } from '../utils/frameEngine';

interface PhotoUploadSectionProps {
  photos: PhotoItem[];
  onPhotosAdded: (newPhotos: PhotoItem[]) => void;
  onClearAll: () => void;
  isLoading?: boolean;
}

export function PhotoUploadSection({
  photos,
  onPhotosAdded,
  onClearAll,
  isLoading = false
}: PhotoUploadSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [readingProgress, setReadingProgress] = useState<{ reading: boolean; count: number; total: number }>({
    reading: false,
    count: 0,
    total: 0
  });

  const processFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) return;

      setReadingProgress({ reading: true, count: 0, total: files.length });

      const newItems: PhotoItem[] = [];
      const batchSize = 25;

      for (let i = 0; i < files.length; i += batchSize) {
        const chunk = files.slice(i, i + batchSize);
        for (const file of chunk) {
          const previewUrl = URL.createObjectURL(file);
          newItems.push({
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}_${file.name}`,
            file,
            name: file.name,
            size: file.size,
            sizeFormatted: formatBytes(file.size),
            previewUrl,
            adjustments: { ...DEFAULT_ADJUSTMENTS }
          });
        }
        setReadingProgress({ reading: true, count: Math.min(i + batchSize, files.length), total: files.length });
        await new Promise((r) => setTimeout(r, 8)); // UI breather
      }

      setReadingProgress({ reading: false, count: 0, total: 0 });
      onPhotosAdded(newItems);
    },
    [onPhotosAdded]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
      // Reset input value so same files can be re-selected if desired
      e.target.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  const totalBytes = photos.reduce((acc, p) => acc + p.size, 0);

  return (
    <div className="w-full bg-white rounded-2xl border border-stone-200/90 shadow-xs p-4 sm:p-5">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/jpg,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />

      {photos.length === 0 ? (
        // Empty Dropzone
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-xl p-8 sm:p-10 text-center cursor-pointer transition-all ${
            isDragOver
              ? 'border-rose-500 bg-rose-50/50 scale-[0.99]'
              : 'border-stone-300 hover:border-rose-400 hover:bg-stone-50/60'
          }`}
        >
          <div className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center border border-rose-200/60 shadow-xs">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>

          <h2 className="text-base sm:text-lg font-bold text-stone-900 mb-1">
            બલ્ક ફોટા અપલોડ કરો (Bulk Upload Photos)
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto mb-4 font-normal">
            Drag & drop up to <strong className="text-stone-700">500 photos</strong> at once, or click to browse files.
            All processing is client-side in your browser.
          </p>

          <button
            type="button"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-all"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            <span>ફોટા પસંદ કરો (Select Photos)</span>
          </button>

          <div className="mt-4 flex items-center justify-center gap-4 text-[11px] text-stone-500 font-medium">
            <span>✓ JPG, PNG, WEBP સપોર્ટ</span>
            <span>✓ ૧ થી ૫૦૦ ફોટો એકસાથે</span>
            <span>✓ ડેટાબેઝ સેવિંગ વગર પ્રાઈવેટ</span>
          </div>
        </div>
      ) : (
        // Loaded Summary & Quick Actions
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200/70 text-rose-700 flex items-center justify-center font-extrabold text-sm shadow-2xs">
              {photos.length}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-stone-900 text-sm sm:text-base">
                  {photos.length} ફોટા લોડ થયા (Photos Loaded)
                </h3>
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-stone-100 text-stone-600 rounded-md border border-stone-200">
                  {formatBytes(totalBytes)}
                </span>
              </div>
              <p className="text-xs text-stone-500">
                બધા ફોટા બ્રાઉઝર મેમરીમાં રેડી છે • Ready for framing & export
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading || readingProgress.reading}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs rounded-xl border border-stone-200 transition-colors"
            >
              <svg className="w-3.5 h-3.5 text-stone-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <span>વધુ ઉમેરો (Add More)</span>
            </button>

            <button
              type="button"
              onClick={onClearAll}
              disabled={isLoading || readingProgress.reading}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-stone-50 hover:bg-rose-50 text-stone-600 hover:text-rose-700 font-semibold text-xs rounded-xl border border-stone-200 hover:border-rose-200 transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              <span>બધા સાફ કરો (Clear All)</span>
            </button>
          </div>
        </div>
      )}

      {/* Reading Progress Indicator for Large Batches */}
      {readingProgress.reading && (
        <div className="mt-3 p-3 bg-stone-50 rounded-xl border border-stone-200">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-700 mb-1.5">
            <span>ફોટા લોડ થઈ રહ્યા છે... (Reading photos)</span>
            <span>
              {readingProgress.count} / {readingProgress.total}
            </span>
          </div>
          <div className="w-full h-1.5 bg-stone-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-rose-600 transition-all duration-150"
              style={{
                width: `${Math.round((readingProgress.count / (readingProgress.total || 1)) * 100)}%`
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
