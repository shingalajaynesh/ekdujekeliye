'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { SparklesIcon, ImageIcon, PackageCheckIcon, Trash2Icon, InfoIcon } from '@/components/Icons';
import { FramePreset, PhotoItem, BatchExportProgress, ExportFormat, CutoutMode } from './types';
import {
  DEFAULT_FRAME_PRESETS,
  DEFAULT_ADJUSTMENTS,
  renderPhotoToBlob,
  triggerBlobDownload,
  batchExportToZip
} from './utils/frameEngine';

import { FrameStudioHeader } from './components/FrameStudioHeader';
import { PhotoUploadSection } from './components/PhotoUploadSection';
import { FrameSelectorBar } from './components/FrameSelectorBar';
import { InteractiveCanvasView } from './components/InteractiveCanvasView';
import { AdjustmentPanel } from './components/AdjustmentPanel';
import { GalleryThumbnails } from './components/GalleryThumbnails';
import { BatchExportModal } from './components/BatchExportModal';

export function FrameStudioPage() {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);

  const [framePresets, setFramePresets] = useState<FramePreset[]>(DEFAULT_FRAME_PRESETS);
  const [activeFrame, setActiveFrame] = useState<FramePreset>(DEFAULT_FRAME_PRESETS[0]);

  const [isDownloadingSingle, setIsDownloadingSingle] = useState(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');

  const [batchProgress, setBatchProgress] = useState<BatchExportProgress>({
    isExporting: false,
    current: 0,
    total: 0,
    percent: 0,
    currentFileName: '',
    status: 'idle'
  });

  const abortControllerRef = useRef<AbortController | null>(null);

  const photosRef = useRef<PhotoItem[]>([]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  // Clean up object URLs on component unmount
  useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => {
        try {
          URL.revokeObjectURL(p.previewUrl);
        } catch {
          // ignore cleanup errors
        }
      });
    };
  }, []);

  // Handle adding photos
  const handlePhotosAdded = useCallback((newPhotos: PhotoItem[]) => {
    setPhotos((prev) => {
      const updated = [...prev, ...newPhotos];
      if (prev.length === 0 && newPhotos.length > 0) {
        setActivePhotoIndex(0);
      }
      return updated;
    });
    toast.success(`${newPhotos.length} ફોટા સફળતાપૂર્વક ઉમેરાયા! (${newPhotos.length} photos added)`);
  }, []);

  // Handle clearing all photos
  const handleClearAll = useCallback(() => {
    photos.forEach((p) => {
      try {
        URL.revokeObjectURL(p.previewUrl);
      } catch {
        // ignore
      }
    });
    setPhotos([]);
    setActivePhotoIndex(0);
    toast('બધા ફોટા સાફ કરવામાં આવ્યા (All photos cleared)', {
      icon: <Trash2Icon className="w-4 h-4 text-stone-700" />
    });
  }, [photos]);

  // Handle removing a single photo
  const handleRemovePhoto = useCallback(
    (id: string) => {
      setPhotos((prev) => {
        const itemToRemove = prev.find((p) => p.id === id);
        if (itemToRemove) {
          try {
            URL.revokeObjectURL(itemToRemove.previewUrl);
          } catch {
            // ignore
          }
        }
        const filtered = prev.filter((p) => p.id !== id);
        if (activePhotoIndex >= filtered.length) {
          setActivePhotoIndex(Math.max(0, filtered.length - 1));
        }
        return filtered;
      });
    },
    [activePhotoIndex]
  );

  const activePhoto = photos[activePhotoIndex] || null;

  // Update adjustments for active photo
  const handleUpdateAdjustments = useCallback(
    (newAdjustments: Partial<PhotoItem['adjustments']>) => {
      if (!activePhoto) return;
      setPhotos((prev) => {
        const copy = [...prev];
        const current = copy[activePhotoIndex];
        if (!current) return prev;
        copy[activePhotoIndex] = {
          ...current,
          adjustments: {
            ...current.adjustments,
            ...newAdjustments
          }
        };
        return copy;
      });
    },
    [activePhoto, activePhotoIndex]
  );

  // Reset adjustments for active photo
  const handleResetAdjustments = useCallback(() => {
    handleUpdateAdjustments({ ...DEFAULT_ADJUSTMENTS });
    toast.success('એડજસ્ટમેન્ટ રીસેટ થયું (Reset done)');
  }, [handleUpdateAdjustments]);

  // Apply current active photo adjustments to ALL uploaded photos!
  const handleApplyToAllPhotos = useCallback(() => {
    if (!activePhoto || photos.length <= 1) return;
    const currentAdjustments = { ...activePhoto.adjustments };
    setPhotos((prev) =>
      prev.map((item) => ({
        ...item,
        adjustments: { ...currentAdjustments }
      }))
    );
    toast.success(
      `આ સેટિંગ્સ બધા ${photos.length} ફોટા પર લાગુ થઈ ગઈ! (Applied alignment to all ${photos.length} photos)`,
      { icon: <SparklesIcon className="w-4 h-4 text-amber-500" /> }
    );
  }, [activePhoto, photos.length]);

  // Handle custom frame upload
  const handleCustomFrameUpload = useCallback((customFrame: FramePreset) => {
    setFramePresets((prev) => [customFrame, ...prev]);
    setActiveFrame(customFrame);
    toast.success(`કસ્ટમ ફ્રેમ અપલોડ થઈ: ${customFrame.name}`, {
      icon: <ImageIcon className="w-4 h-4 text-rose-600" />
    });
  }, []);

  // Handle cutout mode toggle
  const handleToggleCutoutMode = useCallback((mode: CutoutMode) => {
    setActiveFrame((prev) => ({
      ...prev,
      cutoutMode: mode
    }));
  }, []);

  // Download single framed photo
  const handleDownloadSingle = async (format: 'png' | 'jpeg') => {
    if (!activePhoto) return;
    try {
      setIsDownloadingSingle(true);
      const blob = await renderPhotoToBlob(activePhoto, activeFrame, format);
      const cleanName = activePhoto.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `framed_${cleanName}.${format === 'jpeg' ? 'jpg' : 'png'}`;
      triggerBlobDownload(blob, filename);
      toast.success(`ફોટો ડાઉનલોડ થયો: ${filename}`);
    } catch (err) {
      console.error('Download error:', err);
      const msg = err instanceof Error ? err.message : 'Unknown error';
      toast.error('ડાઉનલોડ કરવામાં ભૂલ આવી: ' + msg);
    } finally {
      setIsDownloadingSingle(false);
    }
  };

  // Start Batch ZIP Export
  const handleStartBatchExport = async () => {
    if (photos.length === 0) return;

    abortControllerRef.current = new AbortController();

    try {
      setBatchProgress({
        isExporting: true,
        current: 0,
        total: photos.length,
        percent: 0,
        currentFileName: photos[0].name,
        status: 'rendering'
      });

      const zipBlob = await batchExportToZip({
        photos,
        frame: activeFrame,
        format: exportFormat,
        signal: abortControllerRef.current.signal,
        onProgress: (p) => setBatchProgress(p)
      });

      const zipName = `ekdujekeliye_framed_${photos.length}_photos_${Date.now()}.zip`;
      triggerBlobDownload(zipBlob, zipName);
      toast.success(`ઝીપ ફાઇલ તૈયાર થઈ: ${zipName}`, {
        icon: <PackageCheckIcon className="w-4 h-4 text-emerald-600" />
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error';
      if (msg.includes('cancelled')) {
        toast('એક્સપોર્ટ રદ કરવામાં આવ્યો (Export cancelled)', {
          icon: <InfoIcon className="w-4 h-4 text-sky-600" />
        });
      } else {
        console.error('Batch export error:', err);
        toast.error('ઝીપ બનાવવામાં ભૂલ આવી: ' + msg);
      }
      setBatchProgress((prev) => ({ ...prev, isExporting: false, status: 'error' }));
    }
  };

  const handleCancelBatchExport = () => {
    abortControllerRef.current?.abort();
    setBatchProgress((prev) => ({ ...prev, isExporting: false, status: 'cancelled' }));
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-800 flex flex-col font-sans selection:bg-rose-100 selection:text-rose-900">
      {/* Top Brand Header */}
      <FrameStudioHeader />

      {/* Main Studio Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 flex flex-col gap-5 sm:gap-6">
        {/* Step 1: Bulk Photos Upload Dropzone */}
        <section>
          <PhotoUploadSection
            photos={photos}
            onPhotosAdded={handlePhotosAdded}
            onClearAll={handleClearAll}
          />
        </section>

        {/* Step 2: Frame Selection (Official Ek Duje Frames + Custom PNG) */}
        <section>
          <FrameSelectorBar
            presets={framePresets}
            activeFrame={activeFrame}
            onSelectFrame={setActiveFrame}
            onCustomFrameUpload={handleCustomFrameUpload}
            onToggleCutoutMode={handleToggleCutoutMode}
          />
        </section>

        {/* Step 3: Interactive Workspace (Canvas Review + 3-Axis Precision Adjustments) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Left Column: Live Canvas Viewport */}
          <div className="lg:col-span-7 flex flex-col items-center">
            <InteractiveCanvasView
              activePhoto={activePhoto}
              activeFrame={activeFrame}
              photoIndex={activePhotoIndex}
              totalPhotos={photos.length}
              onPrevPhoto={() => setActivePhotoIndex((i) => Math.max(0, i - 1))}
              onNextPhoto={() => setActivePhotoIndex((i) => Math.min(photos.length - 1, i + 1))}
              onUpdateAdjustments={handleUpdateAdjustments}
              onResetAdjustments={handleResetAdjustments}
            />
          </div>

          {/* Right Column: 3-Axis Controls & Actions */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <AdjustmentPanel
              activePhoto={activePhoto}
              totalPhotos={photos.length}
              onUpdateAdjustments={handleUpdateAdjustments}
              onResetAdjustments={handleResetAdjustments}
              onApplyToAllPhotos={handleApplyToAllPhotos}
              onDownloadSingle={handleDownloadSingle}
              onOpenBatchExportModal={() => setIsBatchModalOpen(true)}
              isDownloadingSingle={isDownloadingSingle}
            />
          </div>
        </section>

        {/* Step 4: Photo Gallery Strip (Browse all 500 photos with search filter) */}
        {photos.length > 0 && (
          <section>
            <GalleryThumbnails
              photos={photos}
              activePhotoId={activePhoto?.id || null}
              onSelectPhoto={(idx) => setActivePhotoIndex(idx)}
              onRemovePhoto={handleRemovePhoto}
            />
          </section>
        )}
      </main>

      {/* Batch Export Progress / Options Modal */}
      <BatchExportModal
        isOpen={isBatchModalOpen}
        progress={batchProgress}
        totalPhotos={photos.length}
        format={exportFormat}
        onFormatChange={setExportFormat}
        onStartExport={handleStartBatchExport}
        onCancelExport={handleCancelBatchExport}
        onClose={() => {
          setIsBatchModalOpen(false);
          setBatchProgress((prev) => ({ ...prev, status: 'idle', percent: 0 }));
        }}
      />
    </div>
  );
}
