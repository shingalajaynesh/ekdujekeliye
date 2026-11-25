import React, { useRef, useEffect, useState, useCallback } from 'react';
import { PhotoItem, FramePreset } from '../types';
import { drawFramedPhotoToCanvas, loadHtmlImage } from '../utils/frameEngine';

interface InteractiveCanvasViewProps {
  activePhoto: PhotoItem | null;
  activeFrame: FramePreset;
  photoIndex: number;
  totalPhotos: number;
  onPrevPhoto: () => void;
  onNextPhoto: () => void;
  onUpdateAdjustments: (adjustments: Partial<PhotoItem['adjustments']>) => void;
  onResetAdjustments: () => void;
}

export function InteractiveCanvasView({
  activePhoto,
  activeFrame,
  photoIndex,
  totalPhotos,
  onPrevPhoto,
  onNextPhoto,
  onUpdateAdjustments,
  onResetAdjustments
}: InteractiveCanvasViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; initialOffsetX: number; initialOffsetY: number } | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState<boolean>(false);

  // Render canvas whenever active photo, active frame, or adjustments change
  const renderCanvas = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !activePhoto) return;

    try {
      setIsRendering(true);
      setRenderError(null);

      const [photoImg, frameImg] = await Promise.all([
        loadHtmlImage(activePhoto.previewUrl),
        loadHtmlImage(activeFrame.url)
      ]);

      drawFramedPhotoToCanvas({
        canvas,
        photoImg,
        frameImg,
        adjustments: activePhoto.adjustments,
        cutoutMode: activeFrame.cutoutMode,
        backgroundColor: '#FFFFFF'
      });
    } catch (err) {
      console.error('Canvas render error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to render frame preview';
      setRenderError(msg);
    } finally {
      setIsRendering(false);
    }
  }, [activePhoto, activeFrame]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Pointer drag events for Left / Right / Up / Down pan
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activePhoto || !canvasRef.current) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      initialOffsetX: activePhoto.adjustments.offsetX,
      initialOffsetY: activePhoto.adjustments.offsetY
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDragging || !dragStartRef.current || !activePhoto || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const scaleRatio = canvasRef.current.width / (rect.width || 1);

    const deltaX = (e.clientX - dragStartRef.current.x) * scaleRatio;
    const deltaY = (e.clientY - dragStartRef.current.y) * scaleRatio;

    onUpdateAdjustments({
      offsetX: Math.round(dragStartRef.current.initialOffsetX + deltaX),
      offsetY: Math.round(dragStartRef.current.initialOffsetY + deltaY)
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDragging) {
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setIsDragging(false);
      dragStartRef.current = null;
    }
  };

  // Mouse wheel for Zoom In / Zoom Out
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!activePhoto) return;
    e.preventDefault();
    const currentZoom = activePhoto.adjustments.zoom;
    const zoomStep = 0.08;
    const nextZoom = e.deltaY < 0 ? currentZoom + zoomStep : currentZoom - zoomStep;
    const clamped = Math.max(0.2, Math.min(3.5, parseFloat(nextZoom.toFixed(2))));
    onUpdateAdjustments({ zoom: clamped });
  };

  // Keyboard navigation for previous/next photos
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') {
        onPrevPhoto();
      } else if (e.key === 'ArrowRight') {
        onNextPhoto();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onPrevPhoto, onNextPhoto]);

  if (!activePhoto) {
    return (
      <div className="w-full aspect-[9/16] max-h-[640px] bg-stone-100 rounded-2xl border-2 border-dashed border-stone-300 flex flex-col items-center justify-center p-6 text-center text-stone-500">
        <div className="w-16 h-16 rounded-2xl bg-white shadow-xs border border-stone-200 flex items-center justify-center mb-3 text-stone-400">
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
        <h4 className="font-bold text-stone-800 text-sm mb-1">લાઇવ રિવ્યુ માટે કોઈ ફોટો સિલેક્ટ નથી</h4>
        <p className="text-xs text-stone-400 max-w-xs">
          ઉપરથી ફોટા અપલોડ કરો અને લાઇવ પ્રીવ્યુ અને પોઝિશનિંગ માટે અહીં જુઓ.
        </p>
      </div>
    );
  }

  const { zoom, offsetX, offsetY, rotation } = activePhoto.adjustments;

  return (
    <div className="w-full bg-white rounded-2xl border border-stone-200/90 shadow-xs p-4 sm:p-5 flex flex-col items-center">
      {/* Top bar with photo index & navigation */}
      <div className="w-full flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 text-xs font-extrabold bg-stone-900 text-white rounded-lg shadow-2xs">
            #{photoIndex + 1}
          </span>
          <span className="text-xs font-semibold text-stone-600">
            {photoIndex + 1} / {totalPhotos} ફોટો
          </span>
          <span className="text-xs text-stone-400 truncate max-w-[140px] sm:max-w-[200px]" title={activePhoto.name}>
            • {activePhoto.name}
          </span>
        </div>

        {/* Navigation arrows */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrevPhoto}
            disabled={photoIndex === 0}
            className="p-1.5 rounded-lg border border-stone-200 hover:bg-stone-100 disabled:opacity-30 disabled:pointer-events-none text-stone-700 transition-colors"
            title="અગાઉનો ફોટો (Previous Photo - Left Arrow)"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onNextPhoto}
            disabled={photoIndex === totalPhotos - 1}
            className="p-1.5 rounded-lg border border-stone-200 hover:bg-stone-100 disabled:opacity-30 disabled:pointer-events-none text-stone-700 transition-colors"
            title="આગળનો ફોટો (Next Photo - Right Arrow)"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Main Canvas Viewport with aspect ratio container */}
      <div
        ref={containerRef}
        style={{ aspectRatio: `${activeFrame.width || 768} / ${activeFrame.height || 1024}` }}
        className="relative w-full max-w-[440px] max-h-[680px] bg-stone-100 rounded-xl overflow-hidden border border-stone-300 shadow-md flex items-center justify-center select-none"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className={`w-full h-full object-contain ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{ touchAction: 'none' }}
        />

        {/* Direct on-canvas floating HUD */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 bg-stone-900/80 backdrop-blur-md text-white px-2.5 py-1 rounded-lg text-[10px] font-semibold shadow-md pointer-events-none">
          <span>Zoom: {Math.round(zoom * 100)}%</span>
          <span>•</span>
          <span>X: {offsetX}</span>
          <span>•</span>
          <span>Y: {offsetY}</span>
          {rotation !== 0 && (
            <>
              <span>•</span>
              <span>{rotation}°</span>
            </>
          )}
        </div>

        {/* Canvas overlay quick action controls */}
        <div className="absolute bottom-2.5 right-2.5 flex flex-col gap-1.5 bg-white/95 backdrop-blur-md p-1 rounded-xl shadow-lg border border-stone-200/80">
          <button
            type="button"
            onClick={() => onUpdateAdjustments({ zoom: Math.min(3.5, parseFloat((zoom + 0.1).toFixed(2))) })}
            className="w-7 h-7 flex items-center justify-center text-stone-700 hover:text-rose-700 hover:bg-stone-100 rounded-lg transition-colors font-bold text-sm"
            title="Zoom In (+)"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => onUpdateAdjustments({ zoom: Math.max(0.2, parseFloat((zoom - 0.1).toFixed(2))) })}
            className="w-7 h-7 flex items-center justify-center text-stone-700 hover:text-rose-700 hover:bg-stone-100 rounded-lg transition-colors font-bold text-sm"
            title="Zoom Out (-)"
          >
            -
          </button>
          <button
            type="button"
            onClick={() => onUpdateAdjustments({ rotation: (rotation + 90) % 360 })}
            className="w-7 h-7 flex items-center justify-center text-stone-700 hover:text-rose-700 hover:bg-stone-100 rounded-lg transition-colors"
            title="Rotate 90°"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onResetAdjustments}
            className="w-7 h-7 flex items-center justify-center text-stone-700 hover:text-rose-700 hover:bg-stone-100 rounded-lg transition-colors"
            title="Reset to Center"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a5 5 0 015 5v2m0 0l-3-3m3 3l3-3" />
            </svg>
          </button>
        </div>

        {/* Drag Hint */}
        <div className="absolute bottom-2.5 left-2.5 bg-stone-900/75 backdrop-blur-xs text-white/90 px-2 py-0.5 rounded text-[10px] pointer-events-none flex items-center gap-1">
          <svg className="w-3 h-3 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 11.5V14m0-2.5v-6a1.5 1.5 0 113 0m-3 6a1.5 1.5 0 00-3 0v2a7.5 7.5 0 0015 0v-5a1.5 1.5 0 00-3 0m-6-3V11m0-5.5v-1a1.5 1.5 0 013 0v1m0 0V11m0-5.5a1.5 1.5 0 013 0v3m0 0V11" />
          </svg>
          <span>ડ્રેગ કરીને ખસેડો • સ્ક્રોલથી ઝૂમ કરો</span>
        </div>

        {/* Loading Spinner */}
        {isRendering && (
          <div className="absolute inset-0 bg-white/40 backdrop-blur-2xs flex items-center justify-center pointer-events-none">
            <div className="w-8 h-8 border-3 border-rose-700 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {/* Error message */}
        {renderError && (
          <div className="absolute inset-0 bg-rose-50/90 p-4 flex flex-col items-center justify-center text-center text-rose-700">
            <span className="font-bold text-xs">પ્રીવ્યુ એરર:</span>
            <span className="text-[11px] mt-1">{renderError}</span>
          </div>
        )}
      </div>

      {/* Footer info */}
      <div className="mt-3 flex items-center justify-between w-full text-[11px] text-stone-500 font-medium">
        <span>કદ: {activeFrame.width}×{activeFrame.height} HD</span>
        <span>કીબોર્ડ: &larr; &rarr; એરો કી દ્વારા ફોટો બદલો</span>
      </div>
    </div>
  );
}
