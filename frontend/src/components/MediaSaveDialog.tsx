'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircleIcon,
  DownloadIcon,
  Share2Icon,
  XIcon,
  InfoIcon,
  HandIcon,
  ZoomInIcon
} from './Icons';
import {
  canShareImageFile,
  isInAppBrowser,
  shareImageFileNative
} from '../utils/canvasMediaDownload';

interface MediaSaveDialogProps {
  show: boolean;
  onClose: () => void;
  imageDataUrl: string | null;
  shareFile?: File | null;
  fileName: string;
  shareTitle: string;
  shareText: string;
  isIos: boolean;
  variant: 'pass' | 'invitation';
  onTriggerDownload: () => void;
}

export function MediaSaveDialog({
  show,
  onClose,
  imageDataUrl,
  shareFile: providedShareFile = null,
  fileName,
  shareTitle,
  shareText,
  isIos,
  variant,
  onTriggerDownload
}: MediaSaveDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [fullScreenPreview, setFullScreenPreview] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareHint, setShareHint] = useState<string | null>(null);
  const [preparedShareFile, setPreparedShareFile] = useState<File | null>(providedShareFile);

  const inAppBrowser = mounted && isInAppBrowser();
  const activeShareFile = providedShareFile || preparedShareFile;
  const canNativeShare = mounted && canShareImageFile(activeShareFile);
  const label = variant === 'pass' ? 'Digital Pass' : 'Invitation Card';

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    let active = true;
    if (!show || !imageDataUrl) {
      setPreparedShareFile(null);
      return;
    }
    if (providedShareFile) {
      setPreparedShareFile(providedShareFile);
      return;
    }
    import('../utils/canvasMediaDownload').then(({ urlToShareFile }) => {
      urlToShareFile(imageDataUrl, fileName).then((file) => {
        if (active && file) setPreparedShareFile(file);
      });
    });
    return () => {
      active = false;
    };
  }, [show, imageDataUrl, fileName, providedShareFile]);

  useEffect(() => {
    if (!show) {
      setFullScreenPreview(false);
      setShareHint(null);
      return;
    }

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

  if (!show || !imageDataUrl || !mounted) return null;

  const handleNativeShareTap = async () => {
    if (!activeShareFile) {
      setShareHint('Press and hold the image below to save it directly.');
      return;
    }
    setSharing(true);
    setShareHint(null);
    const result = await shareImageFileNative(activeShareFile, shareTitle, shareText);
    setSharing(false);
    if (result === 'unsupported') {
      setShareHint('Your current browser restricted direct sharing. Press and hold the image below to save it, or open this link in Chrome / Safari.');
    }
  };

  const modalContent = (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-3 sm:p-4 pb-safe overscroll-contain">
      <div className="bg-white rounded-3xl max-w-sm w-full p-4 sm:p-5 flex flex-col items-center text-center shadow-2xl relative max-h-[calc(100dvh-2rem)] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close save ${label} dialog`}
          className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-stone-100 text-stone-600 flex items-center justify-center hover:bg-stone-200 cursor-pointer transition-colors"
        >
          <XIcon className="w-4 h-4" />
        </button>

        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
          <CheckCircleIcon className="w-6 h-6" />
        </div>

        <h3 className="text-base font-bold text-stone-900">
          {isIos
            ? `Save ${label} to iPhone Photos`
            : inAppBrowser
              ? `Save ${label} (Press & Hold or Share)`
              : `${label} Ready`}
        </h3>

        <p className="text-xs text-stone-600 mt-1 mb-3 leading-relaxed">
          {isIos ? (
            <>
              Tap <strong>Save to Photos / Share</strong> below (then choose <em>Save Image</em>), or{' '}
              <strong>press &amp; hold</strong> the image preview to tap{' '}
              <span className="font-bold text-rose-700">&quot;Save to Photos&quot;</span>.
              <span className="text-[11px] text-stone-500 font-medium mt-1 block">
                નીચે &quot;Save to Photos / Share&quot; દબાવો અથવા ફોટો પર લાંબો સમય દબાવી રાખો.
              </span>
            </>
          ) : inAppBrowser ? (
            <>
              In-app browsers (like WhatsApp) restrict automatic downloads.{' '}
              <strong>Press and hold</strong> the image below and tap <strong>Save Image</strong>,
              or open in Chrome/Safari.
              <span className="text-[11px] text-stone-500 font-medium mt-1 block">
                વોટ્સએપ બ્રાઉઝરમાં ફોટો પર લાંબો સમય દબાવી રાખીને &quot;Save Image&quot; કરો અથવા Chrome/Safari માં ખોલો.
              </span>
            </>
          ) : (
            <>
              Your {label.toLowerCase()} download has started into{' '}
              <span className="font-bold text-emerald-700">Downloads / Gallery</span>.
              <span className="text-[11px] text-stone-500 font-medium mt-1 block">
                ફાઇલ ડાઉનલોડ ન થાય તો નીચેના બટનથી ફરી ડાઉનલોડ કરો અથવા ફોટો દબાવી રાખીને સેવ કરો.
              </span>
            </>
          )}
        </p>

        {inAppBrowser && (
          <div className="w-full rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 mb-3 text-left flex items-start gap-2">
            <InfoIcon className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-[11px] text-amber-900 font-medium leading-snug">
              WhatsApp In-App Browser detected: Tap the top-right <strong>&#8942;</strong> menu (or bottom Safari compass icon) and select{' '}
              <strong>Open in Browser</strong> if saving is blocked.
            </p>
          </div>
        )}

        <div className="w-full relative group mb-3">
          <div className="w-full max-h-[46vh] overflow-y-auto rounded-2xl border border-stone-200 bg-stone-50 p-2">
            <img
              src={imageDataUrl}
              alt={label}
              className="w-full rounded-xl shadow-xs pointer-events-auto select-auto"
              style={{ WebkitTouchCallout: 'default' } as React.CSSProperties}
            />
          </div>
          <button
            type="button"
            onClick={() => setFullScreenPreview(true)}
            className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-stone-600 hover:text-stone-900 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 transition-colors cursor-pointer"
          >
            <ZoomInIcon className="w-3.5 h-3.5" />
            View Full Size Preview
          </button>
        </div>

        {(isIos || inAppBrowser) && (
          <div className="w-full flex items-center justify-center gap-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-100 rounded-xl px-3 py-1.5 mb-3">
            <HandIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Tip: Long-press the preview image above to save cleanly</span>
          </div>
        )}

        {shareHint && (
          <p className="w-full text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mb-3 text-left">
            {shareHint}
          </p>
        )}

        <div className="w-full flex flex-wrap gap-2">
          {canNativeShare && (
            <button
              type="button"
              disabled={sharing}
              onClick={handleNativeShareTap}
              className="flex-1 min-w-[140px] min-h-[44px] py-2.5 px-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl font-bold text-xs transition-all shadow-md shadow-rose-600/20 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2Icon className="w-4 h-4 shrink-0" />
              {sharing ? 'Opening Share...' : isIos ? 'Save to Photos / Share' : 'Share / Save'}
            </button>
          )}

          <button
            type="button"
            onClick={onTriggerDownload}
            className={`${
              canNativeShare
                ? 'min-h-[44px] py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-800'
                : 'flex-1 min-h-[44px] py-2.5 px-3 bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20'
            } rounded-xl font-bold text-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer`}
          >
            <DownloadIcon className="w-4 h-4 shrink-0" />
            {isIos ? 'Save File' : 'Download Again'}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-xl font-bold text-xs cursor-pointer"
          >
            Done
          </button>
        </div>

        <p className="text-[10px] text-stone-400 mt-2 font-mono truncate max-w-full">
          {fileName}
        </p>
      </div>

      {fullScreenPreview && (
        <div
          className="fixed inset-0 z-[120] bg-black/95 flex flex-col items-center justify-center p-4"
          onClick={() => setFullScreenPreview(false)}
        >
          <button
            type="button"
            onClick={() => setFullScreenPreview(false)}
            aria-label="Close full size preview"
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <XIcon className="w-5 h-5" />
          </button>
          <p className="text-xs text-white/80 mb-3 font-medium">
            Press &amp; hold image to save • Tap outside to close
          </p>
          <img
            src={imageDataUrl}
            alt={label}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[82dvh] object-contain rounded-xl shadow-2xl pointer-events-auto select-auto"
            style={{ WebkitTouchCallout: 'default' } as React.CSSProperties}
          />
        </div>
      )}
    </div>
  );

  return createPortal(modalContent, document.body);
}
