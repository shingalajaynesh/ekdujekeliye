'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  UploadIcon,
  CameraIcon,
  DownloadIcon,
  Share2Icon,
  WhatsappIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  MoveIcon,
  ImageIcon
} from '../../components/Icons';
import { EventCardControls } from './components/EventCardControls';
import { EventCardSaveModal } from './components/EventCardSaveModal';
import {
  renderEventCard,
  downloadEventCardImage,
  isIosDevice,
  FRAME_WIDTH
} from './utils/eventCardCanvas';
import { EventCardData } from '../../types/eventCard';
import { eventCardPublicApi } from '../../services/eventCardPublicApi';

interface UploadProgressState {
  status: 'idle' | 'reading' | 'processing' | 'ready';
  fileName: string;
  fileSizeFormatted: string;
  percentage: number;
  speed: string;
  dimensions?: { width: number; height: number };
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export interface EventCardMakerPageProps {
  initialCard?: EventCardData | null;
  slug?: string;
}

export function EventCardMakerPage({ initialCard, slug }: EventCardMakerPageProps = {}) {
  const routeParams = useParams();
  const effectiveSlug = slug || (typeof routeParams?.slug === 'string' ? routeParams.slug : undefined);

  const [activeCard, setActiveCard] = useState<EventCardData | null>(initialCard || null);
  const [cardLoading, setCardLoading] = useState<boolean>(!initialCard);
  const viewTrackedRef = useRef<boolean>(false);

  const [photoUrl, setPhotoUrl] = useState<string>('/sample_couple.png');
  const [photoLoaded, setPhotoLoaded] = useState<boolean>(false);
  const [hasCustomPhoto, setHasCustomPhoto] = useState<boolean>(false);
  const [photoRevision, setPhotoRevision] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Upload progress & speed tracking state
  const [uploadState, setUploadState] = useState<UploadProgressState>({
    status: 'idle',
    fileName: '',
    fileSizeFormatted: '',
    percentage: 0,
    speed: ''
  });

  // Adjustment state
  const [userZoom, setUserZoom] = useState<number>(1.0);
  const [userOffsetX, setUserOffsetX] = useState<number>(0);
  const [userOffsetY, setUserOffsetY] = useState<number>(0);
  const [isAdjusting, setIsAdjusting] = useState<boolean>(false);

  // Export / Download state
  const [canvasDataUrl, setCanvasDataUrl] = useState<string>('');
  const [currentBlob, setCurrentBlob] = useState<Blob | null>(null);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [showSaveModal, setShowSaveModal] = useState<boolean>(false);
  const [downloadSuccessToast, setDownloadSuccessToast] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  // Drag-to-pan touch & mouse state
  const dragRef = useRef<{
    isDragging: boolean;
    startX: number;
    startY: number;
    initialOffsetX: number;
    initialOffsetY: number;
    initialDistance?: number;
    initialZoom?: number;
  }>({
    isDragging: false,
    startX: 0,
    startY: 0,
    initialOffsetX: 0,
    initialOffsetY: 0
  });

  const isIos = isIosDevice();

  // Load card config dynamically if not provided in props
  useEffect(() => {
    if (initialCard) {
      setActiveCard(initialCard);
      setCardLoading(false);
      return;
    }

    let isMounted = true;
    const fetchCard = async () => {
      const shouldTrack = !viewTrackedRef.current;
      if (shouldTrack) {
        viewTrackedRef.current = true;
      }

      const card = effectiveSlug
        ? await eventCardPublicApi.fetchCardBySlug(effectiveSlug, shouldTrack)
        : await eventCardPublicApi.fetchDefaultCard();

      if (isMounted) {
        if (card) {
          setActiveCard(card);
        }
        setCardLoading(false);
      }
    };

    fetchCard();

    return () => {
      isMounted = false;
    };
  }, [initialCard, effectiveSlug]);

  // Load photo into Image element
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      photoImageRef.current = img;
      setPhotoLoaded(true);
      setPhotoRevision((r) => r + 1);
    };
    img.onerror = () => {
      if (photoUrl !== '/sample_couple.png') {
        setUploadError('Failed to load selected photo. Please try a different image.');
      }
    };
    img.src = photoUrl;
  }, [photoUrl]);

  // Re-render canvas whenever photo or adjustments change
  const handleRender = useCallback(() => {
    if (!canvasRef.current || !photoImageRef.current || !photoLoaded) return;

    setIsRendering(true);
    renderEventCard({
      canvas: canvasRef.current,
      photoImage: photoImageRef.current,
      userZoom,
      userOffsetX,
      userOffsetY,
      frameImageUrl: activeCard?.frameImageUrl || '/images/ek-dooje-ke-liye-frame-cutout.png',
      frameWidth: activeCard?.frameWidth,
      frameHeight: activeCard?.frameHeight,
      archGeometry: activeCard?.archGeometry,
      onSuccess: ({ dataUrl, blob }) => {
        setCanvasDataUrl(dataUrl);
        setCurrentBlob(blob);
        setIsRendering(false);
      },
      onError: (err) => {
        console.error('Event card render failed:', err);
        setIsRendering(false);
      }
    });
  }, [photoLoaded, photoRevision, userZoom, userOffsetX, userOffsetY, activeCard]);

  useEffect(() => {
    handleRender();
  }, [handleRender]);

  // High-performance image loader with real-time speed & progress tracking
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (JPG, PNG, WEBP).');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setUploadError('Image size exceeds 25MB. Please choose a smaller photo.');
      return;
    }

    setUploadError(null);
    const sizeFormatted = formatFileSize(file.size);
    const startTime = performance.now();

    setUploadState({
      status: 'reading',
      fileName: file.name,
      fileSizeFormatted: sizeFormatted,
      percentage: 15,
      speed: 'Calculating...'
    });

    const reader = new FileReader();

    reader.onprogress = (event) => {
      if (event.lengthComputable) {
        const elapsedSec = Math.max(0.05, (performance.now() - startTime) / 1000);
        const bytesPerSec = event.loaded / elapsedSec;
        const speedFormatted = (bytesPerSec / (1024 * 1024)).toFixed(1) + ' MB/s';
        const percent = Math.min(85, Math.round((event.loaded / event.total) * 85));

        setUploadState((prev) => ({
          ...prev,
          percentage: percent,
          speed: speedFormatted
        }));
      }
    };

    reader.onload = async () => {
      const elapsedSec = Math.max(0.05, (performance.now() - startTime) / 1000);
      const overallSpeed = (file.size / (1024 * 1024 * elapsedSec)).toFixed(1) + ' MB/s';

      setUploadState((prev) => ({
        ...prev,
        status: 'processing',
        percentage: 92,
        speed: overallSpeed
      }));

      const rawDataUrl = reader.result as string;
      const tempImg = new Image();

      tempImg.onload = () => {
        const origW = tempImg.naturalWidth;
        const origH = tempImg.naturalHeight;

        // If mobile camera photo is exceptionally huge (e.g. 48MP),
        // downsample on an off-screen canvas to max 2000px so touch-drag is 60fps
        const MAX_DIM = 2000;
        let finalDataUrl = rawDataUrl;

        if (origW > MAX_DIM || origH > MAX_DIM) {
          const offCanvas = document.createElement('canvas');
          let targetW = origW;
          let targetH = origH;

          if (origW > origH) {
            targetW = MAX_DIM;
            targetH = Math.round((origH * MAX_DIM) / origW);
          } else {
            targetH = MAX_DIM;
            targetW = Math.round((origW * MAX_DIM) / origH);
          }

          offCanvas.width = targetW;
          offCanvas.height = targetH;
          const offCtx = offCanvas.getContext('2d');
          if (offCtx) {
            offCtx.imageSmoothingEnabled = true;
            offCtx.imageSmoothingQuality = 'high';
            offCtx.drawImage(tempImg, 0, 0, targetW, targetH);
            finalDataUrl = offCanvas.toDataURL('image/jpeg', 0.92);
          }
        }

        const readyImg = new Image();
        readyImg.crossOrigin = 'anonymous';
        readyImg.onload = () => {
          photoImageRef.current = readyImg;
          setPhotoUrl(finalDataUrl);
          setPhotoLoaded(true);
          setPhotoRevision((r) => r + 1);
          setHasCustomPhoto(true);
          setUserZoom(1.0);
          setUserOffsetX(0);
          setUserOffsetY(0);

          setUploadState({
            status: 'ready',
            fileName: file.name,
            fileSizeFormatted: sizeFormatted,
            percentage: 100,
            speed: overallSpeed,
            dimensions: { width: origW, height: origH }
          });

          if (canvasRef.current) {
            renderEventCard({
              canvas: canvasRef.current,
              photoImage: readyImg,
              userZoom: 1.0,
              userOffsetX: 0,
              userOffsetY: 0,
              onSuccess: ({ dataUrl, blob }) => {
                setCanvasDataUrl(dataUrl);
                setCurrentBlob(blob);
                setIsRendering(false);
              },
              onError: (err) => {
                console.error('Event card immediate render failed:', err);
                setIsRendering(false);
              }
            });
          }
        };
        readyImg.onerror = () => {
          setUploadError('Failed to prepare photo for framing.');
          setUploadState((prev) => ({ ...prev, status: 'idle' }));
        };
        readyImg.src = finalDataUrl;
      };

      tempImg.onerror = () => {
        setUploadError('Failed to decode image data. Please select another photo.');
        setUploadState((prev) => ({ ...prev, status: 'idle' }));
      };

      tempImg.src = rawDataUrl;
    };

    reader.onerror = () => {
      setUploadError('Failed to read photo from device.');
      setUploadState((prev) => ({ ...prev, status: 'idle' }));
    };

    reader.readAsDataURL(file);

    // Reset file input value so selecting the same file again triggers onChange
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Direct Interactive Touch & Mouse Drag on the Card Preview
  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      isDragging: true,
      startX: e.clientX,
      startY: e.clientY,
      initialOffsetX: userOffsetX,
      initialOffsetY: userOffsetY
    };
    setIsAdjusting(true);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.isDragging) return;
    e.preventDefault();

    const container = previewContainerRef.current;
    const scale = container ? FRAME_WIDTH / container.clientWidth : 2.5;

    const deltaX = (e.clientX - dragRef.current.startX) * scale;
    const deltaY = (e.clientY - dragRef.current.startY) * scale;

    const nextX = Math.round(dragRef.current.initialOffsetX + deltaX);
    const nextY = Math.round(dragRef.current.initialOffsetY + deltaY);

    setUserOffsetX(Math.max(-250, Math.min(250, nextX)));
    setUserOffsetY(Math.max(-250, Math.min(250, nextY)));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragRef.current.isDragging) {
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch (_) {}
      dragRef.current.isDragging = false;
      setIsAdjusting(false);
    }
  };

  // Touch Pinch-to-Zoom handling
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      dragRef.current.initialDistance = dist;
      dragRef.current.initialZoom = userZoom;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && dragRef.current.initialDistance && dragRef.current.initialZoom) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const ratio = dist / dragRef.current.initialDistance;
      const nextZoom = Math.max(0.5, Math.min(2.5, Number((dragRef.current.initialZoom * ratio).toFixed(2))));
      setUserZoom(nextZoom);
    }
  };

  // Cross-Platform Download Handler (iOS & Android)
  const handleDownload = async () => {
    if (!currentBlob && canvasRef.current) {
      await new Promise<void>((resolve) => {
        canvasRef.current?.toBlob((b) => {
          if (b) setCurrentBlob(b);
          resolve();
        }, 'image/png');
      });
    }

    if (!currentBlob) return;
    setDownloading(true);

    try {
      const cityClean = (activeCard?.city || 'Event').replace(/\s+/g, '_');
      const slugClean = activeCard?.slug || 'Card';
      const fileName = `Ek_Duje_Ke_Liye_${cityClean}_${slugClean}.png`;

      const result = await downloadEventCardImage({
        blob: currentBlob,
        dataUrl: canvasDataUrl,
        fileName,
        title: activeCard?.title || 'Ek Duje Ke Liye Event Card',
        text: activeCard?.subtitle || 'Join us at Ek Duje Ke Liye Seminar!'
      });

      // Fire analytics record
      if (activeCard?.slug) {
        eventCardPublicApi.recordDownload(activeCard.slug);
      }

      if (result.outcome === 'downloaded') {
        setDownloadSuccessToast('Card downloaded directly to your phone!');
        setTimeout(() => setDownloadSuccessToast(''), 4000);
      }

      setShowSaveModal(true);
    } catch (err) {
      console.error('Download error:', err);
      setShowSaveModal(true);
    } finally {
      setDownloading(false);
    }
  };

  // Direct trigger download helper for the modal
  const handleDirectDownloadAgain = () => {
    if (!currentBlob) return;
    const cityClean = (activeCard?.city || 'Event').replace(/\s+/g, '_');
    const slugClean = activeCard?.slug || 'Card';
    const fileName = `Ek_Duje_Ke_Liye_${cityClean}_${slugClean}.png`;

    const objectUrl = URL.createObjectURL(currentBlob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  };

  // Share to WhatsApp (Clean text, zero emojis)
  const handleShareWhatsApp = () => {
    if (!activeCard) return;

    if (activeCard.slug) {
      eventCardPublicApi.recordShare(activeCard.slug);
    }

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    const cardUrl = `${origin}/event-card/${activeCard.slug}`;

    const shareMessage = activeCard.shareMessage || (
      `તમારું ${activeCard.title} પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ તૈયાર છે!\n\n` +
      `તારીખ: ${activeCard.eventDate || 'ઇવેન્ટ તારીખ ટૂંક સમયમાં'}\n` +
      `સ્થળ: ${activeCard.venue || activeCard.city || ''}\n` +
      (activeCard.coachName ? `કોચ: ${activeCard.coachName}\n\n` : '\n') +
      `તમે પણ તમારો ફોટો મૂકીને ફ્રી કાર્ડ બનાવો:\n` +
      cardUrl
    );

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareMessage)}`, '_blank');
  };

  if (cardLoading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-10 h-10 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-bold text-stone-700">કાર્ડ લોડ થઈ રહ્યું છે...</p>
        <p className="text-xs text-stone-400 mt-1">Loading event card details...</p>
      </div>
    );
  }

  if (!activeCard) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center mx-auto mb-4">
          <AlertTriangleIcon className="w-7 h-7" />
        </div>
        <h1 className="text-lg font-black text-stone-900 mb-1">
          ઇવેન્ટ કાર્ડ મળ્યું નથી (Card Not Found)
        </h1>
        <p className="text-xs text-stone-500 max-w-sm mx-auto mb-5 font-medium">
          આ ઇવેન્ટ કાર્ડ ઉપલબ્ધ નથી અથવા સિસ્ટમમાંથી કાઢી નાખવામાં આવ્યું છે.
        </p>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl shadow-md transition-colors"
          >
            મુખ્ય પેજ પર જાઓ (Return to Home)
          </Link>
          <Link
            href="/event-card"
            className="px-4 py-2.5 bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold text-xs rounded-xl transition-colors"
          >
            સક્રિય ઇવેન્ટ કાર્ડ જુઓ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex flex-col items-center justify-start p-3 sm:p-6 select-none print:bg-white print:text-black">
      {/* Top Header / Navigation Bar */}
      <div className="w-full max-w-sm mb-3 flex items-center justify-between print:hidden">
        <Link
          href="/"
          className="text-xs font-bold text-stone-600 hover:text-stone-900 flex items-center gap-1.5 transition-colors"
        >
          <span>←</span>
          <span>Home / મુખ્ય પેજ</span>
        </Link>
        {activeCard.badgeText && (
          <span className="text-[11px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 rounded-full">
            {activeCard.badgeText}
          </span>
        )}
      </div>

      {/* Main Container */}
      <div className="w-full max-w-sm bg-white text-stone-900 rounded-3xl shadow-xl overflow-hidden border border-stone-200/90 flex flex-col items-center p-4 sm:p-5 space-y-4">
        {/* Title Badge */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 text-rose-800 px-3 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider mb-0.5">
            <CameraIcon className="w-3.5 h-3.5 text-rose-600" />
            <span>Event Card Maker</span>
          </div>
          <h1 className="text-lg sm:text-xl font-black text-stone-900 tracking-tight">
            {activeCard.title}
          </h1>
          {activeCard.subtitle && (
            <p className="text-xs text-stone-500 font-medium">
              {activeCard.subtitle}
            </p>
          )}
        </div>

        {/* Upload & Progress Section */}
        <div className="w-full space-y-2.5">
          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Active Uploading / Processing Progress Bar */}
          {(uploadState.status === 'reading' || uploadState.status === 'processing') && (
            <div className="w-full bg-stone-50 border border-rose-200 rounded-2xl p-3.5 space-y-2 shadow-2xs animate-in fade-in">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-3.5 h-3.5 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
                  <span className="font-bold text-stone-800">
                    {uploadState.status === 'reading' ? 'Loading photo...' : 'Optimizing for frame...'}
                  </span>
                </div>
                <span className="font-mono font-extrabold text-rose-700 text-xs">
                  {uploadState.percentage}%
                </span>
              </div>

              {/* Progress Bar Track */}
              <div className="w-full h-2 bg-stone-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-amber-600 rounded-full transition-all duration-200 ease-out"
                  style={{ width: `${uploadState.percentage}%` }}
                />
              </div>

              {/* Metadata & Speed row */}
              <div className="flex items-center justify-between text-[10px] text-stone-500 font-medium pt-0.5">
                <span className="truncate max-w-[150px]">{uploadState.fileName}</span>
                <div className="flex items-center gap-2">
                  <span>{uploadState.fileSizeFormatted}</span>
                  {uploadState.speed && (
                    <span className="text-stone-700 font-semibold bg-stone-200/70 px-1.5 py-0.5 rounded">
                      {uploadState.speed}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Upload Complete Status Badge */}
          {uploadState.status === 'ready' && hasCustomPhoto && (
            <div className="w-full bg-emerald-50/70 border border-emerald-200 rounded-2xl p-2.5 flex items-center justify-between gap-2 shadow-2xs">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircleIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-stone-900 truncate">
                    {uploadState.fileName || 'Photo Uploaded'}
                  </p>
                  <p className="text-[10px] text-stone-500 font-medium">
                    {uploadState.dimensions
                      ? `${uploadState.dimensions.width} × ${uploadState.dimensions.height} px • `
                      : ''}
                    {uploadState.fileSizeFormatted}
                    {uploadState.speed ? ` • ${uploadState.speed}` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="shrink-0 text-[10px] font-bold text-stone-700 hover:text-stone-900 bg-white hover:bg-stone-100 border border-stone-200 px-2.5 py-1.5 rounded-xl transition-all cursor-pointer shadow-2xs"
              >
                Change
              </button>
            </div>
          )}

          {/* Primary Upload Button when idle or replace */}
          {uploadState.status === 'idle' && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 px-3 bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-800 font-bold text-xs rounded-xl border border-stone-300 flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs"
            >
              <UploadIcon className="w-4 h-4 text-rose-700" />
              <span>{hasCustomPhoto ? 'બીજો ફોટો પસંદ કરો (Change Photo)' : 'ફોટો પસંદ કરો (Upload from Gallery)'}</span>
            </button>
          )}

          {uploadError && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl text-center flex items-center justify-center gap-1.5">
              <AlertTriangleIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>

        {/* Card Canvas & Live Interactive Preview */}
        <div className="w-full flex flex-col items-center">
          <div
            ref={previewContainerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            className={`overflow-hidden rounded-2xl border border-stone-300 shadow-xl w-full max-w-[320px] aspect-[847/1505] relative bg-stone-950 flex items-center justify-center mx-auto cursor-grab active:cursor-grabbing touch-none select-none ${
              isAdjusting ? 'ring-2 ring-rose-500' : ''
            }`}
            title="Drag photo to adjust position • Pinch to zoom"
          >
            {/* Hidden High-Res Rendering Canvas */}
            <canvas ref={canvasRef} className="hidden" />

            {/* Live Visual Canvas Preview Image */}
            {canvasDataUrl ? (
              <img
                src={canvasDataUrl}
                alt="Event Card Preview"
                className="w-full h-full object-contain pointer-events-none select-none"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 text-stone-400 text-xs p-4 text-center">
                <div className="w-8 h-8 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
                <span>કાર્ડ તૈયાર થઈ રહ્યું છે...</span>
              </div>
            )}

            {/* Touch / Drag Guidance Hint Overlay */}
            <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none">
              <span className="text-[9px] font-bold text-stone-700 bg-white/90 backdrop-blur-xs px-2 py-0.5 rounded-md border border-stone-300 shadow-2xs flex items-center gap-1">
                <MoveIcon className="w-2.5 h-2.5 text-rose-600" />
                <span>Drag to pan &bull; Pinch zoom</span>
              </span>
              {isRendering && (
                <span className="text-[9px] font-bold text-amber-700 bg-amber-50/90 backdrop-blur-xs px-1.5 py-0.5 rounded-md border border-amber-300">
                  Updating...
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 4-Way Directional & Zoom Adjustment Controls */}
        <EventCardControls
          userZoom={userZoom}
          setUserZoom={setUserZoom}
          userOffsetX={userOffsetX}
          setUserOffsetX={setUserOffsetX}
          userOffsetY={userOffsetY}
          setUserOffsetY={setUserOffsetY}
          onReset={() => {
            setUserZoom(1.0);
            setUserOffsetX(0);
            setUserOffsetY(0);
          }}
        />

        {/* Success Toast */}
        {downloadSuccessToast && (
          <div className="w-full p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 animate-in fade-in">
            <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
            <span>{downloadSuccessToast}</span>
          </div>
        )}

        {/* Primary Action Buttons */}
        <div className="w-full space-y-2 pt-1 print:hidden">
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading || isRendering}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-rose-600 via-rose-700 to-amber-600 hover:from-rose-700 hover:to-amber-700 active:from-rose-800 text-white font-extrabold rounded-2xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-rose-600/25 transition-all cursor-pointer disabled:opacity-60"
          >
            <DownloadIcon className="w-4 h-4" />
            <span>{downloading ? 'કાર્ડ સેવ થઈ રહ્યું છે...' : 'Save / Download Card'}</span>
          </button>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
          >
            <WhatsappIcon className="w-4 h-4" />
            <span>Share Card on WhatsApp</span>
          </button>
        </div>

        {/* Bottom link to Home */}
        <div className="w-full pt-2 border-t border-stone-100 text-center">
          <Link href="/" className="text-[11px] font-bold text-rose-700 hover:underline">
            મુખ્ય પેજ પર પાછા જાઓ (Back to Home) &rarr;
          </Link>
        </div>
      </div>

      {/* Cross-Platform Save Modal (iOS Save to Photos & Android confirmation) */}
      <EventCardSaveModal
        show={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        isIos={isIos}
        cardImageUrl={canvasDataUrl}
        blob={currentBlob}
        onTriggerDownload={handleDirectDownloadAgain}
        onShareWhatsApp={handleShareWhatsApp}
      />

      {/* Brand Footer */}
      <div className="mt-4 text-center text-xs text-stone-500 font-medium print:hidden">
        &copy; {new Date().getFullYear()} Ek Duje Ke Liye &bull; All Rights Reserved
      </div>
    </div>
  );
}
