'use client';

import React from 'react';
import { SubmissionData } from '../types';
import { SparklesIcon } from '../../../components/Icons';
import { API_BASE_URL } from '../../../config';

interface InvitationCardPreviewProps {
  setCanvasRef: (node: HTMLCanvasElement | null) => void;
  useCanvasDirectly: boolean;
  hasAdjusted: boolean;
  canvasDataUrl: string;
  submission: SubmissionData;
  coupleDisplayName: string;
}

export function InvitationCardPreview({
  setCanvasRef,
  useCanvasDirectly,
  hasAdjusted,
  canvasDataUrl,
  submission,
  coupleDisplayName
}: InvitationCardPreviewProps) {
  const [imageLoaded, setImageLoaded] = React.useState(false);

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

      {/* Canvas / Pre-rendered Image Render Element (Responsive 9:16 Aspect Ratio) */}
      <div className="overflow-hidden rounded-2xl border border-stone-300 shadow-xl w-full max-w-[320px] aspect-[9/16] relative bg-stone-950 flex items-center justify-center mx-auto">
        {/* Loading Spinner / Skeleton */}
        {!hasAdjusted && !imageLoaded && (
          <div className="absolute inset-0 bg-stone-900 flex flex-col items-center justify-center gap-3 p-4 text-center z-10">
            <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-400 rounded-full animate-spin" />
            <span className="text-xs font-medium text-amber-200/80">Loading invitation card...</span>
          </div>
        )}

        <canvas
          ref={setCanvasRef}
          className={useCanvasDirectly && hasAdjusted ? 'w-full h-full object-contain mx-auto block bg-stone-950' : 'hidden'}
        />
        {hasAdjusted ? (
          canvasDataUrl ? (
            <img
              src={canvasDataUrl}
              alt="Personalized Invitation Card"
              className="w-full h-full object-contain mx-auto block bg-stone-950"
            />
          ) : (
            <div className="w-full h-full animate-pulse bg-stone-950 flex items-center justify-center text-xs text-stone-400">
              Updating card preview...
            </div>
          )
        ) : submission?.invitationCardUrl ? (
          <img
            src={
              submission.invitationCardUrl.startsWith('http')
                ? submission.invitationCardUrl
                : `${API_BASE_URL}${submission.invitationCardUrl}`
            }
            alt="Personalized Invitation Card"
            loading="eager"
            onLoad={() => setImageLoaded(true)}
            className={`w-full h-full object-contain mx-auto block bg-stone-950 transition-opacity duration-300 ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : canvasDataUrl ? (
          <img
            src={canvasDataUrl}
            alt="Personalized Invitation Card"
            onLoad={() => setImageLoaded(true)}
            className={`w-full h-full object-contain mx-auto block bg-stone-950 transition-opacity duration-300 ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : (
          <img
            src={`${API_BASE_URL}/api/invitations/${encodeURIComponent(submission.inquiryId)}/card.jpg`}
            alt="Personalized Invitation Card"
            loading="eager"
            onLoad={() => setImageLoaded(true)}
            className={`w-full h-full object-contain mx-auto block bg-stone-950 transition-opacity duration-300 ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </div>
    </>
  );
}
