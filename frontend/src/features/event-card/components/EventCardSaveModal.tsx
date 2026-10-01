'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircleIcon, CopyIcon, DownloadIcon, Share2Icon, XIcon } from '../../../components/Icons';

interface EventCardSaveModalProps {
  show: boolean;
  onClose: () => void;
  isIos: boolean;
  cardImageUrl: string;
  blob?: Blob | null;
  onTriggerDownload: () => void;
  onShareWhatsApp: () => void;
}

export function EventCardSaveModal({
  show,
  onClose,
  isIos,
  cardImageUrl,
  blob,
  onTriggerDownload,
  onShareWhatsApp
}: EventCardSaveModalProps) {
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);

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

  if (!show || !cardImageUrl || !mounted) return null;

  const handleCopyImage = async () => {
    try {
      if (blob && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob })
        ]);
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
      } else if (cardImageUrl) {
        await navigator.clipboard.writeText(cardImageUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
      }
    } catch (e) {
      console.warn('Clipboard copy not supported:', e);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-3 sm:p-4 overscroll-contain">
      <div className="bg-white rounded-3xl max-w-sm w-full p-4 sm:p-5 flex flex-col items-center text-center shadow-2xl relative max-h-[calc(100dvh-2rem)] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 text-stone-600 flex items-center justify-center hover:bg-stone-200 cursor-pointer transition-colors"
          title="Close"
        >
          <XIcon className="w-4 h-4 text-stone-600" />
        </button>

        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
          <CheckCircleIcon className="w-6 h-6" />
        </div>

        <h3 className="text-base font-bold text-stone-900">
          {isIos ? 'Save Card to iPhone Photos' : 'Card Saved to Gallery & Downloads!'}
        </h3>
        <p className="text-xs text-stone-600 mt-1 mb-3 leading-relaxed">
          {isIos ? (
            <>
              <strong>Press and hold</strong> the card below, then tap{' '}
              <span className="font-bold text-rose-700">&quot;Save to Photos&quot;</span> to keep it directly in your camera roll gallery.
            </>
          ) : (
            <>
              Your card has been saved to your phone&apos;s{' '}
              <span className="font-bold text-emerald-700">Gallery &amp; Downloads</span>. You can also touch and hold below to share or copy.
            </>
          )}
        </p>

        {/* High-res Image Preview with iOS touch-callout enabled */}
        <div className="w-full max-h-[46vh] overflow-y-auto rounded-2xl border border-stone-200 bg-stone-50 p-2 mb-3">
          <img
            src={cardImageUrl}
            alt="Event Card"
            className="w-full rounded-xl shadow-xs pointer-events-auto select-auto"
            style={{ WebkitTouchCallout: 'default' } as React.CSSProperties}
          />
        </div>

        {/* Action Controls */}
        <div className="w-full space-y-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                if (cardImageUrl) {
                  const win = window.open();
                  if (win) {
                    win.document.write(
                      `<title>EDKL Ahmedabad Event Card</title><style>body{margin:0;background:#111;display:flex;justify-content:center;align-items:center;min-height:100vh;}img{max-width:100%;max-height:100vh;object-fit:contain;}</style><img src="${cardImageUrl}" alt="Event Card" />`
                    );
                  } else {
                    window.location.href = cardImageUrl;
                  }
                }
              }}
              className="flex-1 py-2.5 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs transition-all shadow-md shadow-rose-600/20 cursor-pointer"
            >
              View Full Size
            </button>

            {blob && (
              <button
                type="button"
                onClick={handleCopyImage}
                className="py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl font-bold text-xs transition-all flex items-center gap-1 cursor-pointer"
              >
                <CopyIcon className="w-3.5 h-3.5" />
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onTriggerDownload}
              title="Download Again"
              className="py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl font-bold text-xs transition-all flex items-center gap-1 cursor-pointer"
            >
              <DownloadIcon className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onShareWhatsApp}
            className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm shadow-emerald-600/20 cursor-pointer"
          >
            <Share2Icon className="w-3.5 h-3.5" />
            <span>Share on WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 text-stone-500 hover:text-stone-800 text-xs font-semibold cursor-pointer"
          >
            Done / બંધ કરો
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
