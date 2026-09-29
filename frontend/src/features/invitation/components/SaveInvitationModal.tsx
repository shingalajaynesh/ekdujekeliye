'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircleIcon } from '../../../components/Icons';

interface SaveInvitationModalProps {
  show: boolean;
  onClose: () => void;
  isIos: boolean;
  modalCardImageUrl: string;
  inquiryId: string;
  onTriggerDownload: (url: string) => void;
}

export function SaveInvitationModal({
  show,
  onClose,
  isIos,
  modalCardImageUrl,
  inquiryId,
  onTriggerDownload
}: SaveInvitationModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    if (!show) return;

    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
    };
  }, [show]);

  if (!show || !modalCardImageUrl || !mounted) return null;

  const modalContent = (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-3 sm:p-4 overscroll-contain">
      <div className="bg-white rounded-3xl max-w-sm w-full p-4 sm:p-5 flex flex-col items-center text-center shadow-2xl relative max-h-[calc(100dvh-2rem)] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 text-stone-600 flex items-center justify-center font-bold text-sm hover:bg-stone-200 cursor-pointer"
        >
          ✕
        </button>

        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
          <CheckCircleIcon className="w-6 h-6" />
        </div>

        <h3 className="text-base font-bold text-stone-900">
          {isIos ? 'Save Card to iPhone Photos' : 'Card Saved to Gallery & Downloads!'}
        </h3>
        <p className="text-xs text-stone-600 mt-1 mb-4 leading-relaxed">
          {isIos ? (
            <>
              <strong>Press and hold</strong> the invitation card below, then tap{' '}
              <span className="font-bold text-rose-700">&quot;Save to Photos&quot;</span> to keep it directly in your camera roll gallery.
            </>
          ) : (
            <>
              Your personalized invitation card has been downloaded to your phone&apos;s{' '}
              <span className="font-bold text-emerald-700">Gallery &amp; Downloads</span>. You can also press and hold the image below to view or share.
            </>
          )}
        </p>

        <div className="w-full max-h-[50vh] overflow-y-auto rounded-2xl border border-stone-200 bg-stone-50 p-2 mb-4">
          <img
            src={modalCardImageUrl}
            alt="Invitation Card"
            className="w-full rounded-xl shadow-xs pointer-events-auto select-auto"
            style={{ WebkitTouchCallout: 'default' } as React.CSSProperties}
          />
        </div>

        <div className="w-full flex gap-2">
          <button
            type="button"
            onClick={() => {
              if (modalCardImageUrl) {
                const win = window.open();
                if (win) {
                  win.document.write(
                    `<title>EDKL Invitation Card - ${inquiryId}</title><style>body{margin:0;background:#111;display:flex;justify-content:center;align-items:center;min-height:100vh;}img{max-width:100%;max-height:100vh;object-fit:contain;}</style><img src="${modalCardImageUrl}" alt="Invitation Card" />`
                  );
                } else {
                  window.location.href = modalCardImageUrl;
                }
              }
            }}
            className="flex-1 py-2.5 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs transition-all shadow-md shadow-rose-600/20 cursor-pointer"
          >
            View Full Image
          </button>
          <button
            type="button"
            onClick={() => onTriggerDownload(modalCardImageUrl)}
            className="py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl font-bold text-xs transition-all cursor-pointer"
          >
            Download Again
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-xl font-bold text-xs cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
