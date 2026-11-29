'use client';

import React, { useRef, useState } from 'react';
import { SubmissionData } from '../types';
import { MoveIcon, SparklesIcon } from '../../../components/Icons';
import { API_BASE_URL } from '../../../config';
import { safeLocalStorage, safeSessionStorage } from '../../../utils/safeStorage';

interface InvitationCardPreviewProps {
  setCanvasRef: (node: HTMLCanvasElement | null) => void;
  hasAdjusted: boolean;
  canvasPainted: boolean;
  touchDragEnabled: boolean;
  setTouchDragEnabled: (v: boolean) => void;
  submission: SubmissionData;
  coupleDisplayName: string;
  userZoom?: number;
  setUserZoom?: (v: number) => void;
  userOffsetX?: number;
  setUserOffsetX?: (v: number) => void;
  userOffsetY?: number;
  setUserOffsetY?: (v: number) => void;
  setHasAdjusted?: (v: boolean) => void;
}

export function InvitationCardPreview({
  setCanvasRef,
  hasAdjusted,
  canvasPainted,
  touchDragEnabled,
  setTouchDragEnabled,
  submission,
  coupleDisplayName,
  userZoom = 1.0,
  setUserZoom,
  userOffsetX = 0,
  setUserOffsetX,
  userOffsetY = 0,
  setUserOffsetY,
  setHasAdjusted
}: InvitationCardPreviewProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [isDraggingUI, setIsDraggingUI] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{
    active: boolean;
    pointerId: number | null;
    x: number;
    y: number;
    initialX: number;
    initialY: number;
    pinchDist: number | null;
    pinchZoom: number;
  }>({
    active: false,
    pointerId: null,
    x: 0,
    y: 0,
    initialX: 0,
    initialY: 0,
    pinchDist: null,
    pinchZoom: 1.0
  });

  const getScaleFactor = () => {
    const w = containerRef.current?.getBoundingClientRect().width || 320;
    return 576 / Math.max(120, w);
  };

  // Mouse drag works immediately at 60fps; Touch drag activates only when Touch Move Mode is ON so mobile page scrolling never shifts photos accidentally
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const isMouse = e.pointerType === 'mouse';
    if (!isMouse && !touchDragEnabled) return;
    if (!setUserOffsetX || !setUserOffsetY || !setHasAdjusted) return;

    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_) {}

    dragStartRef.current = {
      ...dragStartRef.current,
      active: true,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      initialX: userOffsetX,
      initialY: userOffsetY
    };
    setIsDraggingUI(true);
    setHasAdjusted(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current.active || dragStartRef.current.pinchDist !== null) return;
    if (!setUserOffsetX || !setUserOffsetY) return;
    const isMouse = e.pointerType === 'mouse';
    if (!isMouse && !touchDragEnabled) return;

    e.preventDefault();
    const scale = getScaleFactor();
    const deltaX = (e.clientX - dragStartRef.current.x) * scale;
    const deltaY = (e.clientY - dragStartRef.current.y) * scale;
    const newX = Math.round(dragStartRef.current.initialX + deltaX);
    const newY = Math.round(dragStartRef.current.initialY + deltaY);
    setUserOffsetX(Math.max(-280, Math.min(280, newX)));
    setUserOffsetY(Math.max(-280, Math.min(280, newY)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current.active) {
      try {
        if (dragStartRef.current.pointerId !== null) {
          e.currentTarget.releasePointerCapture(dragStartRef.current.pointerId);
        }
      } catch (_) {}
      dragStartRef.current.active = false;
      dragStartRef.current.pointerId = null;
      setIsDraggingUI(false);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchDragEnabled) return;
    if (e.touches.length === 2 && setUserZoom && setHasAdjusted) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      dragStartRef.current.pinchDist = dist;
      dragStartRef.current.pinchZoom = userZoom;
      dragStartRef.current.active = false;
      setHasAdjusted(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchDragEnabled) return;
    if (e.touches.length === 2 && dragStartRef.current.pinchDist && setUserZoom) {
      e.preventDefault();
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const ratio = dist / dragStartRef.current.pinchDist;
      const nextZoom = Math.max(0.85, Math.min(2.5, Number((dragStartRef.current.pinchZoom * ratio).toFixed(2))));
      setUserZoom(nextZoom);
    }
  };

  const handleTouchEnd = () => {
    dragStartRef.current.pinchDist = null;
  };

  const showStaticImg = Boolean(submission?.invitationCardUrl) && (!hasAdjusted || !canvasPainted);
  const showSpinner = !canvasPainted && (!submission?.invitationCardUrl || !imageLoaded);

  const staticImgSrc = React.useMemo(() => {
    if (!submission?.invitationCardUrl) return '';
    const rawUrl = submission.invitationCardUrl;
    let resolved = rawUrl.startsWith('http') ? rawUrl : `${API_BASE_URL}${rawUrl}`;
    if (resolved.includes('/api/invitations/') && typeof window !== 'undefined') {
      const searchSp = new URLSearchParams(window.location.search);
      let tokenQs = (searchSp.get('token') || '').trim();
      if (!tokenQs && window.location.pathname) {
        try {
          const decodedPath = decodeURIComponent(window.location.pathname);
          const qIdx = decodedPath.search(/[?&]/);
          if (qIdx >= 0) {
            tokenQs = (new URLSearchParams(decodedPath.slice(qIdx + 1)).get('token') || '').trim();
          }
        } catch {}
      }
      if (tokenQs && !resolved.includes('token=')) {
        const sep = resolved.includes('?') ? '&' : '?';
        resolved = `${resolved}${sep}token=${encodeURIComponent(tokenQs)}`;
      }
      if (!resolved.includes('auth_token=')) {
        const tok =
          safeLocalStorage.getItem('edkl_attendee_token') ||
          safeLocalStorage.getItem('edkl_krishna_token') ||
          safeSessionStorage.getItem('edkl_krishna_token') ||
          safeLocalStorage.getItem('edkl_vidura_token') ||
          safeSessionStorage.getItem('edkl_vidura_token') ||
          safeLocalStorage.getItem('edkl_karna_token') ||
          safeSessionStorage.getItem('edkl_karna_token') ||
          safeLocalStorage.getItem('edkl_staff_token') ||
          safeSessionStorage.getItem('edkl_staff_token') ||
          '';
        if (tok) {
          const sep = resolved.includes('?') ? '&' : '?';
          resolved = `${resolved}${sep}auth_token=${encodeURIComponent(tok)}`;
        }
      }
    }
    return resolved;
  }, [submission?.invitationCardUrl]);

  return (
    <>
      {/* Title Header */}
      <div className="text-center space-y-1">
        <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-900 px-3 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-widest mb-1">
          <SparklesIcon className="w-3.5 h-3.5 text-amber-600" />
          <span>Personalized Souvenir Invitation</span>
        </div>
        <h1 className="text-lg font-black text-stone-900 tracking-tight">{coupleDisplayName}</h1>
        <p className="text-xs text-stone-500 font-medium">
          Registration ID: <span className="font-bold text-amber-700">{submission.inquiryId}</span>
        </p>
      </div>

      {/* Interactive Preview Stage: Always keeps canvas mounted and keeps static image visible until canvas paints (zero blank flash) */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`overflow-hidden rounded-2xl border shadow-xl w-full max-w-[320px] aspect-[9/16] relative bg-stone-950 flex items-center justify-center mx-auto select-none transition-shadow ${
          touchDragEnabled
            ? 'touch-none border-rose-500 ring-2 ring-rose-500/70 cursor-grab active:cursor-grabbing'
            : 'touch-pan-y border-stone-300 md:cursor-grab md:active:cursor-grabbing'
        } ${isDraggingUI ? 'ring-2 ring-rose-500' : ''}`}
        title="On desktop, drag anywhere on the card. On mobile, scroll freely or tap Move Photo."
      >
        {/* Loading Spinner / Skeleton */}
        {showSpinner && (
          <div className="absolute inset-0 bg-stone-900 flex flex-col items-center justify-center gap-3 p-4 text-center z-20 pointer-events-none">
            <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-400 rounded-full animate-spin" />
            <span className="text-xs font-medium text-amber-200/80">Loading invitation card...</span>
          </div>
        )}

        {/* Hardware-accelerated 2D Canvas (always mounted & pre-painted in background for 0ms first-adjust swap) */}
        <canvas
          ref={setCanvasRef}
          className={`w-full h-full object-contain mx-auto block bg-stone-950 pointer-events-none ${
            showStaticImg ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {/* Static pre-rendered image stays visible until user adjusts and canvas has painted */}
        {staticImgSrc && showStaticImg && (
          <img
            src={staticImgSrc}
            alt="Personalized Invitation Card"
            loading="eager"
            draggable={false}
            onLoad={() => setImageLoaded(true)}
            onError={() => {
              setImageLoaded(true);
              setHasAdjusted?.(true);
            }}
            className={`absolute inset-0 w-full h-full object-contain mx-auto block bg-stone-950 pointer-events-none transition-opacity duration-150 ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </div>

      {/* Mobile Scroll-Safe Touch Toggle Pill (Never blocks PC drag or mobile vertical scroll) */}
      <div className="lg:hidden flex justify-center w-full">
        <button
          type="button"
          onClick={() => setTouchDragEnabled(!touchDragEnabled)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border shadow-xs transition-all cursor-pointer ${
            touchDragEnabled
              ? 'bg-rose-600 text-white border-rose-700 shadow-rose-600/20'
              : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
          }`}
        >
          <MoveIcon className="w-3.5 h-3.5" />
          <span>
            {touchDragEnabled
              ? 'Touch Photo Move: ON (Drag / Pinch) • Tap Done to Scroll'
              : 'Move Photo with Finger (Scroll Safe)'}
          </span>
        </button>
      </div>
    </>
  );
}
