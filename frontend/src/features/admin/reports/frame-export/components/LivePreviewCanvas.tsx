import React, { useRef, useState, useEffect } from 'react';
import {
  loadSafeCanvasImage,
  getOptimizedPhotoUrl,
  getCachedImage,
  drawFramedPhotoOnCanvas
} from '../services/canvasUtils';

interface LivePreviewCanvasProps {
  inquiryId: string;
  photoSrc?: string;
  photoZoom?: number;
  photoOffsetX?: number;
  photoOffsetY?: number;
  photoRotate?: number;
  frameImg: HTMLImageElement | null;
  enableTouchPan?: boolean;
  onPanOffset?: (nextX: number, nextY: number) => void;
}

const clampOffset = (val: number) => Math.max(-300, Math.min(300, Math.round(val)));

export const LivePreviewCanvas: React.FC<LivePreviewCanvasProps> = React.memo(({
  inquiryId,
  photoSrc,
  photoZoom = 1.0,
  photoOffsetX = 0,
  photoOffsetY = 0,
  photoRotate = 0,
  frameImg,
  enableTouchPan = false,
  onPanOffset
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const [inViewport, setInViewport] = useState(false);
  const [coupleImg, setCoupleImg] = useState<HTMLImageElement | null>(null);
  const [loadingImg, setLoadingImg] = useState(false);
  const [localFrameImg, setLocalFrameImg] = useState<HTMLImageElement | null>(frameImg);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    baseOffsetX: number;
    baseOffsetY: number;
  } | null>(null);

  // Lazy load only when entering or approaching scroll viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '280px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (frameImg) {
      setLocalFrameImg(frameImg);
      return;
    }
    loadSafeCanvasImage('/frame_template.webp').then((img) => {
      if (img) setLocalFrameImg(img);
    });
  }, [frameImg]);

  const activeFrame = frameImg || localFrameImg;

  useEffect(() => {
    if (!inViewport) return;

    if (!photoSrc || photoSrc.includes('sample_couple')) {
      setCoupleImg(null);
      setLoadingImg(false);
      return;
    }

    const fullUrl = getOptimizedPhotoUrl(photoSrc, 360, 480);
    const cached = getCachedImage(fullUrl);
    if (cached) {
      setCoupleImg(cached);
      setLoadingImg(false);
      return;
    }

    let isCancelled = false;
    setLoadingImg(true);

    loadSafeCanvasImage(fullUrl, 10000).then((safeImg) => {
      if (isCancelled) return;
      if (safeImg) {
        setCoupleImg(safeImg);
        setLoadingImg(false);
      } else {
        const directImg = new Image();
        directImg.onload = () => {
          if (isCancelled) return;
          setCoupleImg(directImg);
          setLoadingImg(false);
        };
        directImg.onerror = () => {
          if (isCancelled) return;
          setCoupleImg(null);
          setLoadingImg(false);
        };
        directImg.src = fullUrl;
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [inViewport, photoSrc]);

  // 60fps rAF scheduled canvas draw
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      if (canvas.width !== 384) canvas.width = 384;
      if (canvas.height !== 512) canvas.height = 512;

      drawFramedPhotoOnCanvas(ctx, 384, 512, coupleImg, activeFrame, {
        inquiryId,
        photoZoom,
        photoOffsetX,
        photoOffsetY,
        photoRotate,
        isPreview: true,
        placeholderText: !inViewport
          ? 'Scroll to preview'
          : loadingImg
          ? 'Loading photo...'
          : 'Photo Pending'
      });
    });

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    coupleImg,
    activeFrame,
    photoZoom,
    photoOffsetX,
    photoOffsetY,
    photoRotate,
    inquiryId,
    loadingImg,
    inViewport
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onPanOffset) return;
    if (e.pointerType === 'touch' && !enableTouchPan) return;

    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      baseOffsetX: photoOffsetX,
      baseOffsetY: photoOffsetY
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state || !state.active || state.pointerId !== e.pointerId || !onPanOffset) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = rect.width > 0 ? 768 / rect.width : 4;
    const scaleY = rect.height > 0 ? 1024 / rect.height : 4;
    const dx = (e.clientX - state.startClientX) * scaleX;
    const dy = (e.clientY - state.startClientY) * scaleY;
    onPanOffset(clampOffset(state.baseOffsetX + dx), clampOffset(state.baseOffsetY + dy));
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (state && state.pointerId === e.pointerId) {
      dragStateRef.current = null;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      className={`w-[104px] h-[138px] sm:w-[124px] sm:h-[165px] relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 shrink-0 shadow-inner select-none ${
        enableTouchPan
          ? 'touch-none cursor-grab active:cursor-grabbing ring-2 ring-amber-400/70'
          : 'touch-pan-y sm:cursor-grab sm:active:cursor-grabbing'
      }`}
      title={onPanOffset ? 'Drag photo to adjust position' : undefined}
    >
      <canvas ref={canvasRef} className="w-full h-full object-contain block select-none pointer-events-none" />
      {loadingImg && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/35 pointer-events-none">
          <div className="w-5 h-5 border-2 border-white/80 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
});

LivePreviewCanvas.displayName = 'LivePreviewCanvas';
