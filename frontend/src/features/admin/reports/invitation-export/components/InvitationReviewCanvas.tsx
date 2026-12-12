'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  drawInvitationFrameSync,
  LoadedInvitationAssets,
  preloadInvitationAssets
} from '../../../../invitation/utils/invitationCanvas';
import { SubmissionData } from '../../../../invitation/types';

interface InvitationReviewCanvasProps {
  submissionData: SubmissionData;
  photoZoom: number;
  photoOffsetX: number;
  photoOffsetY: number;
  photoRotate: number;
  enableTouchPan?: boolean;
  onPanOffset?: (nextX: number, nextY: number) => void;
  onPanEnd?: () => void;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

const clampOffset = (val: number) => Math.max(-300, Math.min(300, Math.round(val)));

export const InvitationReviewCanvas: React.FC<InvitationReviewCanvasProps> = React.memo(({
  submissionData,
  photoZoom,
  photoOffsetX,
  photoOffsetY,
  photoRotate,
  enableTouchPan = true,
  onPanOffset,
  onPanEnd,
  onCanvasReady
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetsRef = useRef<{ key: string; assets: LoadedInvitationAssets } | null>(null);
  const submissionRef = useRef<SubmissionData>(submissionData);
  const rafRef = useRef<number | null>(null);

  const [inViewport, setInViewport] = useState(false);
  const [assetsReadyKey, setAssetsReadyKey] = useState('');
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [assetError, setAssetError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  submissionRef.current = submissionData;

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    baseOffsetX: number;
    baseOffsetY: number;
  } | null>(null);

  const setMergedCanvasRef = (node: HTMLCanvasElement | null) => {
    canvasRef.current = node;
    onCanvasReady?.(node);
  };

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

  const templateKey =
    submissionData.program?.cardTemplateUrl ||
    submissionData.program?.cardTemplate ||
    submissionData.cardTemplateUrl ||
    submissionData.cardTemplate ||
    '';
  const currentAssetKey = `${submissionData.inquiryId}|${templateKey}|${submissionData.couplePhoto || ''}`;

  useEffect(() => {
    if (!inViewport) return;
    if (assetsRef.current?.key === currentAssetKey && retryTick === 0) {
      setAssetsReadyKey(currentAssetKey);
      setAssetError(false);
      return;
    }

    let cancelled = false;
    setLoadingAssets(true);
    setAssetError(false);
    preloadInvitationAssets(submissionRef.current)
      .then((assets) => {
        if (cancelled) return;
        if (assets) {
          assetsRef.current = { key: currentAssetKey, assets };
          setAssetsReadyKey(currentAssetKey);
        } else {
          setAssetError(true);
        }
      })
      .catch(() => {
        if (!cancelled) setAssetError(true);
      })
      .finally(() => {
        if (!cancelled) setLoadingAssets(false);
      });

    return () => {
      cancelled = true;
    };
  }, [inViewport, currentAssetKey, retryTick]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const loaded = assetsRef.current;
    if (!canvas || !loaded || loaded.key !== currentAssetKey) return;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      drawInvitationFrameSync(
        canvas,
        submissionData,
        loaded.assets,
        photoZoom,
        photoOffsetY,
        photoOffsetX,
        photoRotate
      );
    });

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    assetsReadyKey,
    currentAssetKey,
    submissionData,
    photoZoom,
    photoOffsetX,
    photoOffsetY,
    photoRotate
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onPanOffset) return;
    if (e.pointerType === 'touch' && !enableTouchPan) return;

    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      baseOffsetX: photoOffsetX,
      baseOffsetY: photoOffsetY
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st || !st.active || st.pointerId !== e.pointerId || !onPanOffset) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = rect.width > 0 ? 576 / rect.width : 3.5;
    const scaleY = rect.height > 0 ? 1024 / rect.height : 3.5;
    const dx = (e.clientX - st.startClientX) * scaleX;
    const dy = (e.clientY - st.startClientY) * scaleY;
    onPanOffset(clampOffset(st.baseOffsetX + dx), clampOffset(st.baseOffsetY + dy));
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (st && st.pointerId === e.pointerId) {
      dragRef.current = null;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}
      onPanEnd?.();
    }
  };

  const isMissingPhoto = !submissionData.couplePhoto || submissionData.couplePhoto.includes('sample_couple');

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      className={`w-[176px] h-[312px] sm:w-[168px] sm:h-[298px] lg:w-[180px] lg:h-[320px] relative rounded-2xl overflow-hidden border bg-white shrink-0 shadow-md select-none transition-shadow ${
        enableTouchPan
          ? 'touch-none border-indigo-400 ring-2 ring-indigo-500/35 cursor-grab active:cursor-grabbing'
          : 'touch-pan-y border-slate-300 md:cursor-grab md:active:cursor-grabbing'
      }`}
      title="Swipe or drag directly on preview photo to adjust inside invitation card"
    >
      <canvas
        ref={setMergedCanvasRef}
        className="w-full h-full object-contain block select-none pointer-events-none"
      />
      {(loadingAssets || (assetsReadyKey !== currentAssetKey && !assetError)) && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/45 pointer-events-none">
          <div className="w-5 h-5 border-2 border-white/90 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      {assetError && !loadingAssets && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setRetryTick((n) => n + 1);
          }}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-slate-900/75 text-white text-[11px] font-bold cursor-pointer p-2 text-center"
        >
          <span>Preview failed</span>
          <span className="px-2 py-0.5 rounded bg-white text-slate-900 text-[10px]">Tap to retry</span>
        </button>
      )}
      {isMissingPhoto && (
        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-rose-600/95 text-white text-[9px] font-extrabold rounded-md whitespace-nowrap pointer-events-none shadow-xs">
          Missing Photo
        </span>
      )}
    </div>
  );
});

InvitationReviewCanvas.displayName = 'InvitationReviewCanvas';
