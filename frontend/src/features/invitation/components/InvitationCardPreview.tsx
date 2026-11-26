'use client';

import React, { useRef } from 'react';
import { SubmissionData } from '../types';
import { SparklesIcon } from '../../../components/Icons';
import { API_BASE_URL } from '../../../config';
import { safeLocalStorage, safeSessionStorage } from '../../../utils/safeStorage';

interface InvitationCardPreviewProps {
  setCanvasRef: (node: HTMLCanvasElement | null) => void;
  useCanvasDirectly: boolean;
  hasAdjusted: boolean;
  canvasDataUrl: string;
  submission: SubmissionData;
  coupleDisplayName: string;
  userOffsetX?: number;
  setUserOffsetX?: (v: number) => void;
  userOffsetY?: number;
  setUserOffsetY?: (v: number) => void;
  setHasAdjusted?: (v: boolean) => void;
}

export function InvitationCardPreview({
  setCanvasRef,
  useCanvasDirectly,
  hasAdjusted,
  canvasDataUrl,
  submission,
  coupleDisplayName,
  userOffsetX = 0,
  setUserOffsetX,
  userOffsetY = 0,
  setUserOffsetY,
  setHasAdjusted
}: InvitationCardPreviewProps) {
  const [imageLoaded, setImageLoaded] = React.useState(false);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, initialX: 0, initialY: 0 });

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!setUserOffsetX || !setUserOffsetY || !setHasAdjusted) return;
    isDraggingRef.current = true;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      initialX: userOffsetX,
      initialY: userOffsetY
    };
    setHasAdjusted(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !setUserOffsetX || !setUserOffsetY) return;
    const deltaX = e.clientX - dragStartRef.current.x;
    const deltaY = e.clientY - dragStartRef.current.y;
    const factor = 1.6;
    const newX = Math.round(dragStartRef.current.initialX + deltaX * factor);
    const newY = Math.round(dragStartRef.current.initialY + deltaY * factor);
    setUserOffsetX(Math.max(-280, Math.min(280, newX)));
    setUserOffsetY(Math.max(-280, Math.min(280, newY)));
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!setUserOffsetX || !setUserOffsetY || !setHasAdjusted) return;
    if (e.touches.length === 1) {
      isDraggingRef.current = true;
      dragStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        initialX: userOffsetX,
        initialY: userOffsetY
      };
      setHasAdjusted(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDraggingRef.current || !setUserOffsetX || !setUserOffsetY || e.touches.length !== 1) return;
    const deltaX = e.touches[0].clientX - dragStartRef.current.x;
    const deltaY = e.touches[0].clientY - dragStartRef.current.y;
    const factor = 1.6;
    const newX = Math.round(dragStartRef.current.initialX + deltaX * factor);
    const newY = Math.round(dragStartRef.current.initialY + deltaY * factor);
    setUserOffsetX(Math.max(-280, Math.min(280, newX)));
    setUserOffsetY(Math.max(-280, Math.min(280, newY)));
  };

  const handleTouchEnd = () => {
    isDraggingRef.current = false;
  };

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

      {/* Canvas / Pre-rendered Image Render Element (Responsive 9:16 Aspect Ratio) with Drag-to-Pan */}
      <div
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="overflow-hidden rounded-2xl border border-stone-300 shadow-xl w-full max-w-[320px] aspect-[9/16] relative bg-stone-950 flex items-center justify-center mx-auto cursor-grab active:cursor-grabbing touch-none select-none"
        title="Click and drag to position photo inside the cutout"
      >
        {/* Loading Spinner / Skeleton */}
        {!hasAdjusted && !imageLoaded && (
          <div className="absolute inset-0 bg-stone-900 flex flex-col items-center justify-center gap-3 p-4 text-center z-10 pointer-events-none">
            <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-400 rounded-full animate-spin" />
            <span className="text-xs font-medium text-amber-200/80">Loading invitation card...</span>
          </div>
        )}

        {/* Live Canvas: Hardware accelerated for silky-smooth 60fps adjustment */}
        <canvas
          ref={setCanvasRef}
          className={hasAdjusted || !submission?.invitationCardUrl ? 'w-full h-full object-contain mx-auto block bg-stone-950 pointer-events-none' : 'hidden'}
        />

        {/* Static pre-rendered image shown before user adjusts */}
        {!hasAdjusted && submission?.invitationCardUrl && (
          <img
            src={(() => {
              const rawUrl = submission.invitationCardUrl!;
              const resolved = rawUrl.startsWith('http') ? rawUrl : `${API_BASE_URL}${rawUrl}`;
              if (resolved.includes('/api/invitations/') && !resolved.includes('auth_token=')) {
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
                  return `${resolved}${sep}auth_token=${encodeURIComponent(tok)}`;
                }
              }
              return resolved;
            })()}
            alt="Personalized Invitation Card"
            loading="eager"
            draggable={false}
            onLoad={() => setImageLoaded(true)}
            onError={() => {
              setImageLoaded(true);
              setHasAdjusted?.(true);
            }}
            className={`w-full h-full object-contain mx-auto block bg-stone-950 transition-opacity duration-300 pointer-events-none ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </div>
    </>
  );
}
