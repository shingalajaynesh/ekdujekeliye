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

      {/* Canvas / Pre-rendered Image Render Element */}
      <div
        className="overflow-hidden rounded-2xl border border-stone-300 shadow-xl max-w-full relative bg-stone-950 flex items-center justify-center"
        style={{ width: '300px', height: '533px' }}
      >
        <canvas
          ref={setCanvasRef}
          style={{ width: '300px', height: '533px' }}
          className={useCanvasDirectly && hasAdjusted ? 'mx-auto block bg-stone-950' : 'hidden'}
        />
        {hasAdjusted ? (
          canvasDataUrl ? (
            <img
              src={canvasDataUrl}
              alt="Personalized Invitation Card"
              style={{ width: '300px', height: '533px' }}
              className="mx-auto block bg-stone-950 object-contain"
            />
          ) : (
            <div
              style={{ width: '300px', height: '533px' }}
              className="animate-pulse bg-stone-950 flex items-center justify-center text-xs text-stone-400"
            >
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
            style={{ width: '300px', height: '533px' }}
            className="mx-auto block bg-stone-950 object-contain"
          />
        ) : canvasDataUrl ? (
          <img
            src={canvasDataUrl}
            alt="Personalized Invitation Card"
            style={{ width: '300px', height: '533px' }}
            className="mx-auto block bg-stone-950 object-contain"
          />
        ) : (
          <img
            src={`${API_BASE_URL}/api/invitations/${encodeURIComponent(submission.inquiryId)}/card.jpg`}
            alt="Personalized Invitation Card"
            loading="eager"
            style={{ width: '300px', height: '533px' }}
            className="mx-auto block bg-stone-950 object-contain"
          />
        )}
      </div>
    </>
  );
}
