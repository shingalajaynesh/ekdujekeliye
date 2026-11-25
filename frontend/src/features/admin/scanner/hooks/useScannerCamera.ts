'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import jsQR from 'jsqr';
import toast from 'react-hot-toast';

interface UseScannerCameraProps {
  onQrDetected: (rawQrToken: string) => Promise<void>;
  isBlocked: boolean; // true if latestResult card is visible or cooldown
}

export function useScannerCamera({ onQrDetected, isBlocked }: UseScannerCameraProps) {
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [torchOn, setTorchOn] = useState<boolean>(false);
  const [zoomSupported, setZoomSupported] = useState<boolean>(false);
  const [zoom, setZoomState] = useState<number>(1);
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number; step: number }>({ min: 1, max: 2, step: 0.1 });
  const [isScanningCooldown, setIsScanningCooldown] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const barcodeDetectorRef = useRef<any>(null);
  const loopTimerRef = useRef<any>(null);

  // Dedicated offscreen 400x400 canvas for ultra-low latency (< 15ms) decoding without GC churn
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const isFrameBusyRef = useRef<boolean>(false);
  const frameTickCountRef = useRef<number>(0);

  // Synchronous locks to prevent duplicate consecutive triggers
  const isProcessingRef = useRef<boolean>(false);
  const lastScannedTokenRef = useRef<{ token: string; timestamp: number } | null>(null);
  const recentlyAdmittedPassesRef = useRef<Map<string, number>>(new Map());

  // Attach active MediaStream to video element whenever DOM is ready
  const bindStreamToVideo = useCallback((stream: MediaStream) => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
      video.setAttribute('playsinline', 'true');
      video.setAttribute('muted', 'true');
      video.setAttribute('autoplay', 'true');
      video.playsInline = true;
      video.muted = true;
      video.play().then(() => {
        setCameraActive(true);
      }).catch(() => {
        video.onloadedmetadata = () => {
          video.play().catch(() => {});
          setCameraActive(true);
        };
      });
    }
  }, []);

  // Initialize BarcodeDetector & offscreen canvas buffer
  useEffect(() => {
    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      try {
        barcodeDetectorRef.current = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
      } catch (_) {
        barcodeDetectorRef.current = null;
      }
    }

    if (typeof document !== 'undefined') {
      const offCanvas = document.createElement('canvas');
      offCanvas.width = 400;
      offCanvas.height = 400;
      offscreenCanvasRef.current = offCanvas;
      offscreenCtxRef.current = offCanvas.getContext('2d', { willReadFrequently: true });
    }

    const startTimer = setTimeout(() => {
      startCamera();
    }, 150);

    return () => {
      clearTimeout(startTimer);
      stopCamera();
    };
  }, []);

  // Watch for videoRef mounting (e.g. after guard logs in) to attach existing stream immediately
  useEffect(() => {
    if (streamRef.current && videoRef.current) {
      bindStreamToVideo(streamRef.current);
    }
  });

  const stopCamera = useCallback(() => {
    if (loopTimerRef.current) {
      clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (_) {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setTorchOn(false);
    isFrameBusyRef.current = false;
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    stopCamera();

    await new Promise((resolve) => setTimeout(resolve, 80));

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera API is not available. Please access via HTTPS or use Photo QR / Manual ID verification.');
      return;
    }

    let stream: MediaStream | null = null;
    const constraintList: MediaStreamConstraints[] = [
      {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 640, max: 1280 },
          height: { ideal: 480, max: 720 }
        },
        audio: false
      },
      {
        video: {
          facingMode: facingMode
        },
        audio: false
      },
      {
        video: true,
        audio: false
      }
    ];

    for (const constraints of constraintList) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (stream) break;
      } catch (e: any) {
        console.warn('[Scanner] Trying fallback constraint...', e.name);
      }
    }

    if (!stream) {
      setCameraError('Camera access denied or device is busy. Please close other camera apps and tap "Resume Scanner".');
      setCameraActive(false);
      return;
    }

    try {
      streamRef.current = stream;

      if (videoRef.current) {
        bindStreamToVideo(stream);

        const track = stream.getVideoTracks()[0];
        const capabilities = track.getCapabilities ? (track.getCapabilities() as any) : {};
        setTorchSupported(Boolean(capabilities.torch));
        if (capabilities.zoom) {
          setZoomSupported(true);
          setZoomRange({
            min: capabilities.zoom.min || 1,
            max: capabilities.zoom.max || 3,
            step: capabilities.zoom.step || 0.1
          });
        } else {
          setZoomSupported(false);
        }
      } else {
        setCameraActive(true);
      }
    } catch (err: any) {
      console.error('Camera startup error:', err);
      setCameraError(err.message || 'Failed to start video stream.');
      setCameraActive(false);
    }
  };

  const applyZoom = async (targetZoom: number) => {
    if (!streamRef.current) return;
    try {
      const track = streamRef.current.getVideoTracks()[0];
      const clamped = Math.min(zoomRange.max, Math.max(zoomRange.min, targetZoom));
      if (zoomSupported) {
        await (track as any).applyConstraints({
          advanced: [{ zoom: clamped }]
        });
      }
      setZoomState(clamped);
    } catch (e) {
      console.warn('[Scanner] Zoom apply error:', e);
    }
  };

  const toggleTorch = async () => {
    if (!streamRef.current || !torchSupported) return;
    try {
      const track = streamRef.current.getVideoTracks()[0];
      const newTorchState = !torchOn;
      await (track as any).applyConstraints({
        advanced: [{ torch: newTorchState }]
      });
      setTorchOn(newTorchState);
    } catch (e) {
      console.warn('Torch toggle error:', e);
    }
  };

  const handleToggleFacingMode = async () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    stopCamera();
    setTimeout(() => {
      startCamera();
    }, 150);
  };

  const recordAdmittedPass = (passId: string) => {
    recentlyAdmittedPassesRef.current.set(passId, Date.now());
  };

  // Extract passId from signed base64url token or /pass/<id> URL for fast duplicate debouncing
  const extractPassIdFromToken = (rawToken: string): string | null => {
    const clean = rawToken.trim();
    if (!clean) return null;
    if (clean.includes('.')) {
      try {
        const part = clean.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
        const padded = part + '='.repeat((4 - (part.length % 4)) % 4);
        const decoded = JSON.parse(atob(padded));
        if (decoded && typeof decoded.passId === 'string') {
          return decoded.passId;
        }
      } catch (_) {}
    }
    const urlMatch = clean.match(/\/pass\/([A-Za-z0-9_-]+)/i);
    return urlMatch ? urlMatch[1] : null;
  };

  // Synchronous evaluate debounce before scheduling async scan
  const triggerScan = useCallback((rawToken: string) => {
    const now = Date.now();
    const cleanToken = rawToken.trim();
    const detectedPassId = extractPassIdFromToken(cleanToken);

    recentlyAdmittedPassesRef.current.forEach((time, id) => {
      if (now - time > 15000) recentlyAdmittedPassesRef.current.delete(id);
    });

    for (const [admittedPassId, admitTime] of recentlyAdmittedPassesRef.current.entries()) {
      if (now - admitTime < 8000 && (detectedPassId === admittedPassId || cleanToken.includes(admittedPassId))) {
        return;
      }
    }

    if (
      lastScannedTokenRef.current &&
      lastScannedTokenRef.current.token === cleanToken &&
      now - lastScannedTokenRef.current.timestamp < 3500
    ) {
      return;
    }

    isProcessingRef.current = true;
    lastScannedTokenRef.current = { token: cleanToken, timestamp: now };
    setIsScanningCooldown(true);

    onQrDetected(cleanToken).finally(() => {
      // Brief 200ms release so holding next attendee QR scans immediately while prior result card stays visible
      setTimeout(() => {
        isProcessingRef.current = false;
        setIsScanningCooldown(false);
      }, 200);
    });
  }, [onQrDetected]);

  // Lightning-fast dual-engine auto-capture loop (< 150ms capture latency)
  const scanCurrentFrame = useCallback(async () => {
    if (
      !videoRef.current ||
      !cameraActive ||
      isProcessingRef.current ||
      isFrameBusyRef.current ||
      isBlocked
    ) {
      return;
    }

    const video = videoRef.current;
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;

    isFrameBusyRef.current = true;
    try {
      // 1. Hardware-Accelerated Native BarcodeDetector (< 10ms execution)
      const tick = ++frameTickCountRef.current;
      if (barcodeDetectorRef.current) {
        try {
          const barcodes = await barcodeDetectorRef.current.detect(video);
          if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
            const rawVal = barcodes[0].rawValue.trim();
            if (rawVal) {
              triggerScan(rawVal);
              return;
            }
          }
          // Skip heavy CPU jsQR on 3 out of 4 ticks when hardware BarcodeDetector is active
          if (tick % 4 !== 0) {
            return;
          }
        } catch (_) {}
      }

      // 2. High-Clarity jsQR fallback on optimized 400x400 canvas (< 15ms execution)
      const canvas = offscreenCanvasRef.current || canvasRef.current;
      const ctx = offscreenCtxRef.current || canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !ctx) return;

      const vw = video.videoWidth;
      const vh = video.videoHeight;

      // Frame alternation: Even ticks check full frame; Odd ticks check center 82% zoom
      if (tick % 2 === 0) {
        ctx.drawImage(video, 0, 0, vw, vh, 0, 0, 400, 400);
      } else {
        const minDim = Math.min(vw, vh);
        const cropSize = Math.floor(minDim * 0.82);
        const sx = Math.floor((vw - cropSize) / 2);
        const sy = Math.floor((vh - cropSize) / 2);
        ctx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, 400, 400);
      }

      const imageData = ctx.getImageData(0, 0, 400, 400);
      // Use fast single-pass decoding most ticks; run inverted pass every 4th tick for dark-mode passes
      const code = jsQR(imageData.data, 400, 400, {
        inversionAttempts: tick % 4 === 0 ? 'attemptBoth' : 'dontInvert'
      });

      if (code && code.data && code.data.trim()) {
        triggerScan(code.data.trim());
      }
    } catch (_) {
    } finally {
      isFrameBusyRef.current = false;
    }
  }, [cameraActive, isBlocked, triggerScan]);

  useEffect(() => {
    let isCancelled = false;

    const runLoop = async () => {
      if (isCancelled) return;
      if (cameraActive && !isBlocked && !isScanningCooldown) {
        await scanCurrentFrame();
      }
      if (!isCancelled) {
        const loopDelayMs = barcodeDetectorRef.current ? 55 : 85;
        loopTimerRef.current = setTimeout(runLoop, loopDelayMs);
      }
    };

    if (cameraActive && !isBlocked) {
      loopTimerRef.current = setTimeout(runLoop, 30);
    }

    return () => {
      isCancelled = true;
      if (loopTimerRef.current) {
        clearTimeout(loopTimerRef.current);
        loopTimerRef.current = null;
      }
    };
  }, [cameraActive, isBlocked, isScanningCooldown, scanCurrentFrame]);

  // Handle uploaded QR image file
  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          ctx.drawImage(img, 0, 0);
          const imgData = ctx.getImageData(0, 0, img.width, img.height);
          const code = jsQR(imgData.data, imgData.width, imgData.height);

          if (code && code.data) {
            triggerScan(code.data.trim());
          } else {
            toast.error('No readable QR code found in the selected image.');
          }
        };
        img.src = event.target?.result as string;
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      toast.error(`Error reading image: ${err.message}`);
    }
  };

  return {
    cameraActive,
    cameraError,
    facingMode,
    torchSupported,
    torchOn,
    zoom,
    zoomSupported,
    zoomRange,
    applyZoom,
    isScanningCooldown,
    videoRef,
    canvasRef,
    fileInputRef,
    startCamera,
    stopCamera,
    toggleTorch,
    handleToggleFacingMode,
    handleImageFileSelected,
    recordAdmittedPass
  };
}
